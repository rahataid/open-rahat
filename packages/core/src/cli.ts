import { parseArgs } from "node:util";
import { z } from "zod";
import { Database } from "./database/database";
import { createOrganizationSchema, resetTokenSchema } from "./organizations/organizations.schemas";
import { OrganizationsService } from "./organizations/organizations.service";

const USAGE = `Usage:
  create-organization --slug <slug> --name <name> --admin-email <email> --admin-name <name>
  reset-token --organization-id <id> --email <email>`;

export async function runCli(argv: string[]): Promise<void> {
  const [command, ...args] = argv;
  if (command === "create-organization") return create(args);
  if (command === "reset-token") return reset(args);
  throw new Error(USAGE);
}

/** parseArgs refuses unknown options. */
const options = (args: string[], names: string[]) =>
  parseArgs({ args, options: Object.fromEntries(names.map((name) => [name, { type: "string" }])) })
    .values as Record<string, string | undefined>;

async function withService<T>(work: (service: OrganizationsService) => Promise<T>) {
  const database = new Database();
  try {
    const result = await work(new OrganizationsService(database));
    process.stdout.write(`${JSON.stringify(result)}\n`);
    process.stderr.write("Store this token now. It is not shown again.\n");
  } finally {
    await database.onModuleDestroy();
  }
}

async function create(args: string[]) {
  const values = options(args, ["slug", "name", "admin-email", "admin-name"]);
  const input = createOrganizationSchema.safeParse({
    slug: values.slug,
    name: values.name,
    adminEmail: values["admin-email"],
    adminName: values["admin-name"],
  });
  if (!input.success) throw new Error(`${z.prettifyError(input.error)}\n${USAGE}`);
  await withService((service) => service.create(input.data));
}

async function reset(args: string[]) {
  const values = options(args, ["organization-id", "email"]);
  const input = resetTokenSchema.safeParse({
    organizationId: values["organization-id"],
    email: values.email,
  });
  if (!input.success) throw new Error(`${z.prettifyError(input.error)}\n${USAGE}`);
  await withService((service) => service.resetToken(input.data));
}
