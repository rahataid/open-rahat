import { isDeepStrictEqual } from "node:util";
import type { INestApplication, Type } from "@nestjs/common";
import { SwaggerModule, type OpenAPIObject } from "@nestjs/swagger";
import { cleanupOpenApiDoc } from "nestjs-zod";

const SCHEMAS = "#/components/schemas/";

/**
 * Documents each plugin apart and puts its id before its schema names: plugin authors cannot know
 * each other's class names, and one shared document keeps a single schema per name. A schema that
 * is exactly the platform's own, such as an error body, keeps its shared name.
 */
export function openApiDocument(
  app: INestApplication,
  config: Omit<OpenAPIObject, "paths">,
  root: Type,
  plugins: readonly { id: string; module: Type }[],
): OpenAPIObject {
  const build = (module: Type, id?: string) =>
    cleanupOpenApiDoc(
      SwaggerModule.createDocument(app, config, {
        include: [module],
        // Controller names can repeat too, and operation ids must be unique.
        operationIdFactory: (controller, method) =>
          [id, controller, method].filter(Boolean).join("_"),
      }),
    );

  const document = build(root);
  const platform = document.components?.schemas ?? {};
  const schemas = { ...platform };
  for (const { id, module } of plugins) {
    const own = build(module, id);
    const names = new Map(
      Object.entries(own.components?.schemas ?? {}).map(([name, schema]) => [
        name,
        isDeepStrictEqual(schema, platform[name]) ? name : `${id}.${name}`,
      ]),
    );
    const renamed = JSON.parse(JSON.stringify(own), (key: string, value: unknown) =>
      key === "$ref" && typeof value === "string"
        ? SCHEMAS + names.get(value.slice(SCHEMAS.length))
        : value,
    ) as OpenAPIObject;
    Object.assign(document.paths, renamed.paths);
    for (const [name, schema] of Object.entries(renamed.components?.schemas ?? {})) {
      schemas[names.get(name)!] = schema;
    }
  }
  return { ...document, components: { ...document.components, schemas } };
}
