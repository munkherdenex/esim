CREATE TYPE "public"."order_kind" AS ENUM('ESIM', 'TOPUP');--> statement-breakpoint
CREATE TYPE "public"."package_type" AS ENUM('BASE', 'TOPUP');--> statement-breakpoint
ALTER TABLE "topups" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "topups" CASCADE;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "kind" "order_kind" DEFAULT 'ESIM' NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "parent_order_id" uuid;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "qpay_paid_amount" integer;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "esim_tran_no" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "esim_status" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "smdp_status" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "esim_status_updated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "payment_checked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "fulfillment_started_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "fulfillment_lease_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "packages" ADD COLUMN "provider_slug" text;--> statement-breakpoint
ALTER TABLE "packages" ADD COLUMN "package_type" "package_type" DEFAULT 'BASE' NOT NULL;--> statement-breakpoint
ALTER TABLE "packages" ADD COLUMN "ip_export" text;--> statement-breakpoint
ALTER TABLE "packages" ADD COLUMN "network_speed" text;--> statement-breakpoint
ALTER TABLE "packages" ADD COLUMN "supports_top_up" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "packages" ADD COLUMN "provider_available" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_parent_order_id_orders_id_fk" FOREIGN KEY ("parent_order_id") REFERENCES "public"."orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "orders_customer_phone_idx" ON "orders" USING btree ("customer_phone");--> statement-breakpoint
CREATE INDEX "orders_provider_order_no_idx" ON "orders" USING btree ("provider_order_no");--> statement-breakpoint
CREATE INDEX "orders_esim_tran_no_idx" ON "orders" USING btree ("esim_tran_no");--> statement-breakpoint
CREATE INDEX "orders_parent_order_id_idx" ON "orders" USING btree ("parent_order_id");--> statement-breakpoint
CREATE INDEX "packages_country_type_idx" ON "packages" USING btree ("country_code","package_type");