-- Tables and access rules. A client reads only their own household, a preparer only assigned ones, a partner all.
-- There is no column for a Social Security number, and texts that contain one are refused.

create type form_kind as enum ('W-2', '1099-NEC', '1099-INT', '1099-DIV', '1098', '1095-A', 'K-1', 'receipt', 'other');

create function has_full_ssn(value text) returns boolean language sql immutable as
$$ select coalesce(value ~ '\m\d{3}[- ]\d{2}[- ]\d{4}\M', false) $$;

create table staff (
  id uuid primary key references auth.users (id),
  name text not null,
  role text not null check (role in ('partner', 'preparer'))
);

create table households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  members text not null,
  state char(2) not null,
  preparer_id uuid not null references staff (id),
  extension_filed boolean not null default false,
  last_year jsonb,
  started_on date,
  finished_on date,
  check (finished_on is null or (started_on is not null and finished_on >= started_on))
);
create index on households (preparer_id);

create table household_members (
  user_id uuid primary key references auth.users (id),
  household_id uuid not null references households (id) on delete cascade
);
create index on household_members (household_id);

create table checklist_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households (id) on delete cascade,
  tax_year int not null check (tax_year between 2000 and 2100),
  kind form_kind not null check (kind <> 'other'),
  payer text,
  title text,
  reason text not null,
  not_this_year boolean not null default false,
  -- Lets a document point at a line of its own household only.
  unique (id, household_id)
);
create index on checklist_items (household_id);

create table documents (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households (id) on delete cascade,
  item_id uuid,
  storage_path text not null unique,
  file_name text not null check (not has_full_ssn(file_name)),
  uploaded_at timestamptz not null default now(),
  status text not null default 'review' check (status in ('accepted', 'review', 'returned')),
  kind form_kind not null default 'other',
  payer text check (not has_full_ssn(payer)),
  tax_year int,
  confidence text check (confidence in ('high', 'medium', 'low')),
  review_reason text,
  return_reason text,
  redacted_text text check (not has_full_ssn(redacted_text)),
  checked_by uuid references staff (id),
  foreign key (item_id, household_id) references checklist_items (id, household_id),
  check ((status = 'review') = (review_reason is not null and checked_by is null))
);
create index on documents (household_id);
create index on documents (status) where status = 'review';
-- One line is ticked off by one paper, so a duplicate can never count twice.
create unique index one_accepted_paper_per_line on documents (item_id) where status = 'accepted';

create table questions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households (id) on delete cascade,
  text text not null,
  answer text check (answer in ('yes', 'no'))
);
create index on questions (household_id);

create table reminders (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households (id) on delete cascade,
  sent_on date not null default current_date,
  sent_by uuid not null references staff (id),
  text text not null
);
create index on reminders (household_id);

-- Runs as the owner, because the policies below may not read these tables through themselves.
create function can_work_on(target uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from staff
    where staff.id = auth.uid()
      and (staff.role = 'partner' or exists (select 1 from households h where h.id = target and h.preparer_id = staff.id))
  )
$$;

create function belongs_to(target uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from household_members m where m.user_id = auth.uid() and m.household_id = target)
$$;

create function is_partner() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff where id = auth.uid() and role = 'partner')
$$;

alter table staff enable row level security;
alter table households enable row level security;
alter table household_members enable row level security;
alter table checklist_items enable row level security;
alter table documents enable row level security;
alter table questions enable row level security;
alter table reminders enable row level security;

create policy "staff see staff" on staff for select using (is_partner() or id = auth.uid());

create policy "staff see their households" on households for select using (can_work_on(id));
create policy "partners change households" on households for update using (is_partner()) with check (is_partner());

create policy "people see their own membership" on household_members for select using (user_id = auth.uid() or can_work_on(household_id));

create policy "read checklist" on checklist_items for select using (can_work_on(household_id) or belongs_to(household_id));
create policy "staff change checklist" on checklist_items for all using (can_work_on(household_id)) with check (can_work_on(household_id));

create policy "staff work with documents" on documents for all using (can_work_on(household_id)) with check (can_work_on(household_id));

create policy "read questions" on questions for select using (can_work_on(household_id) or belongs_to(household_id));
create policy "staff ask questions" on questions for insert with check (can_work_on(household_id));

create policy "read reminders" on reminders for select using (can_work_on(household_id) or belongs_to(household_id));
create policy "staff send reminders" on reminders for insert with check (can_work_on(household_id) and sent_by = auth.uid());

-- Clients do not read these two tables directly: they hold last year's facts, the AI's notes and the reasons for a check.
-- The views give them the safe columns. Client writes go through the server, which applies the rules in src/lib.
create view my_household as
  select id, name, members from households where belongs_to(id);
create view my_documents as
  select id, household_id, item_id, file_name, uploaded_at, status, return_reason from documents where belongs_to(household_id);

-- Supabase grants everything by default, so access starts from nothing here.
revoke all on all tables in schema public from anon, authenticated;
grant select on all tables in schema public to authenticated;
grant insert, update, delete on checklist_items, documents to authenticated;
grant update on households to authenticated;
grant insert on questions, reminders to authenticated;
