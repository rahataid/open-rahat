-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "core";

-- CreateEnum
CREATE TYPE "core"."Role" AS ENUM ('admin', 'member');

-- CreateTable
CREATE TABLE "core"."organizations" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core"."users" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core"."memberships" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "display_name" TEXT NOT NULL,
    "role" "core"."Role" NOT NULL,
    "revoked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core"."api_tokens" (
    "id" UUID NOT NULL,
    "membership_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "api_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "organizations_slug_key" ON "core"."organizations"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "core"."users"("email");

-- CreateIndex
CREATE INDEX "memberships_user_id_idx" ON "core"."memberships"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "memberships_organization_id_user_id_key" ON "core"."memberships"("organization_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "memberships_id_organization_id_key" ON "core"."memberships"("id", "organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "api_tokens_token_hash_key" ON "core"."api_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "api_tokens_membership_id_idx" ON "core"."api_tokens"("membership_id");

-- AddForeignKey
ALTER TABLE "core"."memberships" ADD CONSTRAINT "memberships_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core"."memberships" ADD CONSTRAINT "memberships_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "core"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core"."api_tokens" ADD CONSTRAINT "api_tokens_membership_id_organization_id_fkey" FOREIGN KEY ("membership_id", "organization_id") REFERENCES "core"."memberships"("id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Everything below is hand-written: Prisma's schema cannot express it.
ALTER TABLE "core"."users" ADD CONSTRAINT "users_email_lower" CHECK ("email" = lower("email"));

-- The application role gets only the statements it uses. It owns nothing.
GRANT USAGE ON SCHEMA "core" TO openrahat_app;
GRANT SELECT, INSERT ON "core"."organizations", "core"."users" TO openrahat_app;
GRANT SELECT, INSERT ON "core"."memberships" TO openrahat_app;
-- A membership never moves to another person or organization.
GRANT UPDATE ("role", "display_name", "revoked_at") ON "core"."memberships" TO openrahat_app;
GRANT SELECT, INSERT, DELETE ON "core"."api_tokens" TO openrahat_app;

-- The organization of the current transaction; NULL, so matching nothing, when none is set.
CREATE FUNCTION "core"."current_organization"() RETURNS uuid LANGUAGE sql STABLE
AS $$ SELECT NULLIF(current_setting('app.organization_id', true), '')::uuid $$;

ALTER TABLE "core"."organizations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "core"."organizations" FORCE ROW LEVEL SECURITY;
ALTER TABLE "core"."users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "core"."users" FORCE ROW LEVEL SECURITY;
ALTER TABLE "core"."memberships" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "core"."memberships" FORCE ROW LEVEL SECURITY;
ALTER TABLE "core"."api_tokens" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "core"."api_tokens" FORCE ROW LEVEL SECURITY;

CREATE POLICY own_organization ON "core"."organizations"
  USING ("id" = "core"."current_organization"())
  WITH CHECK ("id" = "core"."current_organization"());

CREATE POLICY own_organization ON "core"."memberships"
  USING ("organization_id" = "core"."current_organization"())
  WITH CHECK ("organization_id" = "core"."current_organization"());

CREATE POLICY own_organization ON "core"."api_tokens"
  USING ("organization_id" = "core"."current_organization"())
  WITH CHECK ("organization_id" = "core"."current_organization"());

-- Authentication reads one token, by hash, before the organization is known.
CREATE POLICY presented_token ON "core"."api_tokens" FOR SELECT
  USING ("token_hash" = current_setting('app.token_hash', true));

-- A user is visible to organizations they belong to, and to a request naming their exact email
-- (needed to associate an existing person). There is no UPDATE or DELETE policy or grant.
CREATE POLICY member_or_named_email ON "core"."users" FOR SELECT
  USING (
    "email" = current_setting('app.user_email', true)
    OR EXISTS (
      SELECT 1 FROM "core"."memberships" m
      WHERE m."user_id" = "users"."id" AND m."organization_id" = "core"."current_organization"()
    )
  );
CREATE POLICY add_named_email ON "core"."users" FOR INSERT
  WITH CHECK ("email" = current_setting('app.user_email', true));
