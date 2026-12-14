import { Injectable, type OnModuleDestroy } from "@nestjs/common";
import { PrismaPg } from "@prisma/adapter-pg";
import { databaseConfig } from "../config";
import { Prisma, PrismaClient } from "../generated/prisma/client";

/** What row-level security lets one transaction see. */
export interface DbContext {
  organizationId?: string;
  tokenHash?: string;
  userEmail?: string;
}

export type Tx = Prisma.TransactionClient;

/** The only hand-written SQL in core. Settings last until the transaction ends. */
export function setContext(
  tx: Tx,
  { organizationId = "", tokenHash = "", userEmail = "" }: DbContext,
) {
  return tx.$executeRaw`SELECT
    set_config('app.organization_id', ${organizationId}, true),
    set_config('app.token_hash', ${tokenHash}, true),
    set_config('app.user_email', ${userEmail}, true)`;
}

export function isPrismaError(error: unknown, code: string): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}

/** A deadlock or serialization failure. The driver adapter reports it outside Prisma's codes. */
export function isWriteConflict(error: unknown): boolean {
  return (
    isPrismaError(error, "P2034") ||
    (error instanceof Error && error.message === "TransactionWriteConflict")
  );
}

@Injectable()
export class Database implements OnModuleDestroy {
  private readonly client = new PrismaClient({ adapter: new PrismaPg(databaseConfig()) });

  /** Every query goes through here, so none runs without a context. */
  transaction<T>(context: DbContext, work: (tx: Tx) => Promise<T>): Promise<T> {
    return this.client.$transaction(async (tx) => {
      await setContext(tx, context);
      return work(tx);
    });
  }

  async onModuleDestroy() {
    await this.client.$disconnect();
  }
}
