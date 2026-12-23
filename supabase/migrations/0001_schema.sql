-- Medha Mitra: tables.
-- Run in order: 0001_schema, 0002_functions, 0003_rls. Written for Supabase (PostgreSQL 15+).
-- Sign-in is Supabase Auth; every auth.users row gets a profiles row (see 0002).

create extension if not exists pgcrypto;

create type user_role       as enum ('student', 'admin');
create type account_status  as enum ('active', 'suspended');
create type test_status     as enum ('draft', 'published', 'archived');
create type test_kind       as enum ('standard', 'premium');
create type question_level  as enum ('general', 'easy', 'medium', 'hard');
create type question_type   as enum ('single', 'multiple', 'truefalse', 'passage', 'image', 'assertion', 'match');
create type content_lang    as enum ('en', 'te');
create type attempt_status  as enum ('in_progress', 'submitted', 'auto_submitted');
create type payment_status  as enum ('pending', 'success', 'failed');
create type report_reason   as enum ('wrong-answer', 'typo', 'translation', 'unclear', 'other');
create type report_status   as enum ('open', 'resolved');

-- ---------------------------------------------------------------- people
create table profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  full_name      text not null,
  role           user_role not null default 'student',
  status         account_status not null default 'active',
  city           text,
  phone          text,
  target_exam    text,
  -- Every test is open until this moment (30 days after sign-up by default).
  trial_ends_at  timestamptz not null,
  -- The ten static lifetime logins. They sign in with login_id; Auth stores <login_id>@privileged.mitramedha.in.
  is_privileged  boolean not null default false,
  login_id       text unique,
  ui_lang        content_lang not null default 'en',
  created_at     timestamptz not null default now(),
  last_active_at timestamptz not null default now(),
  check (not is_privileged or login_id is not null)
);

-- One row of platform settings.
create table settings (
  id                 boolean primary key default true check (id),
  trial_days         int  not null default 30  check (trial_days between 0 and 365),
  paid_test_price    int  not null default 10  check (paid_test_price > 0),      -- rupees
  premium_mock_price int  not null default 100 check (premium_mock_price > 0),   -- rupees
  questions_per_test int  not null default 20,
  test_minutes       int  not null default 10 check (test_minutes > 0),   -- every test, everyone
  show_explanations  boolean not null default false,
  registrations_open boolean not null default true,
  instagram_url text, whatsapp_url text, facebook_url text, support_email text,
  updated_at timestamptz not null default now()
);
insert into settings default values;

-- ---------------------------------------------------------------- content
create table categories (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique,
  name        text not null,
  description text not null default '',
  icon        text not null default 'book',
  sort_order  int  not null default 0,
  is_active   boolean not null default true
);

create table subcategories (
  id          uuid primary key default gen_random_uuid(),
  category_id uuid not null references categories (id) on delete cascade,
  name        text not null,
  sort_order  int  not null default 0,
  unique (category_id, name)
);

