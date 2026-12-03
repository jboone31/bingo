-- Migration: 0013_draft_timing
-- After F9 testing: dev bots take 15 seconds a pick by default (closer to a real
-- draft than instant), so the allowed bot delays become 0 (instant, for fast-forward),
-- 3 and 15 seconds. The draft backstop runs every 2 seconds instead of 5, so a turn
-- nobody nudges settles sooner.
begin;

update public.leagues set dev_bot_seconds = 15 where dev_bot_seconds = 10;

alter table public.leagues
  drop constraint leagues_dev_bot_seconds_values,
  add constraint leagues_dev_bot_seconds_values check (dev_bot_seconds in (0, 3, 15));

do $$
begin
  if exists (select 1 from cron.job where jobname = 'bingo_draft_settle') then
    perform cron.unschedule('bingo_draft_settle');
  end if;
  perform cron.schedule(
    'bingo_draft_settle', '2 seconds', 'select public.settle_due_drafts()');
end;
$$;

commit;
