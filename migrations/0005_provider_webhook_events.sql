CREATE TABLE "provider_webhook_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"notify_id" text NOT NULL,
	"notify_type" text NOT NULL,
	"payload" jsonb NOT NULL,
	"order_id" uuid,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "provider_webhook_events" ADD CONSTRAINT "provider_webhook_events_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "provider_webhook_events_notify_id_uq" ON "provider_webhook_events" USING btree ("notify_id");--> statement-breakpoint
CREATE INDEX "provider_webhook_events_received_at_idx" ON "provider_webhook_events" USING btree ("received_at");