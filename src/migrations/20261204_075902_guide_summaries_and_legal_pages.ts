import { type MigrateUpArgs, type MigrateDownArgs, sql } from '@payloadcms/db-postgres'
import { randomBytes } from 'node:crypto'
import cookiesPolicy from './data/cookies-policy.json'
import termsOfService from './data/terms-of-service.json'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "payload"."cookies_policy_sections" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar NOT NULL,
  	"content" jsonb NOT NULL
  );
  
  CREATE TABLE "payload"."cookies_policy" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "payload"."cookies_policy_locales" (
  	"title" varchar NOT NULL,
  	"introduction" jsonb NOT NULL,
  	"contact" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "payload"."terms_of_service_sections" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar NOT NULL,
  	"content" jsonb NOT NULL
  );
  
  CREATE TABLE "payload"."terms_of_service" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "payload"."terms_of_service_locales" (
  	"title" varchar NOT NULL,
  	"introduction" jsonb NOT NULL,
  	"contact" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "payload"."guides_locales" ADD COLUMN "summary" varchar;
  ALTER TABLE "payload"."_guides_v_locales" ADD COLUMN "version_summary" varchar;
  ALTER TABLE "payload"."cookies_policy_sections" ADD CONSTRAINT "cookies_policy_sections_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."cookies_policy"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."cookies_policy_locales" ADD CONSTRAINT "cookies_policy_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."cookies_policy"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."terms_of_service_sections" ADD CONSTRAINT "terms_of_service_sections_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."terms_of_service"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."terms_of_service_locales" ADD CONSTRAINT "terms_of_service_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."terms_of_service"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "cookies_policy_sections_order_idx" ON "payload"."cookies_policy_sections" USING btree ("_order");
  CREATE INDEX "cookies_policy_sections_parent_id_idx" ON "payload"."cookies_policy_sections" USING btree ("_parent_id");
  CREATE INDEX "cookies_policy_sections_locale_idx" ON "payload"."cookies_policy_sections" USING btree ("_locale");
  CREATE UNIQUE INDEX "cookies_policy_locales_locale_parent_id_unique" ON "payload"."cookies_policy_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "terms_of_service_sections_order_idx" ON "payload"."terms_of_service_sections" USING btree ("_order");
  CREATE INDEX "terms_of_service_sections_parent_id_idx" ON "payload"."terms_of_service_sections" USING btree ("_parent_id");
  CREATE INDEX "terms_of_service_sections_locale_idx" ON "payload"."terms_of_service_sections" USING btree ("_locale");
  CREATE UNIQUE INDEX "terms_of_service_locales_locale_parent_id_unique" ON "payload"."terms_of_service_locales" USING btree ("_locale","_parent_id");

  UPDATE "payload"."guides_locales" SET "summary" = "bio" WHERE "bio" IS NOT NULL;
  UPDATE "payload"."_guides_v_locales" SET "version_summary" = "version_bio" WHERE "version_bio" IS NOT NULL;`)

  for (const [table, translations] of [
    ['cookies_policy', cookiesPolicy],
    ['terms_of_service', termsOfService],
  ] as const) {
    const { rows } = await db.execute<{ id: number }>(sql`
      INSERT INTO "payload".${sql.identifier(table)} (created_at, updated_at)
      VALUES (now(), now()) RETURNING id;
    `)
    const pageId = rows[0]!.id

    for (const [locale, page] of Object.entries(translations)) {
      await db.execute(sql`
        INSERT INTO "payload".${sql.identifier(`${table}_locales`)}
          (_parent_id, _locale, title, introduction, contact)
        VALUES (${pageId}, ${locale}, ${page.title}, ${JSON.stringify(page.introduction)}::jsonb, ${JSON.stringify(page.contact)}::jsonb);
      `)

      for (const [index, section] of page.sections.entries()) {
        await db.execute(sql`
          INSERT INTO "payload".${sql.identifier(`${table}_sections`)}
            (_parent_id, _locale, _order, id, heading, content)
          VALUES (${pageId}, ${locale}, ${index + 1}, ${randomBytes(12).toString('hex')}, ${section.heading}, ${JSON.stringify(section.content)}::jsonb);
        `)
      }
    }
  }
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "payload"."cookies_policy_sections" CASCADE;
  DROP TABLE "payload"."cookies_policy" CASCADE;
  DROP TABLE "payload"."cookies_policy_locales" CASCADE;
  DROP TABLE "payload"."terms_of_service_sections" CASCADE;
  DROP TABLE "payload"."terms_of_service" CASCADE;
  DROP TABLE "payload"."terms_of_service_locales" CASCADE;
  ALTER TABLE "payload"."guides_locales" DROP COLUMN "summary";
  ALTER TABLE "payload"."_guides_v_locales" DROP COLUMN "version_summary";`)
}
