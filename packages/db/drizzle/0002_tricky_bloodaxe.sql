CREATE TABLE "email_sync_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email_connection_id" uuid NOT NULL,
	"household_id" uuid NOT NULL,
	"status" varchar(20) NOT NULL,
	"emails_fetched" integer DEFAULT 0 NOT NULL,
	"emails_parsed" integer DEFAULT 0 NOT NULL,
	"errors" text,
	"started_at" timestamp NOT NULL,
	"completed_at" timestamp
);
--> statement-breakpoint
ALTER TABLE "email_sync_log" ADD CONSTRAINT "email_sync_log_email_connection_id_email_connections_id_fk" FOREIGN KEY ("email_connection_id") REFERENCES "public"."email_connections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "email_sync_log" ADD CONSTRAINT "email_sync_log_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "email_sync_log_connection_idx" ON "email_sync_log" USING btree ("email_connection_id");--> statement-breakpoint
CREATE INDEX "email_sync_log_household_idx" ON "email_sync_log" USING btree ("household_id");