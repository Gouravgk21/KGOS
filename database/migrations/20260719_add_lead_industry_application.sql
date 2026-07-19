-- Link CRM leads to the normalized KAFS industry and application catalogs.
ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS industry_id uuid,
  ADD COLUMN IF NOT EXISTS application_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'leads_industry_id_fkey') THEN
    ALTER TABLE public.leads
      ADD CONSTRAINT leads_industry_id_fkey
      FOREIGN KEY (industry_id) REFERENCES public.industries(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'leads_application_id_fkey') THEN
    ALTER TABLE public.leads
      ADD CONSTRAINT leads_application_id_fkey
      FOREIGN KEY (application_id) REFERENCES public.applications(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS leads_industry_idx ON public.leads(industry_id);
CREATE INDEX IF NOT EXISTS leads_application_idx ON public.leads(application_id);
