// The plugin built outside this repository (examples/plugin-checkins), through real HTTP in the
// distribution that adds it to Community.
import { defaultApi } from "./checkins.env";
import SwaggerParser from "@apidevtools/swagger-parser";
import { contract } from "./contract";
import type { Me } from "@openrahat/core";
import type { OpenAPIV3 } from "openapi-types";
import request from "supertest";
import { addMember, api, bearer, createOrganization, newEmail } from "./helpers";

interface Checkin {
  id: string;
  membershipId: string;
  place: string;
  note: string | null;
}

const get = (token: string, path = "/plugins/checkins") => request(api).get(path).set(bearer(token));
const checkIn = (token: string, body: object = { place: "Ward 4" }) =>
  request(api).post("/plugins/checkins").set(bearer(token)).send(body);
const activate = (token: string, id = "checkins") =>
  request(api).put(`/activations/${id}`).set(bearer(token));
const deactivate = (token: string) => request(api).delete("/activations/checkins").set(bearer(token));
const checkins = async (token: string) => (await get(token).expect(200)).body as Checkin[];
const me = async (token: string) => (await get(token, "/me").expect(200)).body as Me;
const openApi = async (url: string) =>
  (await request(url).get("/openapi.json").expect(200)).body as OpenAPIV3.Document;

describe("a plugin built outside the workspace", () => {
  it("is listed beside the plugin that ships with Community", async () => {
    const { token } = await createOrganization();
    const listed = (await get(token, "/plugins").expect(200)).body as { id: string }[];
    expect(listed.map(({ id }) => id)).toEqual(["notes", "checkins"]);
  });

  it("serves check-ins only while active, to admins and members, keeping data", async () => {
    const org = await createOrganization();
    const member = await addMember(org.token);
    await get(org.token).expect(404);
    await checkIn(member.token).expect(404);

    await activate(org.token).expect(204);
    expect((await me(member.token)).permissions).toEqual([
      "members.read",
      "checkins.read",
      "checkins.create",
    ]);
    const first = (await checkIn(member.token).expect(201)).body as Checkin;
    expect(first).toMatchObject({ place: "Ward 4", note: null });
    expect(first.membershipId).toBe((await me(member.token)).membership.id);
    const second = (await checkIn(org.token, { place: "Depot", note: "open" }).expect(201))
      .body as Checkin;
    await expect(checkins(org.token)).resolves.toEqual([first, second]);
    await expect(checkins(member.token)).resolves.toEqual([first, second]);

    await deactivate(org.token).expect(204);
    await get(org.token).expect(404);
    await checkIn(member.token).expect(404);
    await activate(org.token).expect(204);
    await expect(checkins(org.token)).resolves.toEqual([first, second]);
  });

  it("gives each plugin its own database", async () => {
    const { token } = await createOrganization();
    await activate(token).expect(204);
    await activate(token, "notes").expect(204);
    await request(api).post("/plugins/notes").set(bearer(token)).send({ text: "n" }).expect(201);
    await checkIn(token).expect(201);
    await expect(checkins(token)).resolves.toHaveLength(1);
    expect((await get(token, "/plugins/notes").expect(200)).body).toHaveLength(1);
  });

  it("keeps organizations apart, also for one person in both", async () => {
    const email = newEmail();
    const [a, b] = await Promise.all([createOrganization(email), createOrganization(email)]);
    await activate(a.token).expect(204);
    await activate(b.token).expect(204);
    const ofA = (await checkIn(a.token, { place: "of A" }).expect(201)).body as Checkin;
    const ofB = (await checkIn(b.token, { place: "of B" }).expect(201)).body as Checkin;
    await expect(checkins(a.token)).resolves.toEqual([ofA]);
    await expect(checkins(b.token)).resolves.toEqual([ofB]);
  });

  it("refuses input its routes do not declare", async () => {
    const { token, organizationId } = await createOrganization();
    await activate(token).expect(204);
    await checkIn(token, { place: "x", organizationId }).expect(400);
    await checkIn(token, { place: "  " }).expect(400);
    await checkIn(token, { place: "x", note: "a\0b" }).expect(400);
    await checkIn(token, {}).expect(400);
    await expect(checkins(token)).resolves.toEqual([]);
  });

  it("documents both plugins' routes with their own shapes", async () => {
    const document = await openApi(api);
    await SwaggerParser.validate(structuredClone(document));
    const { paths } = (await SwaggerParser.dereference(
      structuredClone(document),
    )) as OpenAPIV3.Document;
    for (const [path, fields] of [
      ["/plugins/notes", ["text"]],
      ["/plugins/checkins", ["place", "note"]],
    ] as const) {
      const body = paths[path]?.post?.requestBody as OpenAPIV3.RequestBodyObject;
      const schema = body.content["application/json"]?.schema as OpenAPIV3.SchemaObject;
      expect(Object.keys(schema.properties ?? {})).toEqual(fields);
      expect(paths[path]?.get?.responses).toHaveProperty("200");
    }
  });

  it("gives every answer its routes document, each as the document says", async () => {
    const document = (await SwaggerParser.dereference(await openApi(api))) as OpenAPIV3.Document;
    const { check, unchecked } = contract(document);
    const path = "/plugins/checkins";
    const { token } = await createOrganization();

    check("get", path, await get(token), 404);
    check("post", path, await checkIn(token), 404);
    await activate(token).expect(204);
    check("get", path, await get(token), 200);
    check("post", path, await checkIn(token), 201);
    check("post", path, await checkIn(token, {}), 400);
    check("get", path, await get(token, `${path}?x=1`), 400);
    check("get", path, await request(api).get(path), 401);
    check("post", path, await request(api).post(path).send({ place: "x" }), 401);

    // Every built-in role may read and create check-ins, so neither can be refused for that.
    expect(unchecked(path)).toEqual(["get /plugins/checkins 403", "post /plugins/checkins 403"]);
  });

  it("is not part of the default Community application", async () => {
    const document = await openApi(defaultApi);
    expect(Object.keys(document.paths)).toContain("/plugins/notes");
    expect(Object.keys(document.paths).join()).not.toContain("checkins");
  });
});
