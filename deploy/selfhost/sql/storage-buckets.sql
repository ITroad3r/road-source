-- Private file buckets used by the app. All four are private: files are only reachable through
-- the access rules created by the migrations. Safe to run again.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('cvs', 'cvs', false, null, null),
  ('candidate-tests', 'candidate-tests', false, 10485760, array['application/pdf']),
  ('demand-specs', 'demand-specs', false, 10485760, array['application/pdf']),
  ('job-applications', 'job-applications', false, 10485760,
     array['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
