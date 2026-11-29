-- Anonymous fault reports from Revo AI chats: which device failed, how the fault
-- shows itself and what probably causes it. Collected only when the person opts in
-- (the app asks once; Settings > Privacy changes it). Meant to be aggregated and
-- shared with manufacturers to show where products break.
--
-- Anonymous by design:
--   * no user id, account, email, comuna or device identifier
--   * `session` is a random id made for one chat in the app, linked to nothing else
--   * only the date, not the time
--   * no photos and none of the person's own words: the text is Revo AI's English
--     summary, told to leave out personal details, and the app strips email
--     addresses, phone numbers and links before sending
--
-- Clients can only insert. Nobody can read the table through the data API, so
-- reports are only available to the project owner (dashboard or service role).

create table public.issue_reports (
  id bigint generated always as identity primary key,
  reported_on date not null default current_date,
  session uuid not null,
  device_type text not null check (device_type in (
    'phone', 'tablet', 'laptop', 'desktop', 'monitor', 'small_appliance', 'cable_charger', 'battery_pack', 'other'
  )),
  brand text check (char_length(brand) <= 40),
  model text check (char_length(model) <= 60),
  age_years smallint check (age_years between 0 and 40),
  condition text not null check (condition in ('works', 'partly_works', 'dead', 'unknown')),
  hazard boolean not null default false,
  symptoms text[] not null default '{}',
  visible_signs text[] not null default '{}',
  likely_causes text[] not null default '{}',
  recommended_route text check (recommended_route in ('repair', 'give_away', 'recycle')),
  lang text not null check (lang in ('es', 'en')),
  -- Short lists of short phrases, so the table can't be used to store anything else.
  check (cardinality(symptoms) <= 8 and char_length(array_to_string(symptoms, '')) <= 1600),
  check (cardinality(visible_signs) <= 8 and char_length(array_to_string(visible_signs, '')) <= 1600),
  check (cardinality(likely_causes) <= 4 and char_length(array_to_string(likely_causes, '')) <= 800)
);

create index issue_reports_device on public.issue_reports (device_type, brand, model);

alter table public.issue_reports enable row level security;

-- Anyone using the app can add a report, signed in or not. There is no select,
-- update or delete policy, so reports can't be read or changed from the app.
create policy "anyone adds anonymous reports" on public.issue_reports for insert
  to anon, authenticated
  with check (true);

-- Column grants: clients can't set id or reported_on, so the date is always the
-- server's day of the report.
grant insert (session, device_type, brand, model, age_years, condition, hazard, symptoms, visible_signs, likely_causes, recommended_route, lang)
  on public.issue_reports to anon, authenticated;
grant usage on sequence public.issue_reports_id_seq to anon, authenticated;
