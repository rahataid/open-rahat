// The example plugin through real HTTP: activation, permissions and organization isolation.
import { randomUUID } from "node:crypto";
import type { Me } from "@openrahat/core";
import request from "supertest";
import { addMember, api, bearer, createOrganization, newEmail } from "./helpers";

interface Note {
  id: string;
  membershipId: string;
  text: string;
}

const get = (token: string, path = "/plugins/notes") => request(api).get(path).set(bearer(token));
const write = (token: string, body: object = { text: "a note" }) =>
  request(api).post("/plugins/notes").set(bearer(token)).send(body);
const activate = (token: string) => request(api).put("/activations/notes").set(bearer(token));
const deactivate = (token: string) => request(api).delete("/activations/notes").set(bearer(token));
const notes = async (token: string) => (await get(token).expect(200)).body as Note[];
const me = async (token: string) => (await get(token, "/me").expect(200)).body as Me;
const active = async (token: string) =>
  ((await get(token, "/plugins").expect(200)).body as { id: string; active: boolean }[]).find(
    ({ id }) => id === "notes",
  )?.active;

describe("plugin activation", () => {
  it("serves a plugin's routes only while the organization has it active, keeping data", async () => {
    const { token } = await createOrganization();
    // Routes match regardless of letter case, so the check must not depend on the URL.
    const spellings = ["/plugins/notes", "/PLUGINS/Notes/", "/plugins/notes/"];
    const statuses = () =>
      Promise.all(spellings.map(async (path) => (await get(token, path)).status));

    await expect(statuses()).resolves.toEqual([404, 404, 404]);
    await write(token).expect(404);
    await expect(active(token)).resolves.toBe(false);

    await activate(token).expect(204);
    await activate(token).expect(204);
    await expect(statuses()).resolves.toEqual([200, 200, 200]);
    await expect(active(token)).resolves.toBe(true);
    const created = (await write(token).expect(201)).body as Note;

    await deactivate(token).expect(204);
    await deactivate(token).expect(204);
    await expect(statuses()).resolves.toEqual([404, 404, 404]);
    await get(token, `/plugins/notes/${created.id}`).expect(404);
    await write(token).expect(404);

    await activate(token).expect(204);
    await expect(notes(token)).resolves.toEqual([created]);
  });

  it("gives each role the plugin's permissions, and only while active", async () => {
    const org = await createOrganization();
    const member = await addMember(org.token);
    const core = ["members.read", "members.manage", "plugins.manage"];

    expect((await me(org.token)).permissions).toEqual(core);
    await activate(org.token).expect(204);
    expect((await me(org.token)).permissions).toEqual([...core, "notes.read", "notes.write"]);
    expect((await me(member.token)).permissions).toEqual(["members.read", "notes.read"]);
    expect(await me(org.token)).not.toHaveProperty("activePlugins");

    await get(member.token).expect(200);
    await write(member.token).expect(403);
    await activate(member.token).expect(403);
    await deactivate(member.token).expect(403);
    await expect(active(org.token)).resolves.toBe(true);

    await deactivate(org.token).expect(204);
    expect((await me(org.token)).permissions).toEqual(core);
    // Not found comes before forbidden: a role without the permission learns nothing more.
    await write(member.token).expect(404);
  });

  it("asks for a token on plugin routes and activation", async () => {
    await request(api).get("/plugins/notes").expect(401);
    await request(api).put("/activations/notes").expect(401);
    await request(api).delete("/activations/notes").expect(401);
  });

  it("keeps organizations apart, also for one person in both", async () => {
    const email = newEmail();
    const [a, b] = await Promise.all([createOrganization(email), createOrganization(email)]);
    await activate(a.token).expect(204);
    await get(b.token).expect(404);
    await activate(b.token).expect(204);

    const ofA = (await write(a.token, { text: "of A" }).expect(201)).body as Note;
    const ofB = (await write(b.token, { text: "of B" }).expect(201)).body as Note;
    expect(ofA.membershipId).toBe((await me(a.token)).membership.id);
    await expect(notes(a.token)).resolves.toEqual([ofA]);
    await expect(notes(b.token)).resolves.toEqual([ofB]);

    const foreign = await get(b.token, `/plugins/notes/${ofA.id}`).expect(404);
    const unknown = await get(b.token, `/plugins/notes/${randomUUID()}`).expect(404);
    expect(foreign.body).toEqual(unknown.body);
  });

  it("refuses input no route declares", async () => {
    const { token, organizationId } = await createOrganization();
    await activate(token).expect(204);

    await write(token, { text: "x", organizationId }).expect(400);
    await write(token, { text: "   " }).expect(400);
    await get(token, "/plugins/notes?organizationId=x").expect(400);
    await get(token, "/plugins/notes/not-a-uuid").expect(400);
    await activate(token).send({ organizationId }).expect(400);
    await expect(notes(token)).resolves.toEqual([]);
  });
});
