-- Affiliate coach: its own area in the shared database. It changes nothing that exists.
-- It READS four Posheri tables through views that leave out phone numbers, addresses, payout details and private page keys.
-- Run on 25 Dec 2026 as migration affiliate_coach_001.

create schema if not exists affiliate_coach;
revoke all on schema affiliate_coach from public;

create table affiliate_coach.members (
  id            bigint generated always as identity primary key,
  affiliate_id  bigint not null unique,
  username      text not null,
  join_key      text not null unique,
  say_name      text,                    -- what she is called, if her Instagram name does not tell
  say_name_ur   text,                    -- the same in Urdu script, for the voice on a call
  asked_name    boolean not null default false,
  lang          text check (lang in ('roman', 'en')),
  status        text not null default 'invited' check (status in ('invited', 'joined', 'stopped')),
  wa_user_id    text unique,             -- WhatsApp's own id for her (always there)
  wa_phone      text,                    -- only while WhatsApp shows it
  created_at    timestamptz not null default now(),
  joined_at     timestamptz,             -- her opt-in
  last_in_at    timestamptz              -- opens the 24-hour window
);

create table affiliate_coach.messages (
  id          bigint generated always as identity primary key,
  member_id   bigint references affiliate_coach.members (id),
  who         text not null check (who in ('member', 'owner', 'unknown')),
  direction   text not null check (direction in ('in', 'out')),
  wa_id       text unique,               -- the same incoming message is never handled twice
  dedupe_key  text unique,               -- the same outgoing message can never go twice
  kind        text not null,             -- which approved text, or 'mirza' for his own words
  body        text not null,
  source      text,                      -- 'texts v1' or 'mirza'
  context_id  text,                      -- the message this one answers
  button      text,                      -- the button that was tapped
  media       text,                      -- WhatsApp's id of a voice note, until it is written down
  status      text not null default 'new', -- in: new, working, done · out: claimed, sent, delivered, read, failed, unclear
  error       text,
  at          timestamptz not null default now()
);
create index messages_member on affiliate_coach.messages (member_id, id);

create table affiliate_coach.questions (
  id          bigint generated always as identity primary key,
  member_id   bigint not null references affiliate_coach.members (id),
  question    text not null,
  suggestion  text,
  status      text not null default 'open' check (status in ('open', 'answered', 'closed')),
  answer      text,
  notice_wa_ids text[] not null default '{}',  -- the notices Mirza can reply to
  shown_at    timestamptz,
  reminded    int not null default 0,
  asked_at    timestamptz not null default now(),
  answered_at timestamptz
);
create unique index one_open_question on affiliate_coach.questions (member_id) where status = 'open';

create table affiliate_coach.rounds (
  week          date primary key,          -- the Monday
  post_member   bigint references affiliate_coach.members (id),
  post_username text not null,
  permalink     text not null,
  why           text not null,
  good          text[] not null,
  add_line      text not null,
  task          jsonb not null,            -- {"roman": …, "en": …}
  status        text not null default 'draft' check (status in ('draft', 'shown', 'approved', 'sent', 'skipped')),
  notice_wa_ids text[] not null default '{}',
  approved_at   timestamptz
);

-- One call a week and woman. Her link opens this row and nothing else.
create table affiliate_coach.calls (
  id          bigint generated always as identity primary key,
  member_id   bigint not null references affiliate_coach.members (id),
  week        date not null,             -- the Monday
  token       text not null unique,
  status      text not null default 'offered' check (status in ('offered', 'live', 'done', 'broken')),
  visit       int not null default 0,    -- how many times she opened it and talked
  facts       jsonb,                     -- her numbers and the post of the week, as they stood when the call began
  state       jsonb,                     -- where the call stands
  seconds     int not null default 0,    -- talked in all
  started_at  timestamptz,
  last_at     timestamptz,
  told        boolean not null default false, -- Mirza has seen it in the evening summary
  created_at  timestamptz not null default now(),
  unique (member_id, week)
);
-- What was said, in turns. The voice is not kept, only the words.
create table affiliate_coach.call_turns (
  call_id     bigint not null references affiliate_coach.calls (id),
  visit       int not null,
  place       int not null,              -- how far the talk has got; the same place asked again replaces the turn
  her         text not null,
  said        text not null,             -- our words, as he reads them
  spoken      text not null,             -- our words, as the voice gets them
  ids         text[] not null,           -- which approved lines
  state       jsonb not null,
  ends        boolean not null,
  todo        jsonb not null default '[]', -- a question for Mirza, a link to send
  done_at     timestamptz,
  at          timestamptz not null default now(),
  primary key (call_id, visit, place)
);

create table affiliate_coach.settings (key text primary key, value text not null, updated_at timestamptz not null default now());

-- What the coach may read. Each view shows only the columns named here.
create view affiliate_coach.v_affiliates as
  select id, username, name, code, status,
         coalesce(follower_pct, 10)::int as follower_pct, fixed_rate_pct, joined_at
  from posheri.ai_affiliates;
create view affiliate_coach.v_orders as
  select order_id, affiliate_id, order_name, created_at, base_minor, status, delivered_at,
         (flag is not null and flag_cleared_by is null and flag not like 'review: %') as on_hold
  from posheri.ai_affiliate_orders;
create view affiliate_coach.v_parcels as
  select p.id, a.id as affiliate_id, p.product_title, p.product_handle, p.delivered_at
  from posheri.ai_pr_packages p join posheri.ai_affiliates a on lower(a.username) = lower(p.creator);
create view affiliate_coach.v_posts as
  select c.media_id, a.id as affiliate_id, a.username, c.permalink, coalesce(c.caption, '') as caption, c.posted_at
  from posheri.ai_collab_comments c join posheri.ai_affiliates a on lower(a.username) = lower(c.owner);

-- The login the app uses. No password here: it is set by hand in Supabase, never written down in code or chat.
create role affiliate_coach_app login;
grant usage on schema affiliate_coach to affiliate_coach_app;
grant select, insert, update on affiliate_coach.members, affiliate_coach.messages, affiliate_coach.questions, affiliate_coach.rounds, affiliate_coach.settings, affiliate_coach.calls, affiliate_coach.call_turns to affiliate_coach_app;
-- Read only, by name. ("on all tables" would also have made the views writable.)
grant select on affiliate_coach.v_affiliates, affiliate_coach.v_orders, affiliate_coach.v_parcels, affiliate_coach.v_posts to affiliate_coach_app;