-- A question in English. A null subcategory means "General".
-- draft_* is what admins are editing; pub_* is what students see after Publish.
create table questions (
  id                   uuid primary key default gen_random_uuid(),
  category_id          uuid not null references categories (id),
  type                 question_type not null default 'single',
  text                 text not null,
  -- Type-specific extras: {"passage": "...", "assertion": "...", "reason": "...", "pairs": [...], "image_url": "..."}
  extras               jsonb not null default '{}',
  draft_subcategory_id uuid references subcategories (id) on delete set null,
  draft_level          question_level not null default 'general',
  pub_subcategory_id   uuid references subcategories (id) on delete set null,
  pub_level            question_level not null default 'general',
  created_by           uuid references profiles (id),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index questions_category_idx on questions (category_id);
create index questions_unpublished_idx on questions (id)
  where draft_level <> pub_level or draft_subcategory_id is distinct from pub_subcategory_id;

create table question_options (
  id          uuid primary key default gen_random_uuid(),
  question_id uuid not null references questions (id) on delete cascade,
  position    smallint not null check (position between 0 and 5),
  text        text not null,
  unique (question_id, position)
);

-- The answer key and explanation live apart from the question so students can never select them.
create table question_keys (
  question_id        uuid primary key references questions (id) on delete cascade,
  correct_option_ids uuid[] not null check (cardinality(correct_option_ids) >= 1),
  explanation        text not null default ''
);

-- Telugu (or any later language) for a question and its options.
create table question_translations (
  question_id uuid not null references questions (id) on delete cascade,
  lang        content_lang not null,
  text        text not null,
  extras      jsonb not null default '{}',
  primary key (question_id, lang)
);
create table option_translations (
  option_id uuid not null references question_options (id) on delete cascade,
  lang      content_lang not null,
  text      text not null,
  primary key (option_id, lang)
);

create table tests (
  id                 uuid primary key default gen_random_uuid(),
  category_id        uuid not null references categories (id),
  kind               test_kind not null default 'standard',
  title              text not null check (char_length(title) >= 3),
  description        text not null default '',
  marks_per_question numeric(4,2) not null default 1 check (marks_per_question > 0),
  price_inr          int not null default 0 check (price_inr >= 0),   -- 0 = free
  status             test_status not null default 'draft',
  featured           boolean not null default false,
  instructions       text[] not null default '{}',
  created_by         uuid references profiles (id),
  created_at         timestamptz not null default now(),
  published_at       timestamptz
);
create index tests_browse_idx on tests (status, category_id);

create table test_questions (
  test_id     uuid not null references tests (id) on delete cascade,
  question_id uuid not null references questions (id) on delete restrict,
  position    int  not null,
  primary key (test_id, question_id),
  unique (test_id, position)
);
create index test_questions_question_idx on test_questions (question_id);

-- ---------------------------------------------------------------- attempts
-- The server owns the clock: deadline_at is set when the attempt starts and never moves.
create table attempts (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references profiles (id) on delete cascade,
  test_id         uuid not null references tests (id),
  status          attempt_status not null default 'in_progress',
  language        content_lang not null default 'en',
  started_at      timestamptz not null default now(),
  deadline_at     timestamptz not null,
  submitted_at    timestamptz,
  last_position   int not null default 0,          -- question the student was on, for resume
  score           numeric(7,2),
  max_score       numeric(7,2),
  correct_count   int,
  incorrect_count int,
  time_taken_sec  int
);
-- One unfinished attempt per student per test: this is what "resume" loads.
create unique index attempts_one_open_idx on attempts (user_id, test_id) where status = 'in_progress';
create index attempts_user_idx on attempts (user_id, submitted_at desc);
create index attempts_board_idx on attempts (test_id, score desc, time_taken_sec) where status <> 'in_progress';

create table attempt_answers (
  attempt_id          uuid not null references attempts (id) on delete cascade,
  question_id         uuid not null references questions (id),
  selected_option_ids uuid[] not null default '{}',
  marked_for_review   boolean not null default false,
  is_correct          boolean,                      -- filled in when the attempt is scored
  updated_at          timestamptz not null default now(),
  primary key (attempt_id, question_id)
);

-- ---------------------------------------------------------------- money
create table payments (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references profiles (id),
  test_id             uuid not null references tests (id),
  amount_inr          int  not null check (amount_inr > 0),
  status              payment_status not null default 'pending',
  method              text,
  provider            text not null default 'razorpay',
  provider_order_id   text unique,
  provider_payment_id text unique,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index payments_user_idx on payments (user_id, created_at desc);

-- Owning a test = unlimited attempts. Written only by the payment webhook (service role).
create table purchases (
  user_id    uuid not null references profiles (id) on delete cascade,
  test_id    uuid not null references tests (id),
  payment_id uuid references payments (id),
  created_at timestamptz not null default now(),
  primary key (user_id, test_id)
);

-- ---------------------------------------------------------------- study tools
create table bookmarks (
  user_id     uuid not null references profiles (id) on delete cascade,
  question_id uuid not null references questions (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, question_id)
);

create table question_reports (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references profiles (id) on delete cascade,
  question_id uuid not null references questions (id) on delete cascade,
  test_id     uuid references tests (id) on delete set null,
  reason      report_reason not null,
  note        text not null default '' check (char_length(note) <= 1000),
  status      report_status not null default 'open',
  resolved_by uuid references profiles (id),
  created_at  timestamptz not null default now(),
  resolved_at timestamptz
);
create index question_reports_open_idx on question_reports (status, created_at desc);

-- ---------------------------------------------------------------- admin history
create table publish_log (
  id             bigint generated always as identity primary key,
  published_by   uuid not null references profiles (id),
  question_count int  not null,
  created_at     timestamptz not null default now()
);

create table audit_log (
  id         bigint generated always as identity primary key,
  actor_id   uuid references profiles (id),
  action     text not null,          -- e.g. 'test.publish', 'user.suspend', 'settings.update'
  entity     text not null,
  entity_id  text,
  detail     jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index audit_log_recent_idx on audit_log (created_at desc);
