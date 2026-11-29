-- FR-29 fix: apply_group_suggestions keeps each group's rewards in the order they were sent.
--
-- The item loop used `select distinct value from jsonb_array_elements_text(...)`. DISTINCT drops
-- repeats but doesn't keep order: Postgres may hash or sort the values, so a group could come back
-- reordered (an RLS test passed by luck until new retailer IDs changed the result, PR #138).
-- Repeats are now dropped by keeping each ID's first position (`with ordinality`), and the loop
-- runs in that order. The group loop is ordered the same way, so the returned IDs match the groups
-- as sent. Nothing else changes; `create or replace` keeps the existing grants (authenticated only).

create or replace function public.apply_group_suggestions(p_groups jsonb)
returns uuid[]
language plpgsql volatile security invoker set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_group jsonb;
  v_id uuid;
  v_ids uuid[] := '{}';
  v_retailer text;
begin
  if not public.is_premium() then
    raise exception using errcode = 'P0001', message = 'not_premium';
  end if;
  -- FR-29: at most 4 suggested groups.
  if jsonb_typeof(p_groups) is distinct from 'array'
     or jsonb_array_length(p_groups) not between 1 and 4 then
    raise exception using errcode = '22023', message = 'invalid_input';
  end if;
  for v_group in
    select g.value from jsonb_array_elements(p_groups) with ordinality as g(value, ord) order by g.ord
  loop
    if jsonb_typeof(v_group -> 'retailerIds') is distinct from 'array' then
      raise exception using errcode = '22023', message = 'invalid_input';
    end if;
    insert into public.reward_groups (user_id, name, pickup_date, pickup_time)
    values (v_uid, v_group ->> 'name', (v_group ->> 'pickupDate')::date,
            (v_group ->> 'pickupTime')::time)
    returning id into v_id;
    -- Each retailer once, in the order of its first appearance.
    for v_retailer in
      select r.value
      from jsonb_array_elements_text(v_group -> 'retailerIds') with ordinality as r(value, ord)
      group by r.value
      order by min(r.ord)
    loop
      insert into public.reward_group_items (group_id, user_id, retailer_id, position)
      values (v_id, v_uid, v_retailer, 1);  -- the trigger replaces the position
    end loop;
    v_ids := v_ids || v_id;
  end loop;
  return v_ids;
end $$;
