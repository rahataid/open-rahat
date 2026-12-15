// Holds real responses against an API document, and says which documented answers never came.
import Ajv from "ajv";
import type { OpenAPIV3 } from "openapi-types";
import type { Response } from "supertest";

export type Method = "get" | "post" | "put" | "patch" | "delete";
export const methods: Method[] = ["get", "post", "put", "patch", "delete"];

/** `document` is already dereferenced. */
export function contract(document: OpenAPIV3.Document) {
  const ajv = new Ajv({ strict: false, validateFormats: false });
  const seen = new Set<string>();

  return {
    check: (method: Method, path: string, response: Response, status: number) => {
      expect(response.status).toBe(status);
      const documented = document.paths[path]?.[method]?.responses[String(status)] as
        | OpenAPIV3.ResponseObject
        | undefined;
      expect(documented).toBeDefined();
      seen.add(`${method} ${path} ${status}`);
      const schema = documented?.content?.["application/json"]?.schema;
      if (!schema) {
        expect(response.text).toBe("");
        return;
      }
      const validate = ajv.compile(schema);
      validate(response.body);
      expect(validate.errors).toBeNull();
    },
    /** Documented `method path status` entries under `prefix` that `check` was never given. */
    unchecked: (prefix = "/") => {
      return Object.entries(document.paths)
        .filter(([path]) => path.startsWith(prefix))
        .flatMap(([path, item]) =>
          methods.flatMap((method) =>
            Object.keys(item?.[method]?.responses ?? {}).map(
              (status) => `${method} ${path} ${status}`,
            ),
          ),
        )
        .filter((answer) => !seen.has(answer))
        .sort();
    },
  };
}
