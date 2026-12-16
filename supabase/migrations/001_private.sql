create table public.private_crm (
 user_id uuid primary key default auth.uid() references auth.users on delete cascade,
 revision integer not null default 1,
 spaces jsonb not null check(jsonb_typeof(spaces)='array' and jsonb_array_length(spaces)>0)
);
alter table public.private_crm enable row level security;
revoke all on public.private_crm from anon, authenticated;
grant select,insert,update on public.private_crm to authenticated;
create policy personal on public.private_crm for all to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
