-- sawda CRM V7. À exécuter en entier après 002_teams.sql.
begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('voltane-v7','voltane-v7',false,10485760,array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=10485760,allowed_mime_types=excluded.allowed_mime_types;

create or replace function voltane.document_access(path text)
returns boolean language sql stable security definer set search_path=''
as $access$
select auth.uid() is not null and (
(split_part(path,'/',1)='private' and split_part(path,'/',2)=auth.uid()::text)
or (split_part(path,'/',1)='team' and exists(
select 1 from voltane.members m where m.team::text=split_part(path,'/',2)
and m.person=auth.uid() and m.role in ('admin','manager')))
);
$access$;
revoke all on function voltane.document_access(text) from public,anon;
grant execute on function voltane.document_access(text) to authenticated;
drop policy if exists voltane_v7_read on storage.objects;
drop policy if exists voltane_v7_add on storage.objects;
create policy voltane_v7_read on storage.objects for select to authenticated
using (bucket_id='voltane-v7' and voltane.document_access(name));
create policy voltane_v7_add on storage.objects for insert to authenticated
with check (bucket_id='voltane-v7' and voltane.document_access(name));
commit;
