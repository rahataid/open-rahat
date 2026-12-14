import type { Tx } from "../database/database";

/** The transaction context must name this email, or row-level security refuses. */
export async function findOrCreateUser(tx: Tx, email: string) {
  // ON CONFLICT DO NOTHING, so two organizations adding one new person do not collide.
  await tx.user.createMany({ data: [{ email }], skipDuplicates: true });
  return tx.user.findUniqueOrThrow({ where: { email } });
}
