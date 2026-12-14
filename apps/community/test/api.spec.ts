// End-to-end: real HTTP against the running Community container (API_URL), no in-process app.
import SwaggerParser from "@apidevtools/swagger-parser";
import Ajv from "ajv";
import type { OpenAPIV3 } from "openapi-types";
import request from "supertest";

const api = process.env.API_URL ?? "http://localhost:3000";

describe("Community API", () => {
  it("answers GET /health", async () => {
    await request(api).get("/health").expect(200, { status: "ok" });
  });

  it("serves Swagger UI at /docs", async () => {
    const page = await request(api).get("/docs").expect(200);
    expect(page.text).toContain("swagger-ui");
    await request(api).get("/docs/swagger-ui-bundle.js").expect(200);
  });

  it("publishes a valid OpenAPI document that matches what the API does", async () => {
    const body = (await request(api).get("/openapi.json").expect(200)).body as OpenAPIV3.Document;
    expect(body.info.title).toBe("OpenRahat Community");
    expect(Object.keys(body.paths)).toEqual(["/health"]);

    await SwaggerParser.validate(structuredClone(body));
    const resolved = (await SwaggerParser.dereference(body)) as OpenAPIV3.Document;
    const documented = resolved.paths["/health"]?.get?.responses["200"] as OpenAPIV3.ResponseObject;
    const schema = documented.content?.["application/json"]?.schema as OpenAPIV3.SchemaObject;
    expect(schema).toBeDefined();
    const response = await request(api).get("/health").expect(200);

    const validate = new Ajv({ strict: false }).compile(schema);
    expect(validate(response.body)).toBe(true);
    expect(validate({ status: "down" })).toBe(false); // the schema does constrain the body
  });
});
