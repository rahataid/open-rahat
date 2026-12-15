import { randomUUID } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { hashToken, newToken } from "../auth/tokens";
import { Database, isPrismaError } from "../database/database";
import { findOrCreateUser } from "../members/users";
import type { CreateOrganization, ResetToken } from "./organizations.schemas";

/** The one way an organization comes to exist. Cloud provisioning will call this too (ADR-006). */
@Injectable()
export class OrganizationsService {
  constructor(private readonly db: Database) {}

  async create(input: CreateOrganization) {
    const organizationId = randomUUID();
    const email = input.adminEmail.toLowerCase();
    const token = newToken();

    try {
      await this.db.transaction({ organizationId, userEmail: email }, async (tx) => {
        await tx.organization.create({
          data: { id: organizationId, slug: input.slug, name: input.name },
        });
        const user = await findOrCreateUser(tx, email);
        const membership = await tx.membership.create({
          data: { organizationId, userId: user.id, displayName: input.adminName, role: "admin" },
        });
        await tx.apiToken.create({
          data: { membershipId: membership.id, organizationId, tokenHash: hashToken(token) },
        });
      });
    } catch (error) {
      // The slug is the only unique value that can collide here; nothing was written.
      if (isPrismaError(error, "P2002")) {
        throw new Error(`Organization "${input.slug}" already exists. Nothing was changed.`, {
          cause: error,
        });
      }
      throw error;
    }
    return { organizationId, slug: input.slug, token };
  }

  /** For a lost or leaked token: replaces all of one member's tokens, and nobody else's. */
  async resetToken({ organizationId, email }: ResetToken) {
    const token = newToken();
    const address = email.toLowerCase();
    await this.db.transaction({ organizationId, userEmail: address }, async (tx) => {
      const user = await tx.user.findUnique({ where: { email: address } });
      const membership =
        user &&
        (await tx.membership.findFirst({
          where: { organizationId, userId: user.id, revokedAt: null },
        }));
      if (!membership) throw new Error("No active member with that email in that organization.");
      await tx.apiToken.deleteMany({ where: { membershipId: membership.id, organizationId } });
      await tx.apiToken.create({
        data: { membershipId: membership.id, organizationId, tokenHash: hashToken(token) },
      });
    });
    return { organizationId, token };
  }
}
