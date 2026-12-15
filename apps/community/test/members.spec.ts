// End-to-end: real HTTP against the running Community container and its database.
import { randomUUID } from "node:crypto";
import type { Me, Member } from "@openrahat/core";
import request from "supertest";
import {
  addMember,
  api,
  bearer,
  createOrganization,
  newEmail,
  runCreateOrganization,
  runResetToken,
  unique,
} from "./helpers";

const me = async (token: string) =>
  (await request(api).get("/me").set(bearer(token)).expect(200)).body as Me;
const members = async (token: string) =>
  (await request(api).get("/members").set(bearer(token)).expect(200)).body as Member[];

describe("authentication", () => {
  const protectedRoutes = [
    ["get", "/me"],
    ["get", "/members"],
    ["get", `/members/${randomUUID()}`],
    ["post", "/members"],
    ["delete", `/members/${randomUUID()}`],
  ] as const;

  it.each(protectedRoutes)("%s %s needs a valid token", async (method, path) => {
    await request(api)[method](path).expect(401);
    await request(api)[method](path).set(bearer("ort_not-a-token")).expect(401);
    await request(api)[method](path).set({ Authorization: "Basic abc" }).expect(401);
  });
});

describe("one user in two organizations", () => {
  const email = newEmail();
  let a: Awaited<ReturnType<typeof createOrganization>>;
  let b: Awaited<ReturnType<typeof createOrganization>>;
  let tokenInB: string;

  beforeAll(async () => {
    a = await createOrganization(email); // admin in A
    b = await createOrganization();
    tokenInB = (await addMember(b.token, email, "member")).token; // member in B
  });

  it("is one identity with a different role and permissions in each", async () => {
    const inA = await me(a.token);
    const inB = await me(tokenInB);
    expect(inB.user).toEqual(inA.user);
    expect(inA.organization.id).toBe(a.organizationId);
    expect(inB.organization.id).toBe(b.organizationId);
    expect(inA.permissions).toEqual(["members.read", "members.manage", "plugins.manage"]);
    expect(inB.permissions).toEqual(["members.read"]);
    // A name typed by one organization is not shown to the other.
    expect(inB.membership.displayName).not.toBe(inA.membership.displayName);
  });

  it("cannot use admin rights from A in B", async () => {
    const [target] = await members(b.token);
    await request(api)
      .post("/members")
      .set(bearer(tokenInB))
      .send({ email: newEmail(), displayName: "No", role: "member" })
      .expect(403);
    await request(api).delete(`/members/${target.id}`).set(bearer(tokenInB)).expect(403);
  });

  it("sees only the organization of the token in use", async () => {
    const inA = await members(a.token);
    const inB = await members(tokenInB);
    expect(inA.map((member) => member.email)).toEqual([email]);
    expect(inB.map((member) => member.email).sort()).toEqual([b.adminEmail, email].sort());
    expect(inB.map((member) => member.id)).not.toContain(inA[0].id);
  });

  it("answers another organization's id exactly like an unknown one", async () => {
    const [own] = await members(a.token);
    for (const token of [b.token, tokenInB]) {
      const foreign = await request(api).get(`/members/${own.id}`).set(bearer(token)).expect(404);
      const unknown = await request(api)
        .get(`/members/${randomUUID()}`)
        .set(bearer(token))
        .expect(404);
      expect(foreign.body).toEqual(unknown.body);
    }
    await request(api).delete(`/members/${own.id}`).set(bearer(b.token)).expect(404);
    await request(api).get("/me").set(bearer(a.token)).expect(200);
  });

  it("loses only the membership that is revoked", async () => {
    const inB = await me(tokenInB);
    const path = `/members/${inB.membership.id}`;
    await request(api).delete(path).set(bearer(b.token)).expect(204);
    await request(api).get("/me").set(bearer(tokenInB)).expect(401);
    await request(api).get(path).set(bearer(b.token)).expect(404);
    await request(api).delete(path).set(bearer(b.token)).expect(404);
    await request(api).get("/me").set(bearer(a.token)).expect(200);

    const again = await addMember(b.token, email, "admin");
    expect(again.id).toBe(inB.membership.id); // reactivated, not duplicated
    expect((await me(again.token)).permissions).toContain("members.manage");
    await request(api).get("/me").set(bearer(tokenInB)).expect(401); // the old token stays dead
  });
});

