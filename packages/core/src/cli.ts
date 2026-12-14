import { parseArgs } from "node:util";
import { z } from "zod";
import { Database } from "./database/database";
import { createOrganizationSchema } from "./organizations/organizations.schemas";
import { OrganizationsService } from "./organizations/organizations.service";

const USAGE =
  "Usage: create-organization --slug <slug> --name <name> --admin-email <email> --admin-name <name>";

export async function runCli(argv: string[]): Promise<void> {
  const [command, ...args] = argv;
  if (command !== "create-organization") throw new Error(USAGE);

  // parseArgs refuses unknown options.
  const { values } = parseArgs({
    args,
    options: {
      slug: { type: "string" },
      name: { type: "string" },
      "admin-email": { type: "string" },
      "admin-name": { type: "string" },
    },
  });
  const input = createOrganizationSchema.safeParse({
    slug: values.slug,
    name: values.name,
    adminEmail: values["admin-email"],
    adminName: values["admin-name"],
  });
  if (!input.success) throw new Error(`${z.prettifyError(input.error)}\n${USAGE}`);

  const database = new Database();
  try {
    const created = await new OrganizationsService(database).create(input.data);
    process.stdout.write(`${JSON.stringify(created)}\n`);
    process.stderr.write("Store this token now. It is not shown again.\n");
  } finally {
    await database.onModuleDestroy();
  }
}
