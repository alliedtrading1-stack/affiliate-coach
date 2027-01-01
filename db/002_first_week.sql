-- Her first week: one small task a day from the day she joins, and what the coach does when she is silent.
-- Run as migration affiliate_coach_002. It only adds columns to the coach's own table; nothing that exists is changed.
alter table affiliate_coach.members
  add column week_day     int not null default 0,        -- the last task she was sent (0 = none yet, 1 to 7)
  add column task_sent_at timestamptz,                   -- when that task went out (or was last tried)
  add column task_done    int not null default 0,        -- the highest task she marked as done
  add column nudged       int not null default 0,        -- the task she got the evening line for
  add column silent_at    timestamptz,                   -- when she was asked what is in the way
  add column mode         text not null default 'week' check (mode in ('week', 'monday'));  -- monday: the first week is over, or she stayed silent
