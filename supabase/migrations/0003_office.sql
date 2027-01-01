-- What an office needs to work on these tables every day: uploads, signatures, invoices, and sign-in.

-- Everybody who can sign in. A person is either staff or belongs to one household.
create table people (id uuid primary key);
insert into people select id from staff union select user_id from household_members;
alter table staff drop constraint staff_id_fkey, add foreign key (id) references people on delete cascade;
alter table household_members drop constraint household_members_user_id_fkey, add foreign key (user_id) references people on delete cascade;
alter table household_members add column name text not null default '';
alter table people enable row level security;

alter table households
  add column past_season jsonb,                -- how last season went, for the comparison
  add column sent_back_note text,
  add column sent_back_by uuid references staff,
  add column sent_back_on date,
  add constraint sent_back_in_full check (num_nonnulls(sent_back_note, sent_back_by, sent_back_on) in (0, 3));
create index on households (sent_back_by);

-- In spring an office asks for the papers of the year before.
alter table checklist_items alter column tax_year set default extract(year from current_date)::int - 1;

-- The upload itself lies apart, because it is big and rarely opened.
create table document_files (
  document_id uuid primary key references documents on delete cascade,
  type text not null check (type in ('application/pdf', 'image/jpeg', 'image/png', 'image/heic', 'text/plain')),
  bytes bytea not null check (octet_length(bytes) between 1 and 10485760)
);

drop view my_documents;
alter table documents drop column storage_path, add column has_file boolean not null default false;
alter table documents alter column uploaded_at drop default;
alter table documents alter column uploaded_at type date using (uploaded_at at time zone 'America/Chicago')::date;
alter table documents rename column uploaded_at to uploaded_on;
create view my_documents as
  select id, household_id, item_id, file_name, uploaded_on, status, return_reason from documents where belongs_to(household_id);

alter table questions add column if_yes jsonb; -- the checklist line that a yes adds

create table filings (
  household_id uuid primary key references households on delete cascade,
  checked_by uuid references staff,
  checked_on date,
  filed_on date,
  answered_on date,
  accepted boolean,
  rejected_because text,
  check ((checked_by is null) = (checked_on is null)),
  -- Nothing goes to the IRS before a partner has checked it, and nothing is answered before it was sent.
  check (filed_on is null or checked_on is not null),
  check (answered_on is null or filed_on is not null),
  check ((answered_on is null) = (accepted is null)),
  check ((accepted is false) = (rejected_because is not null))
);
create index on filings (checked_by);

create table signatures (
  household_id uuid not null references filings on delete cascade,
  name text not null,
  signed_on date not null,
  primary key (household_id, name)
);

create table invoices (
  household_id uuid primary key references filings on delete cascade,
  number integer not null unique,
  lines jsonb not null check (jsonb_typeof(lines) = 'array'),
  sent_on date not null,
  paid_on date
);

alter table document_files enable row level security;
alter table filings enable row level security;
alter table signatures enable row level security;
alter table invoices enable row level security;
create policy "staff open files" on document_files for select using (exists (select 1 from documents d where d.id = document_id and can_work_on(d.household_id)));
create policy "read filings" on filings for select using (can_work_on(household_id));
create policy "read signatures" on signatures for select using (can_work_on(household_id) or belongs_to(household_id));
create policy "read invoices" on invoices for select using (is_partner() or belongs_to(household_id));
revoke all on people, document_files, filings, signatures, invoices from anon, authenticated;
grant select on document_files, filings, signatures, invoices, my_documents to authenticated;

-- The order in which rows were added. The app reads them back in it.
alter table staff add column seq bigint generated always as identity;
alter table households add column seq bigint generated always as identity;
alter table checklist_items add column seq bigint generated always as identity;
alter table documents add column seq bigint generated always as identity;
alter table questions add column seq bigint generated always as identity;
alter table reminders add column seq bigint generated always as identity;
alter table filings add column seq bigint generated always as identity;
alter table signatures add column seq bigint generated always as identity;
alter table invoices add column seq bigint generated always as identity;

-- ---------- Sign-in ----------

create table accounts (
  person_id uuid primary key references people on delete cascade,
  email text not null unique check (email = lower(email) and email like '%_@_%'),
  password_hash text not null,               -- scrypt, with a salt of its own
  failed_tries integer not null default 0 check (failed_tries >= 0),
  locked_until timestamptz
);

create table sessions (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'), -- the token itself is only in the browser
  person_id uuid not null references accounts on delete cascade,
  expires_at timestamptz not null
);
create index on sessions (person_id);

-- Only the server reads these: there are no policies and no grants.
alter table accounts enable row level security;
alter table sessions enable row level security;
revoke all on accounts, sessions from anon, authenticated;
