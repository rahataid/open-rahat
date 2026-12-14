-- CreateTable
CREATE TABLE "core"."plugin_activations" (
    "organization_id" UUID NOT NULL,
    "plugin_id" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plugin_activations_pkey" PRIMARY KEY ("organization_id","plugin_id")
);

-- AddForeignKey
ALTER TABLE "core"."plugin_activations" ADD CONSTRAINT "plugin_activations_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Everything below is hand-written: Prisma's schema cannot express it.
GRANT SELECT, INSERT, DELETE ON "core"."plugin_activations" TO openrahat_app;

ALTER TABLE "core"."plugin_activations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "core"."plugin_activations" FORCE ROW LEVEL SECURITY;

CREATE POLICY own_organization ON "core"."plugin_activations"
  USING ("organization_id" = "core"."current_organization"())
  WITH CHECK ("organization_id" = "core"."current_organization"());
