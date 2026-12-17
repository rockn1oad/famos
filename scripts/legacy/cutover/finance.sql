-- Import the family's money from legacy.* into public.*.
-- Run: npm run legacy -- import finance
--
-- Needs: legacy.* loaded (load --area finance) and every old family member in
-- legacy.member_map. One statement, so it's all or nothing.
--
-- Re-running replaces everything, so it REFUSES once something has been added
-- or changed in FamOS.
do $import$
declare
  fam uuid;
  families int;
  unmapped int;
  today date := (now() at time zone 'America/Moncton')::date;
begin
  select count(*) into unmapped
  from legacy.kids k
  left join legacy.member_map m on m.legacy_kid_id = k.id
  where m.legacy_kid_id is null;
  if unmapped > 0 then
    raise exception '% old family member(s) are not in legacy.member_map', unmapped;
  end if;

  select count(distinct p.family_id), (array_agg(p.family_id))[1] into families, fam
  from legacy.member_map m
  join public.profiles p on p.id = m.profile_id;
  if families <> 1 then
    raise exception 'member_map must point at exactly one family, found %', families;
  end if;

  if exists (select 1 from public.finance_bills where family_id = fam and (legacy_id is null or updated_at <> created_at))
     or exists (select 1 from public.finance_incomes where family_id = fam and (legacy_id is null or updated_at <> created_at))
     or exists (select 1 from public.finance_funds where family_id = fam and (legacy_id is null or updated_at <> created_at))
     or exists (select 1 from public.finance_fund_items where family_id = fam and (legacy_id is null or updated_at <> created_at))
     or exists (select 1 from public.finance_decisions where family_id = fam and (legacy_id is null or updated_at <> created_at))
     or exists (select 1 from public.finance_log where family_id = fam and (legacy_id is null or updated_at <> created_at))
     or exists (select 1 from public.budget_categories where family_id = fam and updated_at <> created_at)
     or exists (select 1 from public.budget_settings where family_id = fam and updated_at <> created_at)
     or exists (select 1 from public.finance_sync_state where family_id = fam and key = 'famos_import') then
    raise exception 'money has been changed in FamOS; re-importing would undo that';
  end if;

  delete from public.budget_settings where family_id = fam;
  delete from public.budget_categories where family_id = fam;
  delete from public.finance_amount_history where family_id = fam;
  delete from public.finance_bills where family_id = fam;
  delete from public.finance_incomes where family_id = fam;
  delete from public.finance_funds where family_id = fam; -- items, payments, inflows
  delete from public.finance_decisions where family_id = fam;
  delete from public.finance_log where family_id = fam;
  delete from public.finance_card_moves where family_id = fam;
  delete from public.finance_ws_moves where family_id = fam;
  delete from public.finance_pending where family_id = fam;
  delete from public.finance_sync_state where family_id = fam;

  insert into public.budget_settings (family_id, amount, cycle, goal, anchor_date)
  select fam, o.amount::numeric, o.cycle, o.goal::numeric, o.anchor_date::date
  from legacy.household_budget o;

  insert into public.budget_categories (family_id, key, label, icon, color, target_pct, sort_order)
  select fam, o.key, o.label, o.icon, o.color, o.target_pct::numeric, o.sort_order
  from legacy.budget_categories o;

  insert into public.finance_incomes (family_id, legacy_id, name, initial, biweekly, color, sort_order)
  select fam, o.id, o.name, o.initial, o.biweekly::numeric, o.color, o.sort_order
  from legacy.finance_income o;

  insert into public.finance_funds (
    family_id, legacy_id, key, name, sub, icon, color, tint, monthly, saved, goal, note,
    account_only, ws_account_id, ws_account_number, payday_confirmed, sort_order)
  select fam, o.id, o.key, o.name, o.sub, o.icon, o.color, o.tint, o.monthly::numeric,
    o.saved::numeric, o.goal::numeric, o.note, o.is_account_only <> 0, o.ws_account_id,
    o.ws_account_number, o.payday_confirmed::numeric, o.sort_order
  from legacy.finance_funds o;

  -- The old app only had a paid tick, so a ticked bill counts for this month.
  insert into public.finance_bills (
    family_id, legacy_id, icon, name, note, type, monthly, due_day, paid_on, fund_id,
    match_text, check_snooze_until, check_note, sort_order)
  select fam, o.id, o.icon, o.name, o.note, o.type, o.monthly::numeric, o.due_day,
    case when o.paid <> 0 then today end, f.id, o.match_text, o.check_snooze_until::date,
    o.check_note, o.sort_order
  from legacy.finance_bills o
  left join public.finance_funds f on f.family_id = fam and f.key = o.account_key;

  -- History of bills the old app has since deleted is left behind.
  insert into public.finance_amount_history (
    family_id, legacy_id, bill_id, income_id, amount, effective_date, note, created_at)
  select fam, o.id, b.id, i.id, o.amount::numeric, o.effective_date::date, o.note,
    legacy.utc(o.created_at)
  from legacy.finance_amount_history o
  left join public.finance_bills b on o.kind = 'bill' and b.family_id = fam and b.legacy_id = o.ref_id
  left join public.finance_incomes i on o.kind = 'income' and i.family_id = fam and i.legacy_id = o.ref_id
  where b.id is not null or i.id is not null;

  insert into public.finance_fund_items (
    family_id, legacy_id, fund_id, name, when_label, amount, due_date, paid_on, sort_order)
  select fam, o.id, f.id, o.name, o.when_label, o.amount::numeric,
    -- due_date is the NEXT time it's due: one paid for this season moves on.
    case when o.paid_on::date >= (o.due_date::date - interval '6 months')::date
      then (o.due_date::date + interval '1 year')::date
      else o.due_date::date end,
    o.paid_on::date, o.sort_order
  from legacy.finance_fund_items o
  join public.finance_funds f on f.family_id = fam and f.legacy_id = o.fund_id;

  insert into public.finance_fund_item_payments (
    family_id, legacy_id, item_id, fund_id, name, amount, paid_on, season_due, created_at)
  select fam, o.id, i.id, f.id, o.name, o.amount::numeric, o.paid_on::date, o.season_due::date,
    legacy.utc(o.created_at)
  from legacy.finance_fund_item_payments o
  join public.finance_funds f on f.family_id = fam and f.legacy_id = o.fund_id
  left join public.finance_fund_items i on i.family_id = fam and i.legacy_id = o.item_id;

  insert into public.finance_fund_inflows (
    family_id, legacy_id, fund_id, source_name, amount, frequency, anchor_date, sort_order)
  select fam, o.id, f.id, o.source_name, o.amount::numeric, o.frequency, o.anchor_date::date,
    o.sort_order
  from legacy.finance_fund_inflows o
  join public.finance_funds f on f.family_id = fam and f.legacy_id = o.fund_id;

  insert into public.finance_decisions (
    family_id, legacy_id, name, estimated_cost, funding_source, note, sort_order, created_at, updated_at)
  select fam, o.id, o.name, o.estimated_cost::numeric, o.funding_source::text, o.note, o.sort_order,
    legacy.utc(o.created_at), legacy.utc(o.created_at)
  from legacy.finance_decisions o;

  insert into public.finance_log (
    family_id, legacy_id, log_date, icon, name, category, note, amount, settled, created_at, updated_at)
  select fam, o.id, o.log_date::date, o.icon, o.name, o.category, o.note, o.amount::numeric,
    o.settled <> 0, legacy.utc(o.created_at), legacy.utc(o.created_at)
  from legacy.finance_log o;

  insert into public.finance_card_moves (family_id, move_key, move_date, amount, description, applied_at)
  select fam, o.move_key, o.move_date::date, o.amount::numeric, o.description, legacy.utc(o.applied_at)
  from legacy.finance_card_moves o;

  insert into public.finance_ws_moves (
    family_id, move_key, fund_key, account_id, move_date, amount, description, applied_at)
  select fam, o.move_key, o.fund_key, o.account_id, o.move_date::date, o.amount::numeric,
    o.description, legacy.utc(o.applied_at)
  from legacy.finance_ws_moves o;

  insert into public.finance_pending (
    family_id, legacy_id, log_date, description, amount, category, source, status, created_at)
  select fam, o.id, o.log_date::date, o.description, o.amount::numeric, o.category, o.source,
    o.status, legacy.utc(o.created_at)
  from legacy.finance_pending o;

  insert into public.finance_sync_state (family_id, key, value)
  select fam, o.key, o.value from legacy.finance_sync_state o;
end
$import$;
