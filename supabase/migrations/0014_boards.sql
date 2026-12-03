-- Migration: 0014_boards
-- F10: boards. When the last group finishes, in the transaction of that pick, the
-- league gets one random layout (round 1 at the center, position 12; rounds 2 to 25
-- on the other 24 positions in random order) and every member gets a 5x5 board built
-- from their picks through it. Both are written once and never edited. Members read
-- every board in their league. Replaces draft_complete_if_done from 0011, and
-- backfills leagues already complete.
begin;

create table public.board_layouts (
  league_id uuid not null references public.leagues (id) on delete cascade,
  round int not null check (round between 1 and 25),
  position int not null check (position between 0 and 24),
  created_at timestamptz not null default now(),
  primary key (league_id, round),
  constraint board_layouts_one_position unique (league_id, position),
  constraint board_layouts_center check ((round = 1) = (position = 12))
);

create table public.board_squares (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null,
  user_id uuid not null,
  position int not null check (position between 0 and 24),
  round int not null check (round between 1 and 25),
  submission_id uuid not null,
  created_at timestamptz not null default now(),
  constraint board_squares_member_fkey foreign key (league_id, user_id)
    references public.league_members (league_id, user_id) on delete cascade,
  constraint board_squares_submission_fkey foreign key (league_id, submission_id)
    references public.submissions (league_id, id) on delete cascade,
  constraint board_squares_layout_fkey foreign key (league_id, round)
    references public.board_layouts (league_id, round) on delete cascade,
  constraint board_squares_one_position unique (league_id, user_id, position),
  constraint board_squares_one_round unique (league_id, user_id, round)
);

alter table public.board_layouts enable row level security;
alter table public.board_squares enable row level security;

create policy board_layouts_select_member on public.board_layouts
  for select to authenticated using (public.is_league_member(league_id));
create policy board_squares_select_member on public.board_squares
  for select to authenticated using (public.is_league_member(league_id));

create function public.boards_immutable() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  raise exception 'boards_immutable';
end;
$$;
create trigger board_layouts_immutable
  before update on public.board_layouts
  for each row execute function public.boards_immutable();
create trigger board_squares_immutable
  before update on public.board_squares
  for each row execute function public.boards_immutable();

-- Generate the league's layout and boards. Does nothing if a layout exists. Raises
-- board_generation_failed if any member lacks exactly one pick in each round 1 to 25.
create function public.generate_boards(p_league uuid) returns void
  language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.board_layouts where league_id = p_league) then
    return;
  end if;
  if not exists (select 1 from public.draft_clocks where league_id = p_league)
     or exists (
       select 1
         from public.league_members m
         left join public.draft_picks p
           on p.league_id = m.league_id and p.user_id = m.user_id
        where m.league_id = p_league
        group by m.user_id
       having count(p.id) <> 25 or count(distinct p.round) <> 25
     ) then
    raise exception 'board_generation_failed';
  end if;

  insert into public.board_layouts (league_id, round, position)
  values (p_league, 1, 12);
  insert into public.board_layouts (league_id, round, position)
  select p_league, r.round, s.position
    from (select row_number() over (order by g) + 1 as round, g
            from generate_series(1, 24) g) r
    join (select row_number() over (order by random()) as n, pos as position
            from generate_series(0, 24) pos where pos <> 12) s
      on s.n = r.round - 1;

  insert into public.board_squares (league_id, user_id, position, round, submission_id)
  select p.league_id, p.user_id, l.position, p.round, p.submission_id
    from public.draft_picks p
    join public.board_layouts l on l.league_id = p.league_id and l.round = p.round
   where p.league_id = p_league;
end;
$$;

-- Completion now also generates boards, in the same transaction (F7 hook).
create or replace function public.draft_complete_if_done(p_league uuid) returns boolean
  language plpgsql security definer set search_path = '' as $$
declare
  group_total int;
begin
  if not exists (
    select 1 from public.leagues where id = p_league and status = 'drafting'
  ) then
    return false;
  end if;
  if exists (
    select 1 from public.draft_clocks
     where league_id = p_league and finished_at is null
  ) then
    return false;
  end if;
  select count(*) into group_total from public.draft_clocks where league_id = p_league;
  if group_total = 0 then
    return false;
  end if;
  update public.leagues
     set status = 'in_progress', draft_completed_at = now()
   where id = p_league;
  perform public.generate_boards(p_league);
  perform public.append_league_event(
    p_league, 'draft_completed', jsonb_build_object('groups', group_total), null);
  return true;
end;
$$;

revoke execute on function
  public.boards_immutable(),
  public.generate_boards(uuid),
  public.draft_complete_if_done(uuid)
  from public, anon, authenticated;

revoke all on table public.board_layouts, public.board_squares from anon, authenticated;
grant select on table public.board_layouts, public.board_squares to authenticated;

-- Backfill: leagues that finished before F10.
do $$
declare
  r record;
begin
  for r in
    select l.id from public.leagues l
     where l.status = 'in_progress'
       and not exists (select 1 from public.board_layouts b where b.league_id = l.id)
  loop
    begin
      perform public.generate_boards(r.id);
    exception when others then
      -- A league that never had a real draft (a test fixture): skip it.
      raise warning 'boards not generated for league %: %', r.id, sqlerrm;
    end;
  end loop;
end;
$$;

commit;
