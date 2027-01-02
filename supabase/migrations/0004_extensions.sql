-- Form 4868: who asked for it, the amounts on it, the client's yes, and the day it was filed.
create table extensions (
  household_id uuid primary key references households on delete cascade,
  asked_by uuid not null references staff,
  asked_on date not null,
  tax integer not null check (tax >= 0),       -- whole dollars, the preparer's estimate for the year
  paid integer not null check (paid >= 0),     -- withheld or paid so far
  agreed_on date,
  pays integer,                                -- what the client sends with the form
  filed_on date,
  seq bigint generated always as identity,
  check ((agreed_on is null) = (pays is null)),
  check (pays between 0 and greatest(0, tax - paid)),
  -- Nothing goes to the IRS without the client's yes.
  check (filed_on is null or agreed_on is not null)
);
create index on extensions (asked_by);

-- The old mark knew neither a day nor an amount, so both are empty here: today and zero.
insert into extensions (household_id, asked_by, asked_on, tax, paid, agreed_on, pays, filed_on)
select id, preparer_id, current_date, 0, 0, current_date, 0, current_date from households where extension_filed;
alter table households drop column extension_filed;

alter table extensions enable row level security;
create policy "read extensions" on extensions for select using (can_work_on(household_id) or belongs_to(household_id));
revoke all on extensions from anon, authenticated;
grant select on extensions to authenticated;
