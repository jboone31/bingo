-- Migration: 0012_dev_bot_delay
-- F9: watchable dev bots. With bots on and a delay above 0, a seed player's turn gets
-- that many seconds instead of the pick timer, and is due when that short deadline
-- passes, so a big screen can watch a seeded draft play out. A delay of 0 keeps F7's
-- behavior (bots pick at once). Seed leagues only. Replaces draft_record_pick and
-- settle_league from 0011 (full bodies here; 0011 is never edited).
begin;

alter table public.leagues
  add column dev_bot_seconds int not null default 0,
  add constraint leagues_dev_bot_seconds_values check (dev_bot_seconds in (0, 3, 10)),
  add constraint leagues_dev_bot_seconds_seed_only
    check (dev_bot_seconds = 0 or seed_scenario is not null);

-- The deadline for a turn that starts at p_basis for p_user: the dev bot delay for a
-- seed player when bots are on with a delay, otherwise the league's pick timer.
create function public.draft_turn_deadline(
  p_league uuid,
  p_user uuid,
  p_basis timestamptz
) returns timestamptz
  language sql stable security definer set search_path = '' as $$
  select p_basis + make_interval(secs =>
    case
      when l.dev_bots and l.dev_bot_seconds > 0 and public.is_seed_user(p_user)
        then l.dev_bot_seconds
      else l.pick_seconds
    end)
    from public.leagues l where l.id = p_league;
$$;

create or replace function public.draft_record_pick(
  p_group uuid,
  p_submission uuid,
  p_auto boolean,
  p_basis timestamptz
) returns int
  language plpgsql security definer set search_path = '' as $$
declare
  c public.draft_clocks%rowtype;
  group_size int;
  picker uuid;
  pick_round int;
  group_no int;
  done boolean;
  new_deadline timestamptz;
  next_user uuid;
  picker_name text;
  next_name text;
  square_text text;
begin
  select * into c from public.draft_clocks where group_id = p_group for update;
  if not found or c.finished_at is not null then
    raise exception 'draft_not_running';
  end if;
  group_size := c.total_picks / 25;
  pick_round := ((c.next_pick - 1) / group_size) + 1;
  select m.user_id into picker from public.draft_group_members m
   where m.group_id = p_group
     and m.position = public.draft_on_clock(c.next_pick, group_size);
  select number into group_no from public.draft_groups where id = p_group;

  insert into public.draft_picks
    (league_id, group_id, pick_number, round, user_id, submission_id, auto)
  values (c.league_id, p_group, c.next_pick, pick_round, picker, p_submission, p_auto);

  -- The square leaves the queue of everyone in this group (not other groups).
  delete from public.queue_items q
   using public.draft_group_members m
   where m.group_id = p_group
     and q.league_id = c.league_id
     and q.user_id = m.user_id
     and q.submission_id = p_submission;

  done := c.next_pick + 1 > c.total_picks;
  if done then
    update public.draft_clocks
       set next_pick = next_pick + 1, turn_started_at = p_basis,
           deadline = null, finished_at = now()
     where group_id = p_group;
  else
    -- Advance first, so the deadline is chosen for whoever is now on the clock.
    update public.draft_clocks
       set next_pick = next_pick + 1, turn_started_at = p_basis
     where group_id = p_group;
    next_user := public.draft_clock_user(p_group);
    new_deadline := public.draft_turn_deadline(c.league_id, next_user, p_basis);
    update public.draft_clocks set deadline = new_deadline where group_id = p_group;
  end if;

  select left(coalesce(nullif(btrim(display_name), ''), 'Someone'), 60)
    into picker_name from public.profiles where id = picker;
  select left(coalesce(nullif(btrim(display_name), ''), 'Someone'), 60)
    into next_name from public.profiles where id = next_user;
  select left(text, 200) into square_text from public.submissions where id = p_submission;

  perform public.append_league_event(
    c.league_id,
    'pick_made',
    jsonb_build_object(
      'group', group_no,
      'round', pick_round,
      'pickNumber', c.next_pick,
      'userId', picker,
      'name', coalesce(picker_name, 'Someone'),
      'submissionId', p_submission,
      'text', coalesce(square_text, ''),
      'auto', p_auto,
      'next', case when done then null else jsonb_build_object(
        'pickNumber', c.next_pick + 1,
        'userId', next_user,
        'name', coalesce(next_name, 'Someone'),
        'deadline', new_deadline
      ) end
    ),
    case when p_auto then null else picker end
  );
  if done then
    perform public.append_league_event(
      c.league_id, 'group_finished', jsonb_build_object('group', group_no), null);
  end if;
  perform public.draft_complete_if_done(c.league_id);
  return c.next_pick;
end;
$$;

create or replace function public.settle_league(p_league uuid) returns int
  language plpgsql security definer set search_path = '' as $$
declare
  league_status text;
  bots boolean;
  bot_seconds int;
  c public.draft_clocks%rowtype;
  made int := 0;
begin
  select status, dev_bots, dev_bot_seconds into league_status, bots, bot_seconds
    from public.leagues where id = p_league for update;
  if not found or league_status <> 'drafting' then
    return 0;
  end if;
  loop
    select * into c
      from public.draft_clocks dc
     where dc.league_id = p_league
       and dc.finished_at is null
       and (dc.deadline <= now()
            or (bots and bot_seconds = 0
                and public.is_seed_user(public.draft_clock_user(dc.group_id))))
     order by dc.deadline
     limit 1;
    exit when not found;
    perform public.draft_record_pick(
      c.group_id, public.draft_auto_choice(c.group_id), true, least(c.deadline, now()));
    made := made + 1;
  end loop;
  return made;
end;
$$;

revoke execute on function
  public.draft_turn_deadline(uuid, uuid, timestamptz),
  public.draft_record_pick(uuid, uuid, boolean, timestamptz),
  public.settle_league(uuid)
  from public, anon, authenticated;

commit;
