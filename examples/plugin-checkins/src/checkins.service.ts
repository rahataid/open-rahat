import { Injectable, PluginDatabase } from "@openrahat/plugin-sdk";
import type { Principal } from "@openrahat/plugin-sdk";
import { checkinRowSchema, type Checkin, type CheckinRow, type CreateCheckin } from "./checkins.schemas";

const COLUMNS = "id, membership_id, place, note, created_at";

function toCheckin({ id, membership_id, place, note, created_at }: CheckinRow): Checkin {
  return { id, membershipId: membership_id, place, note, createdAt: created_at.toISOString() };
}

/** Each query names the organization, and row-level security enforces it again. */
@Injectable()
export class CheckinsService {
  constructor(private readonly db: PluginDatabase) {}

  list(who: Principal): Promise<Checkin[]> {
    return this.db.transaction(who, async (sql) => {
      const rows = await sql.query(
        checkinRowSchema,
        `SELECT ${COLUMNS} FROM checkins WHERE organization_id = $1 ORDER BY created_at, id`,
        [who.organization.id],
      );
      return rows.map(toCheckin);
    });
  }

  create(who: Principal, { place, note }: CreateCheckin): Promise<Checkin> {
    return this.db.transaction(who, async (sql) => {
      const [row] = await sql.query(
        checkinRowSchema,
        `INSERT INTO checkins (organization_id, membership_id, place, note) VALUES ($1, $2, $3, $4)
         RETURNING ${COLUMNS}`,
        [who.organization.id, who.membership.id, place, note ?? null],
      );
      return toCheckin(row);
    });
  }
}
