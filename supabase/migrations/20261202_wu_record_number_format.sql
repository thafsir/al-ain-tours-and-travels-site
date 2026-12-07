-- WU record numbers become plain zero-padded numbers: 001, 002, ... 999, 1000
do $$
begin
  if not exists (select 1 from public.wu_customers) then
    alter sequence public.wu_record_seq restart with 1;
  else
    update public.wu_customers
       set record_number = lpad(n.num::text, 3, '0')
      from (select id as rid, row_number() over (order by created_at) as num from public.wu_customers) n
     where wu_customers.id = n.rid;
    perform setval('public.wu_record_seq', (select count(*) from public.wu_customers));
  end if;
end $$;

alter table public.wu_customers
  alter column record_number set default lpad(nextval('public.wu_record_seq')::text, 3, '0');
