ALTER TABLE public.demands
  ADD COLUMN job_spec_path text,
  ADD COLUMN job_spec_name text;

COMMENT ON COLUMN public.demands.job_spec_path IS 'Private storage path in the demand-specs bucket for the job specification PDF.';
COMMENT ON COLUMN public.demands.job_spec_name IS 'Original filename of the job specification PDF.';

CREATE POLICY "Demand specs: read visible demand" ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'demand-specs'
  AND EXISTS (
    SELECT 1 FROM public.demands d
    WHERE d.id = ((storage.foldername(name))[1])::uuid
  )
);

CREATE POLICY "Demand specs: managers upload" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'demand-specs'
  AND storage.extension(name) = 'pdf'
  AND (select public.has_any_role((select auth.uid()), ARRAY['hrbp','operations']::public.app_role[]))
  AND EXISTS (
    SELECT 1 FROM public.demands d
    WHERE d.id = ((storage.foldername(name))[1])::uuid
  )
);

CREATE POLICY "Demand specs: managers replace" ON storage.objects
FOR UPDATE TO authenticated
USING (
  bucket_id = 'demand-specs'
  AND (select public.has_any_role((select auth.uid()), ARRAY['hrbp','operations']::public.app_role[]))
  AND EXISTS (
    SELECT 1 FROM public.demands d
    WHERE d.id = ((storage.foldername(name))[1])::uuid
  )
)
WITH CHECK (
  bucket_id = 'demand-specs'
  AND storage.extension(name) = 'pdf'
  AND (select public.has_any_role((select auth.uid()), ARRAY['hrbp','operations']::public.app_role[]))
  AND EXISTS (
    SELECT 1 FROM public.demands d
    WHERE d.id = ((storage.foldername(name))[1])::uuid
  )
);

CREATE POLICY "Demand specs: managers delete" ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'demand-specs'
  AND (select public.has_any_role((select auth.uid()), ARRAY['hrbp','operations']::public.app_role[]))
  AND EXISTS (
    SELECT 1 FROM public.demands d
    WHERE d.id = ((storage.foldername(name))[1])::uuid
  )
);