describe("managing members", () => {
  it("refuses a second active membership and removing yourself", async () => {
    const org = await createOrganization();
    const added = await addMember(org.token);
    await request(api)
      .post("/members")
      .set(bearer(org.token))
      .send({ email: added.email.toUpperCase(), displayName: "Again", role: "admin" })
      .expect(409);
    const own = await me(org.token);
    await request(api).delete(`/members/${own.membership.id}`).set(bearer(org.token)).expect(409);
  });

  it("treats its own id as itself in any letter case", async () => {
    const org = await createOrganization();
    const id = (await me(org.token)).membership.id.toUpperCase();
    await request(api).delete(`/members/${id}`).set(bearer(org.token)).expect(409);
    await request(api).get("/me").set(bearer(org.token)).expect(200);
  });

  it("does not let a removed admin get back in with requests already in flight", async () => {
    for (let round = 0; round < 5; round++) {
      const org = await createOrganization();
      const second = await addMember(org.token, newEmail(), "admin");
      const rejoin = () =>
        request(api)
          .post("/members")
          .set(bearer(second.token))
          .send({ email: second.email, displayName: "Back", role: "admin" })
          .then((response) => response.status);

      const attempts = Array.from({ length: 20 }, rejoin);
      await request(api).delete(`/members/${second.id}`).set(bearer(org.token)).expect(204);

      // 409 while still a member, 403 or 401 once removed, and never 201.
      expect((await Promise.all(attempts)).filter((s) => ![401, 403, 409].includes(s))).toEqual([]);
      await request(api).get(`/members/${second.id}`).set(bearer(org.token)).expect(404);
    }
  });

  it("creates one membership when the same person is added twice at once", async () => {
    const org = await createOrganization();
    const email = newEmail();
    const add = () =>
      request(api)
        .post("/members")
        .set(bearer(org.token))
        .send({ email, displayName: "Twice", role: "member" });
    const statuses = (await Promise.all([add(), add()])).map((response) => response.status);
    expect(statuses.sort()).toEqual([201, 409]);
  });

  it("lets two organizations add the same new person at once", async () => {
    const [a, b] = await Promise.all([createOrganization(), createOrganization()]);
    const email = newEmail();
    const [inA, inB] = await Promise.all([addMember(a.token, email), addMember(b.token, email)]);
    expect(inA.userId).toBe(inB.userId);
  });

  it("never leaves no admin when two remove each other at once", async () => {
    for (let round = 0; round < 5; round++) {
      const org = await createOrganization();
      const second = await addMember(org.token, newEmail(), "admin");
      const first = (await me(org.token)).membership.id;

      const statuses = (
        await Promise.all([
          request(api).delete(`/members/${second.id}`).set(bearer(org.token)),
          request(api).delete(`/members/${first}`).set(bearer(second.token)),
        ])
      ).map((response) => response.status);

      expect(statuses.filter((status) => status === 204)).toHaveLength(1);
      expect(statuses.every((status) => [204, 401, 403, 409].includes(status))).toBe(true);
    }
  });
});

describe("input validation", () => {
  let token: string;
  beforeAll(async () => {
    ({ token } = await createOrganization());
  });

  const valid = { email: "new@example.test", displayName: "New", role: "member" };
  const shape = {
    statusCode: 400,
    message: "Validation failed",
    errors: expect.any(Array) as unknown,
  };

  it.each([
    ["an unknown property", { ...valid, nickname: "x" }],
    ["a client-chosen organization", { ...valid, organizationId: randomUUID() }],
    ["a bad email", { ...valid, email: "nope" }],
    ["a blank name", { ...valid, displayName: "   " }],
    ["a NUL in a name", { ...valid, displayName: "a\u0000b" }],
    ["an unknown role", { ...valid, role: "owner" }],
    ["a missing property", { email: valid.email }],
  ])("refuses %s", async (_, body) => {
    const response = await request(api).post("/members").set(bearer(token)).send(body).expect(400);
    expect(response.body).toEqual(shape);
  });

  it("refuses a query string, a body on a read, a bad id and malformed JSON alike", async () => {
    const responses = [
      await request(api).get(`/members?organizationId=${randomUUID()}`).set(bearer(token)),
      await request(api).get("/members").set(bearer(token)).send({ organizationId: "x" }),
      await request(api).get("/members/not-an-id").set(bearer(token)),
      await request(api)
        .post("/members")
        .set(bearer(token))
        .set("content-type", "application/json")
        .send("{bad"),
    ];
    for (const response of responses) {
      expect(response.status).toBe(400);
      expect(response.body).toEqual(shape);
    }
  });
});

describe("reset-token", () => {
  const whoami = (token: string) => request(api).get("/me").set(bearer(token));

  it("replaces every token of one member, so a leaked one stops working", async () => {
    const org = await createOrganization();
    const other = await addMember(org.token);
    const { stdout } = await runResetToken(org.organizationId, org.adminEmail.toUpperCase());
    const fresh = JSON.parse(stdout) as { organizationId: string; token: string };

    expect(fresh.organizationId).toBe(org.organizationId);
    expect(fresh.token).not.toBe(org.token);
    await whoami(org.token).expect(401);
    await whoami(fresh.token).expect(200);
    await whoami(other.token).expect(200);
  });

  it("changes nothing for someone who is not an active member of that organization", async () => {
    const org = await createOrganization();
    const elsewhere = await createOrganization();
    const removed = await addMember(org.token);
    await request(api).delete(`/members/${removed.id}`).set(bearer(org.token)).expect(204);

    for (const [organizationId, email] of [
      [org.organizationId, newEmail()],
      [org.organizationId, elsewhere.adminEmail],
      [org.organizationId, removed.email],
      [randomUUID(), org.adminEmail],
    ]) {
      await expect(runResetToken(organizationId, email)).rejects.toMatchObject({
        stdout: "",
        stderr: expect.stringContaining("No active member") as unknown,
      });
    }
    await whoami(org.token).expect(200);
    await whoami(elsewhere.token).expect(200);
  });

  it("validates its arguments", async () => {
    await expect(runResetToken("not-a-uuid", "nope")).rejects.toMatchObject({
      stderr: expect.stringContaining("organizationId") as unknown,
    });
  });
});

describe("create-organization", () => {
  it("changes nothing when the organization already exists", async () => {
    const org = await createOrganization();
    await expect(runCreateOrganization(org.slug, newEmail())).rejects.toMatchObject({
      stdout: "",
      stderr: expect.stringContaining("already exists") as unknown,
    });
    expect((await members(org.token)).map((member) => member.email)).toEqual([org.adminEmail]);
  });

  it("creates one organization when run twice at once", async () => {
    const slug = unique("org");
    const results = await Promise.allSettled([
      runCreateOrganization(slug, newEmail()),
      runCreateOrganization(slug, newEmail()),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual(["fulfilled", "rejected"]);
  });

  it("validates its arguments", async () => {
    await expect(runCreateOrganization("Not A Slug", "nope")).rejects.toMatchObject({
      stderr: expect.stringContaining("slug") as unknown,
    });
  });
});
