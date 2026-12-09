DROP POLICY IF EXISTS "Applicants upload CV" ON storage.objects;
CREATE POLICY "Applicants upload CV" ON storage.objects FOR INSERT TO anon, authenticated
WITH CHECK (
  bucket_id = 'job-applications'
  AND array_length(storage.foldername(name), 1) = 1
  AND name ~ '^[0-9a-f-]{36}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|doc|docx)$'
  AND (storage.foldername(name))[1] IN (SELECT id::text FROM public.job_openings WHERE status = 'open')
);