ALTER POLICY "Demand specs: read visible demand" ON storage.objects
USING (
  bucket_id = 'demand-specs'
  AND (SELECT auth.uid()) IS NOT NULL
  AND EXISTS (
    SELECT 1
    FROM public.demands d
    WHERE d.id = ((storage.foldername(objects.name))[1])::uuid
      AND (
        (SELECT public.has_any_role((SELECT auth.uid()), ARRAY['hrbp','operations','ceo']::public.app_role[]))
        OR (
          (SELECT public.has_role((SELECT auth.uid()), 'sourceur'::public.app_role))
          AND d.assigned_to = (SELECT auth.uid())
        )
      )
  )
);

COMMENT ON POLICY "Demand specs: read visible demand" ON storage.objects IS
'Caller-bound demand access: assigned Sourceurs and authorized business reviewers only; uploader ownership alone never grants access.';