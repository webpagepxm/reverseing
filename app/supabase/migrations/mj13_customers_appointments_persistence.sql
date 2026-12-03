-- MJ-13: tenant-scoped real persistence, applied to mambo-jambo-dev.
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE TABLE public.mj_customers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 business_id uuid NOT NULL, branch_id uuid NOT NULL,
 full_name text NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 1 AND 160),
 phone text NOT NULL CHECK (char_length(btrim(phone)) BETWEEN 5 AND 32),
 email text CHECK (email IS NULL OR char_length(email) <= 254),
 notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 2000),
 archived boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(id,business_id,branch_id),
 FOREIGN KEY(business_id,branch_id) REFERENCES public.branches(business_id,id)
);
CREATE INDEX mj_customers_tenant_branch ON public.mj_customers(business_id,branch_id,full_name);
CREATE TABLE public.mj_appointments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 business_id uuid NOT NULL, branch_id uuid NOT NULL, customer_id uuid NOT NULL,
 professional_name text NOT NULL CHECK (char_length(btrim(professional_name)) BETWEEN 1 AND 120),
 service_name text NOT NULL CHECK (char_length(btrim(service_name)) BETWEEN 1 AND 160),
 start_at timestamptz NOT NULL, end_at timestamptz NOT NULL,
 status text NOT NULL DEFAULT 'booked' CHECK(status IN ('booked','completed','cancelled','no_show')),
 notes text NOT NULL DEFAULT '' CHECK(char_length(notes) <= 2000),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(end_at > start_at AND end_at <= start_at + interval '12 hours'),
 FOREIGN KEY(business_id,branch_id) REFERENCES public.branches(business_id,id),
 FOREIGN KEY(customer_id,business_id,branch_id) REFERENCES public.mj_customers(id,business_id,branch_id),
 CONSTRAINT mj_appointments_no_overlap EXCLUDE USING gist (
   branch_id WITH =, professional_name WITH =, tstzrange(start_at,end_at,'[)') WITH &&
 ) WHERE(status='booked')
);
CREATE INDEX mj_appointments_tenant_time ON public.mj_appointments(business_id,branch_id,start_at);
ALTER TABLE public.mj_customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mj_appointments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.mj_customers, public.mj_appointments FROM public,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.mj_customers,public.mj_appointments TO authenticated;
CREATE POLICY mj13_customer_select ON public.mj_customers FOR SELECT TO authenticated USING (
 mj_internal.can_access(business_id,branch_id,'clients.view') OR mj_internal.can_access(business_id,branch_id,'clients.manage'));
CREATE POLICY mj13_customer_insert ON public.mj_customers FOR INSERT TO authenticated WITH CHECK (
 mj_internal.can_access(business_id,branch_id,'clients.manage'));
CREATE POLICY mj13_customer_update ON public.mj_customers FOR UPDATE TO authenticated
 USING (mj_internal.can_access(business_id,branch_id,'clients.manage'))
 WITH CHECK (mj_internal.can_access(business_id,branch_id,'clients.manage'));
CREATE POLICY mj13_appointment_select ON public.mj_appointments FOR SELECT TO authenticated USING (
 mj_internal.can_access(business_id,branch_id,'agenda.view')
 OR mj_internal.can_access(business_id,branch_id,'agenda.create')
 OR mj_internal.can_access(business_id,branch_id,'agenda.update'));
CREATE POLICY mj13_appointment_insert ON public.mj_appointments FOR INSERT TO authenticated WITH CHECK (
 mj_internal.can_access(business_id,branch_id,'agenda.create'));
CREATE POLICY mj13_appointment_update ON public.mj_appointments FOR UPDATE TO authenticated
 USING (mj_internal.can_access(business_id,branch_id,'agenda.update'))
 WITH CHECK (mj_internal.can_access(business_id,branch_id,'agenda.update'));
