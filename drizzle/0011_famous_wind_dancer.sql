CREATE INDEX "package_items_tenant_idx" ON "package_items" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX "plan_items_tenant_idx" ON "plan_items" USING btree ("tenant_id");