-- CreateEnum
CREATE TYPE "ConferenceRole" AS ENUM ('chair', 'reviewer', 'author');

-- CreateTable
CREATE TABLE "conference_roles" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "conference_id" INTEGER NOT NULL,
    "role" "ConferenceRole" NOT NULL,
    "assigned_by" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "conference_roles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "conference_roles_conference_id_idx" ON "conference_roles"("conference_id");
CREATE UNIQUE INDEX "conference_roles_user_id_conference_id_role_key" ON "conference_roles"("user_id", "conference_id", "role");

-- AddForeignKey
ALTER TABLE "conference_roles" ADD CONSTRAINT "fk_cr_users" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "conference_roles" ADD CONSTRAINT "fk_cr_assigner" FOREIGN KEY ("assigned_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "conference_roles" ADD CONSTRAINT "fk_cr_conferences" FOREIGN KEY ("conference_id") REFERENCES "conferences"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- Postojeći predsjednici konferencija dobivaju zapis o ulozi
INSERT INTO "conference_roles" ("user_id", "conference_id", "role")
SELECT "chair_id", "id", 'chair' FROM "conferences" WHERE "chair_id" IS NOT NULL
ON CONFLICT DO NOTHING;
