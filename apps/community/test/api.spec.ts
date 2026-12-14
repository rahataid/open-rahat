// End-to-end: real HTTP against the running Community container (API_URL), no in-process app.
import { randomUUID } from "node:crypto";
import SwaggerParser from "@apidevtools/swagger-parser";
import Ajv from "ajv";
import type { OpenAPIV3 } from "openapi-types";
import request, { type Response } from "supertest";
import { addMember, api, bearer, createOrganization, newEmail } from "./helpers";

type Method = "get" | "post" | "put" | "delete";

describe("Community API", () => {
  let document: OpenAPIV3.Document;
  let resolved: OpenAPIV3.Document;

  beforeAll(async () => {
    document = (await request(api).get("/openapi.json").expect(200)).body as OpenAPIV3.Document;
    await SwaggerParser.validate(structuredClone(document));
    resolved = (await SwaggerParser.dereference(structuredClone(document))) as OpenAPIV3.Document;
  });

  const operations = () =>
    Object.entries(resolved.paths).flatMap(([path, item]) =>
      (["get", "post", "put", "delete"] as const).flatMap((method) => {
        const operation = item?.[method];
        return operation ? [{ name: `${method} ${path}`, path, operation }] : [];
      }),
    );

  it("answers GET /health", async () => {
    await request(api).get("/health").expect(200, { status: "ok" });
  });

  it("serves Swagger UI at /docs", async () => {
    const page = await request(api).get("/docs").expect(200);
    expect(page.text).toContain("swagger-ui");
    await request(api).get("/docs/swagger-ui-bundle.js").expect(200);
  });

  it("documents every route, with bearer security on all but health", () => {
    expect(document.info.title).toBe("OpenRahat Community");
    const names = operations().map(({ name }) => name);
    expect(names.sort()).toEqual(
      [
        "get /health",
        "get /me",
        "get /members",
        "post /members",
        "get /members/{id}",
        "delete /members/{id}",
        "get /plugins",
        "put /activations/{pluginId}",
        "delete /activations/{pluginId}",
      ].sort(),
    );
    expect(document.components?.securitySchemes).toHaveProperty("bearer");
    for (const { path, operation } of operations()) {
      expect(operation.security).toEqual(path === "/health" ? undefined : [{ bearer: [] }]);
    }
  });

  it("states a status for every response, and the errors a caller can get", () => {
    for (const { path, operation } of operations()) {
      const statuses = Object.keys(operation.responses);
      expect(statuses).not.toContain("default");
      expect(statuses).toContain("400");
      if (path !== "/health") expect(statuses).toContain("401");
    }
  });

  it("describes request bodies as strictly as they are checked", () => {
    const loose = (schema: OpenAPIV3.SchemaObject, at: string): string[] => {
      const nested = Object.entries(schema.properties ?? {}).flatMap(([key, value]) =>
        loose(value as OpenAPIV3.SchemaObject, `${at}.${key}`),
      );
      const open = schema.type === "object" && schema.additionalProperties !== false;
      return [...(open ? [at] : []), ...nested];
    };
    const bodies = operations().flatMap(({ name, operation }) => {
      const body = operation.requestBody as OpenAPIV3.RequestBodyObject | undefined;
      const schema = body?.content["application/json"]?.schema as OpenAPIV3.SchemaObject;
      return body ? [{ name, schema }] : [];
    });
    expect(bodies.map(({ name }) => name)).toEqual(["post /members"]);
    expect(bodies.flatMap(({ name, schema }) => loose(schema, name))).toEqual([]);
  });

  it("answers with what the document says, for successes and errors", async () => {
    const ajv = new Ajv({ strict: false, validateFormats: false });
    const check = (method: Method, path: string, response: Response, status: number) => {
      expect(response.status).toBe(status);
      const documented = resolved.paths[path]?.[method]?.responses[String(status)] as
        | OpenAPIV3.ResponseObject
        | undefined;
      expect(documented).toBeDefined();
      const schema = documented?.content?.["application/json"]?.schema;
      if (!schema) {
        expect(response.text).toBe("");
        return;
      }
      const validate = ajv.compile(schema);
      validate(response.body);
      expect(validate.errors).toBeNull();
    };

    const org = await createOrganization();
    const admin = bearer(org.token);
    const member = await addMember(org.token);
    const own = `/members/${member.id}`;
    const body = { email: newEmail(), displayName: "Doc", role: "member" };
    const post = (auth: { Authorization: string }, payload: object) =>
      request(api).post("/members").set(auth).send(payload);

    check("get", "/health", await request(api).get("/health"), 200);
    check("get", "/health", await request(api).get("/health?x=1"), 400);
    check("get", "/me", await request(api).get("/me").set(admin), 200);
    check("get", "/me", await request(api).get("/me"), 401);
    check("get", "/members", await request(api).get("/members").set(admin), 200);
    check("get", "/members/{id}", await request(api).get(own).set(admin), 200);
    const unknown = await request(api).get(`/members/${randomUUID()}`).set(admin);
    check("get", "/members/{id}", unknown, 404);
    check("post", "/members", await post(admin, body), 201);
    check("post", "/members", await post(admin, body), 409);
    check("post", "/members", await post(admin, {}), 400);
    check("post", "/members", await post(bearer(member.token), body), 403);
    check("delete", "/members/{id}", await request(api).delete(own).set(admin), 204);
    check("get", "/plugins", await request(api).get("/plugins").set(admin), 200);
    for (const method of ["put", "delete"] as const) {
      const call = (id: string, auth: Record<string, string>) =>
        request(api)[method](`/activations/${id}`).set(auth);
      check(method, "/activations/{pluginId}", await call("nothing", admin), 404);
      check(method, "/activations/{pluginId}", await call("Not-An-Id", admin), 400);
      check(method, "/activations/{pluginId}", await call("nothing", {}), 401);
    }
  });
});
