import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { promisify } from "node:util";
import type { CreatedMember } from "@openrahat/core";
import request from "supertest";

export const api = process.env.API_URL ?? "http://localhost:3000";

const run = promisify(execFile);
const cli = resolve(__dirname, "../dist/cli.js");

export const unique = (prefix: string) => `${prefix}-${randomUUID().slice(0, 8)}`;
export const newEmail = () => `${unique("person")}@example.test`;
export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

/** The real command, as an operator runs it. */
export function runCreateOrganization(slug: string, adminEmail: string) {
  return run(
    process.execPath,
    [
      cli,
      "create-organization",
      ...["--slug", slug],
      ...["--name", `Org ${slug}`],
      ...["--admin-email", adminEmail],
      ...["--admin-name", "Admin"],
    ],
    // The test's own environment, which may name another database than the process started with.
    { env: process.env },
  );
}

/** The real command, as an operator runs it when a token is lost or leaked. */
export function runResetToken(organizationId: string, email: string) {
  return run(
    process.execPath,
    [cli, "reset-token", ...["--organization-id", organizationId], ...["--email", email]],
    { env: process.env },
  );
}

export async function createOrganization(adminEmail = newEmail()) {
  const slug = unique("org");
  const { stdout } = await runCreateOrganization(slug, adminEmail);
  const { organizationId, token } = JSON.parse(stdout) as {
    organizationId: string;
    token: string;
  };
  return { slug, organizationId, token, adminEmail };
}

export async function addMember(
  adminToken: string,
  email = newEmail(),
  role: "admin" | "member" = "member",
): Promise<CreatedMember> {
  const response = await request(api)
    .post("/members")
    .set(bearer(adminToken))
    .send({ email, displayName: `Name ${email}`, role })
    .expect(201);
  return response.body as CreatedMember;
}
