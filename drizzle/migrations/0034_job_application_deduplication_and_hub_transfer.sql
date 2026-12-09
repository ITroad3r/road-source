ALTER TABLE public.job_applications
  ADD COLUMN talent_hub_cv_id uuid REFERENCES public.talent_hub_cvs(id) ON DELETE SET NULL,
  ADD COLUMN added_to_hub_at timestamp with time zone,
  ADD COLUMN added_to_hub_by uuid;

CREATE INDEX job_applications_talent_hub_cv_id_idx ON public.job_applications (talent_hub_cv_id);

UPDATE public.job_applications
SET email = lower(btrim(email))
WHERE email IS DISTINCT FROM lower(btrim(email));

WITH ranked AS (
  SELECT id, row_number() OVER (
    PARTITION BY job_id, lower(btrim(email))
    ORDER BY created_at, id
  ) AS occurrence
  FROM public.job_applications
)
UPDATE public.job_applications AS application
SET status = 'duplicate'
FROM ranked
WHERE application.id = ranked.id
  AND ranked.occurrence > 1
  AND application.status <> 'duplicate';

CREATE UNIQUE INDEX job_applications_one_email_per_job_idx
  ON public.job_applications (job_id, lower(btrim(email)))
  WHERE status <> 'duplicate';

CREATE OR REPLACE FUNCTION public.normalize_job_application_email()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.email := lower(btrim(NEW.email));
  RETURN NEW;
END;
$$;

CREATE TRIGGER normalize_job_application_email
BEFORE INSERT OR UPDATE OF email ON public.job_applications
FOR EACH ROW
EXECUTE FUNCTION public.normalize_job_application_email();

CREATE OR REPLACE FUNCTION public.promote_job_application_to_hub(_application_id uuid, _cv_url text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _application public.job_applications%rowtype;
  _job_title text;
  _cv_id uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'sourceur') THEN
    RAISE EXCEPTION 'Only a Sourcer can send an applicant to the Talent Hub';
  END IF;

  SELECT * INTO _application
  FROM public.job_applications
  WHERE id = _application_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Application not found';
  END IF;

  IF _application.talent_hub_cv_id IS NOT NULL THEN
    RETURN _application.talent_hub_cv_id;
  END IF;

  IF _application.status = 'duplicate' THEN
    RAISE EXCEPTION 'Duplicate applications cannot be sent to the Talent Hub';
  END IF;

  IF _cv_url IS NULL OR _cv_url !~ ('^' || auth.uid()::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|doc|docx)$') THEN
    RAISE EXCEPTION 'Invalid Talent Hub CV path';
  END IF;

  SELECT title INTO _job_title FROM public.job_openings WHERE id = _application.job_id;

  INSERT INTO public.talent_hub_cvs (
    full_name, email, phone, headline, summary, years_experience,
    linkedin_url, tags, cv_url, created_by
  ) VALUES (
    _application.full_name,
    _application.email,
    _application.phone,
    _job_title,
    _application.message,
    _application.years_experience,
    _application.linkedin_url,
    ARRAY['job-application'],
    _cv_url,
    auth.uid()
  )
  RETURNING id INTO _cv_id;

  UPDATE public.job_applications
  SET talent_hub_cv_id = _cv_id,
      added_to_hub_at = now(),
      added_to_hub_by = auth.uid()
  WHERE id = _application_id;

  RETURN _cv_id;
END;
$$;

REVOKE ALL ON FUNCTION public.promote_job_application_to_hub(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.promote_job_application_to_hub(uuid, text) TO authenticated;