-- One line per schema item (columns, constraints, indexes, access rules, functions, triggers,
-- enums, permissions of the anon/authenticated/service_role roles). Compared with expected-fingerprint.txt.
with roles(r) as (values ('anon'),('authenticated'),('service_role')),
items as (
 select 'col|'||c.relname||'.'||a.attname as k, format_type(a.atttypid,a.atttypmod)||'|'||a.attnotnull::text||'|'||coalesce(pg_get_expr(d.adbin,d.adrelid),'')||'|'||a.attidentity::text||a.attgenerated::text as v
   from pg_attribute a join pg_class c on c.oid=a.attrelid join pg_namespace n on n.oid=c.relnamespace left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum
   where n.nspname='public' and c.relkind='r' and a.attnum>0 and not a.attisdropped
 union all select 'con|'||c.relname||'.'||o.conname, pg_get_constraintdef(o.oid) from pg_constraint o join pg_class c on c.oid=o.conrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public'
 union all select 'idx|'||indexname, indexdef from pg_indexes where schemaname='public'
 union all select 'pol|'||schemaname||'.'||tablename||'.'||policyname, permissive||'|'||cmd||'|'||array_to_string(roles,',')||'|'||coalesce(qual,'')||'|'||coalesce(with_check,'') from pg_policies where schemaname in ('public','storage','realtime')
 union all select 'fn|'||p.proname||'('||pg_get_function_identity_arguments(p.oid)||')', p.prosecdef::text||'|'||p.provolatile::text||'|'||coalesce(array_to_string(p.proconfig,','),'')||'|'||pg_get_function_result(p.oid)||'|'||md5(p.prosrc) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'
 union all select 'trg|'||n.nspname||'.'||c.relname||'.'||t.tgname, pg_get_triggerdef(t.oid) from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace join pg_proc p on p.oid=t.tgfoid join pg_namespace pn on pn.oid=p.pronamespace where not t.tgisinternal and pn.nspname='public'
 union all select 'enum|'||t.typname, string_agg(e.enumlabel, ',' order by e.enumsortorder) from pg_type t join pg_enum e on e.enumtypid=t.oid join pg_namespace n on n.oid=t.typnamespace where n.nspname='public' group by t.typname
 union all select 'rls|'||c.relname, c.relrowsecurity::text||'|'||c.relforcerowsecurity::text from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r'
 union all select 'tgrant|'||c.relname||'|'||r, (select string_agg(p, ',' order by p) from unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p where has_table_privilege(r, c.oid, p)) from pg_class c join pg_namespace n on n.oid=c.relnamespace cross join roles where n.nspname='public' and c.relkind='r'
 union all select 'cgrant|'||c.relname||'|'||r, md5(string_agg(a.attname||':'||has_column_privilege(r,c.oid,a.attnum,'SELECT')||has_column_privilege(r,c.oid,a.attnum,'INSERT')||has_column_privilege(r,c.oid,a.attnum,'UPDATE'), ',' order by a.attname)) from pg_class c join pg_namespace n on n.oid=c.relnamespace join pg_attribute a on a.attrelid=c.oid and a.attnum>0 and not a.attisdropped cross join roles where n.nspname='public' and c.relkind='r' group by c.relname, r
 union all select 'fgrant|'||p.proname||'('||pg_get_function_identity_arguments(p.oid)||')|'||r, has_function_privilege(r, p.oid, 'EXECUTE')::text from pg_proc p join pg_namespace n on n.oid=p.pronamespace cross join roles where n.nspname='public'
 union all select 'sgrant|'||c.relname||'|'||r, has_sequence_privilege(r, c.oid, 'USAGE')::text||has_sequence_privilege(r, c.oid, 'SELECT')::text from pg_class c join pg_namespace n on n.oid=c.relnamespace cross join roles where n.nspname='public' and c.relkind='S'
 union all select 'pub|'||pubname||'|'||schemaname||'.'||tablename, '' from pg_publication_tables where pubname='supabase_realtime'
 union all select 'schema|public|'||r, has_schema_privilege(r,'public','USAGE')::text||has_schema_privilege(r,'public','CREATE')::text from roles
)
select string_agg(k||'#'||substr(md5(coalesce(v,'')),1,10), E'\n' order by k) as fp from items
