-- MJ-13B: audit is metadata-only, private, append-only.
CREATE TABLE IF NOT EXISTS mj_internal.record_audit (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 at timestamptz NOT NULL DEFAULT now(),
 actor_user_id uuid,
 source_table text NOT NULL,
 operation text NOT NULL CHECK (operation IN ('INSERT','UPDATE','DELETE')),
 record_id uuid NOT NULL, business_id uuid NOT NULL, branch_id uuid NOT NULL
);
REVOKE ALL ON mj_internal.record_audit FROM PUBLIC, anon, authenticated;
ALTER TABLE mj_internal.record_audit ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS mj_record_audit_scope_time
 ON mj_internal.record_audit(business_id,branch_id,at DESC);

CREATE FUNCTION mj_internal.track_record_changes() RETURNS trigger
 LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $body$
BEGIN
 INSERT INTO mj_internal.record_audit(actor_user_id,source_table,operation,record_id,business_id,branch_id)
 VALUES (auth.uid(),TG_TABLE_NAME,TG_OP,
  CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END,
  CASE WHEN TG_OP = 'DELETE' THEN OLD.business_id ELSE NEW.business_id END,
  CASE WHEN TG_OP = 'DELETE' THEN OLD.branch_id ELSE NEW.branch_id END);
 RETURN NULL;
END $body$;
REVOKE ALL ON FUNCTION mj_internal.track_record_changes() FROM PUBLIC,anon,authenticated;

CREATE TRIGGER mj13b_customer_audit AFTER INSERT OR UPDATE OR DELETE
 ON public.mj_customers FOR EACH ROW EXECUTE FUNCTION mj_internal.track_record_changes();
CREATE TRIGGER mj13b_appointment_audit AFTER INSERT OR UPDATE OR DELETE
 ON public.mj_appointments FOR EACH ROW EXECUTE FUNCTION mj_internal.track_record_changes();

CREATE FUNCTION mj_internal.touch_updated_at() RETURNS trigger
 LANGUAGE plpgsql SET search_path = ''
AS $body$
BEGIN
 NEW.updated_at = now();
 RETURN NEW;
END $body$;
REVOKE ALL ON FUNCTION mj_internal.touch_updated_at() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER mj13b_customer_updated_at BEFORE UPDATE ON public.mj_customers
 FOR EACH ROW EXECUTE FUNCTION mj_internal.touch_updated_at();
CREATE TRIGGER mj13b_appointment_updated_at BEFORE UPDATE ON public.mj_appointments
 FOR EACH ROW EXECUTE FUNCTION mj_internal.touch_updated_at();
