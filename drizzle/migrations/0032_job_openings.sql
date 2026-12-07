CREATE TABLE public.job_openings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  location text,
  contract_type text,
  work_mode text,
  department text,
  description text,
  responsibilities text,
  requirements text,
  skills text[] NOT NULL DEFAULT '{}',
  min_years_experience integer,
  education_level text,
  languages text,
  salary_range text,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.job_openings TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.job_openings TO authenticated;
GRANT ALL ON public.job_openings TO service_role;
ALTER TABLE public.job_openings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public reads open jobs" ON public.job_openings FOR SELECT TO anon, authenticated USING (status = 'open');
CREATE POLICY "Staff read all jobs" ON public.job_openings FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['sourceur','hrbp','operations','ceo']::app_role[]));
CREATE POLICY "Sourcing creates jobs" ON public.job_openings FOR INSERT TO authenticated
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['sourceur','hrbp']::app_role[]) AND created_by = auth.uid());
CREATE POLICY "Sourcing updates jobs" ON public.job_openings FOR UPDATE TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['sourceur','hrbp']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['sourceur','hrbp']::app_role[]));
CREATE POLICY "Sourcing deletes jobs" ON public.job_openings FOR DELETE TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['sourceur','hrbp']::app_role[]));
CREATE TRIGGER job_openings_updated_at BEFORE UPDATE ON public.job_openings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.job_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES public.job_openings(id) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 120),
  email text NOT NULL CHECK (char_length(email) <= 255),
  phone text NOT NULL CHECK (char_length(phone) <= 40),
  years_experience integer NOT NULL CHECK (years_experience BETWEEN 0 AND 60),
  education_level text NOT NULL,
  certifications text CHECK (char_length(certifications) <= 1000),
  linkedin_url text CHECK (char_length(linkedin_url) <= 300),
  message text CHECK (char_length(message) <= 3000),
  cv_path text NOT NULL,
  status text NOT NULL DEFAULT 'new',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT INSERT ON public.job_applications TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.job_applications TO authenticated;
GRANT ALL ON public.job_applications TO service_role;
ALTER TABLE public.job_applications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone applies to open job" ON public.job_applications FOR INSERT TO anon, authenticated
  WITH CHECK (status = 'new' AND EXISTS (SELECT 1 FROM public.job_openings j WHERE j.id = job_id AND j.status = 'open'));
CREATE POLICY "Staff read applications" ON public.job_applications FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['sourceur','hrbp','operations','ceo']::app_role[]));
CREATE POLICY "Sourcing updates applications" ON public.job_applications FOR UPDATE TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['sourceur','hrbp']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['sourceur','hrbp']::app_role[]));
CREATE POLICY "Sourcing deletes applications" ON public.job_applications FOR DELETE TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['sourceur','hrbp']::app_role[]));
CREATE INDEX job_applications_job_idx ON public.job_applications(job_id);

CREATE POLICY "Applicants upload CV" ON storage.objects FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id = 'job-applications' AND (storage.foldername(name))[1] IN (SELECT id::text FROM public.job_openings WHERE status = 'open'));
CREATE POLICY "Staff read applicant CVs" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'job-applications' AND public.has_any_role(auth.uid(), ARRAY['sourceur','hrbp','operations','ceo']::app_role[]));
CREATE POLICY "Sourcing deletes applicant CVs" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'job-applications' AND public.has_any_role(auth.uid(), ARRAY['sourceur','hrbp']::app_role[]));