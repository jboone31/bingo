-- Migration: 0015_submitters
-- A square can have several submitters, written in the one `submitter` field and
-- separated by semicolons: `Sam; Alex`. The app stores the normalized form (names
-- trimmed, joined with '; '). `submitter_keys` is each name in lower case, so the
-- pool can filter by one whole name. The field limit rises from 60 to 120 characters.
begin;

-- Limit: replace the unnamed check on `submitter` (found by its definition). -----

do $$
declare
  existing text;
begin
  for existing in
    select conname
      from pg_constraint
     where conrelid = 'public.submissions'::regclass
       and contype = 'c'
       and pg_get_constraintdef(oid) like '%submitter%'
  loop
    execute format('alter table public.submissions drop constraint %I', existing);
  end loop;
end;
$$;

alter table public.submissions
  add constraint submissions_submitter_check
  check (submitter = btrim(submitter) and char_length(submitter) <= 120);

-- Names as lower-case keys -----------------------------------------------------

alter table public.submissions
  add column submitter_keys text[]
  generated always as (string_to_array(lower(submitter), '; ')) stored;

create index submissions_submitter_keys_idx
  on public.submissions using gin (submitter_keys);

-- Views ----------------------------------------------------------------------

-- Same body as 0011; `s.*` now also exposes submitter_keys (the last column).
create or replace view public.available_submissions
  with (security_invoker = true) as
  select s.*
    from public.submissions s
   where not exists (
     select 1
       from public.draft_picks p
       join public.draft_group_members m on m.group_id = p.group_id
       join public.leagues l on l.id = p.league_id
      where p.league_id = s.league_id
        and p.submission_id = s.id
        and m.user_id = (select auth.uid())
        and l.status = 'drafting'
   );

-- Distinct submitter names ignoring case, with counts, for the pool filter.
create view public.pool_submitters with (security_invoker = true) as
  select s.league_id,
         n.key,
         min(n.label) as label,
         count(*)::int as count
    from public.submissions s
   cross join lateral unnest(s.submitter_keys,
                             string_to_array(s.submitter, '; ')) as n(key, label)
   group by s.league_id, n.key;

create view public.available_pool_submitters with (security_invoker = true) as
  select s.league_id,
         n.key,
         min(n.label) as label,
         count(*)::int as count
    from public.available_submissions s
   cross join lateral unnest(s.submitter_keys,
                             string_to_array(s.submitter, '; ')) as n(key, label)
   group by s.league_id, n.key;

-- Grants -----------------------------------------------------------------------

revoke all on table public.pool_submitters, public.available_pool_submitters
  from anon, authenticated;
grant select on table public.pool_submitters, public.available_pool_submitters
  to authenticated;

commit;
