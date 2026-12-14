import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Me } from "../auth/me.schemas";
import { hashToken, newToken } from "../auth/tokens";
import { Database, isPrismaError, isWriteConflict } from "../database/database";
import type { CreatedMember, CreateMember, Member, Role } from "./members.schemas";
import { holdPermission } from "./hold";
import { findOrCreateUser } from "./users";

interface Row {
  id: string;
  userId: string;
  displayName: string;
  role: Role;
  createdAt: Date;
  user: { email: string };
}

function toMember({ id, userId, displayName, role, createdAt, user }: Row): Member {
  return { id, userId, email: user.email, displayName, role, createdAt: createdAt.toISOString() };
}

/** Each query names the organization, and row-level security enforces it again. */
@Injectable()
export class MembersService {
  constructor(private readonly db: Database) {}

  list({ organization: { id: organizationId } }: Me): Promise<Member[]> {
    return this.db.transaction({ organizationId }, async (tx) => {
      const rows = await tx.membership.findMany({
        where: { organizationId, revokedAt: null },
        include: { user: true },
        orderBy: { createdAt: "asc" },
      });
      return rows.map(toMember);
    });
  }

  get({ organization: { id: organizationId } }: Me, id: string): Promise<Member> {
    return this.db.transaction({ organizationId }, async (tx) => {
      const row = await tx.membership.findFirst({
        where: { id, organizationId, revokedAt: null },
        include: { user: true },
      });
      if (!row) throw new NotFoundException();
      return toMember(row);
    });
  }

  async add(principal: Me, input: CreateMember): Promise<CreatedMember> {
    const organizationId = principal.organization.id;
    const email = input.email.toLowerCase();
    const data = { displayName: input.displayName, role: input.role };
    const token = newToken();
    const conflict = () => new ConflictException("Already a member of this organization");

    try {
      return await this.db.transaction({ organizationId, userEmail: email }, async (tx) => {
        await holdPermission(tx, organizationId, principal.membership.id, "members.manage");
        const user = await findOrCreateUser(tx, email);
        const existing = await tx.membership.findUnique({
          where: { organizationId_userId: { organizationId, userId: user.id } },
        });
        if (existing) {
          // Matches only a revoked row, so two concurrent re-adds cannot both succeed.
          const { count } = await tx.membership.updateMany({
            where: { id: existing.id, revokedAt: { not: null } },
            data: { ...data, revokedAt: null },
          });
          if (count === 0) throw conflict();
        }
        const membership = existing
          ? { ...existing, ...data }
          : await tx.membership.create({ data: { ...data, organizationId, userId: user.id } });
        await tx.apiToken.create({
          data: { membershipId: membership.id, organizationId, tokenHash: hashToken(token) },
        });
        return { ...toMember({ ...membership, user }), token };
      });
    } catch (error) {
      if (isPrismaError(error, "P2002")) throw conflict();
      throw error;
    }
  }

  async remove(principal: Me, id: string): Promise<void> {
    const organizationId = principal.organization.id;
    const callerId = principal.membership.id;
    // PostgreSQL ignores the letter case of a UUID, so this comparison must too.
    if (id.toLowerCase() === callerId) throw new ConflictException("You cannot remove yourself");

    try {
      await this.db.transaction({ organizationId }, async (tx) => {
        // Two admins removing each other deadlock on each other's row. PostgreSQL aborts one
        // after about a second, so one admin always remains.
        await holdPermission(tx, organizationId, callerId, "members.manage");
        const { count } = await tx.membership.updateMany({
          where: { id, organizationId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        if (count === 0) throw new NotFoundException();
        await tx.apiToken.deleteMany({ where: { membershipId: id, organizationId } });
      });
    } catch (error) {
      if (isWriteConflict(error)) {
        throw new ConflictException("Changed at the same time, try again");
      }
      throw error;
    }
  }
}
