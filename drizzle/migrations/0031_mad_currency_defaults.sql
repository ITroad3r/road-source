ALTER TABLE public.candidate_financials ALTER COLUMN currency SET DEFAULT 'MAD';
ALTER TABLE public.compensation_proposals ALTER COLUMN currency SET DEFAULT 'MAD';
ALTER TABLE public.active_resource_financials ALTER COLUMN currency SET DEFAULT 'MAD';
DO $migration$
DECLARE definition text;
BEGIN
 SELECT pg_get_functiondef('public.create_active_resource_on_placement()'::regprocedure) INTO definition;
 definition := replace(definition, 'COALESCE(NULLIF(f.currency,''''),''EUR'')', 'COALESCE(NULLIF(f.currency,''''),''MAD'')');
 EXECUTE definition;
END $migration$;