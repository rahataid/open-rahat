import { Injectable, NotFoundException, PluginDatabase } from "@openrahat/plugin-sdk";
import type { Principal } from "@openrahat/plugin-sdk";
import { noteRowSchema, type CreateNote, type Note, type NoteRow } from "./notes.schemas";

const COLUMNS = "id, membership_id, text, created_at";

function toNote({ id, membership_id, text, created_at }: NoteRow): Note {
  return { id, membershipId: membership_id, text, createdAt: created_at.toISOString() };
}

/** Each query names the organization, and row-level security enforces it again. */
@Injectable()
export class NotesService {
  constructor(private readonly db: PluginDatabase) {}

  list(who: Principal): Promise<Note[]> {
    return this.db.transaction(who, async (sql) => {
      const rows = await sql.query(
        noteRowSchema,
        `SELECT ${COLUMNS} FROM notes WHERE organization_id = $1 ORDER BY created_at, id`,
        [who.organization.id],
      );
      return rows.map(toNote);
    });
  }

  get(who: Principal, id: string): Promise<Note> {
    return this.db.transaction(who, async (sql) => {
      const [row] = await sql.query(
        noteRowSchema,
        `SELECT ${COLUMNS} FROM notes WHERE organization_id = $1 AND id = $2`,
        [who.organization.id, id],
      );
      if (!row) throw new NotFoundException();
      return toNote(row);
    });
  }

  create(who: Principal, { text }: CreateNote): Promise<Note> {
    return this.db.transaction(who, async (sql) => {
      const [row] = await sql.query(
        noteRowSchema,
        `INSERT INTO notes (organization_id, membership_id, text) VALUES ($1, $2, $3)
         RETURNING ${COLUMNS}`,
        [who.organization.id, who.membership.id, text],
      );
      return toNote(row);
    });
  }
}
