-- Resolve the existing primary CEO Auth account by the supplied email. Keep
-- its Auth UUID and Blog data intact. Invited authors receive blog_editor.
do $owner_setup$
declare
  owner_id uuid;
  owner_count integer;
begin
  select count(*) into owner_count
  from auth.users
  where lower(email) = lower('Muneebansari1993@gmail.com');

  if owner_count <> 1 then
    raise exception 'Expected exactly one existing Auth user for the primary CEO email; found %', owner_count;
  end if;

  select id into owner_id
  from auth.users
  where lower(email) = lower('Muneebansari1993@gmail.com');

  if not exists (
    select 1 from public.employee_profiles as profile
    where profile.id = owner_id
      and profile.role = 'Co-CEO'
      and profile.is_active = true
  ) then
    raise exception 'The primary CEO Auth account must have an active Co-CEO employee profile';
  end if;

  insert into public.blog_authors (id, display_name)
  select profile.id, left(profile.full_name, 100)
  from public.employee_profiles as profile
  where profile.id = owner_id
  on conflict (id) do nothing;

  update public.blog_editors
  set role = 'blog_editor'
  where role = 'blog_admin' and user_id <> owner_id;

  insert into public.blog_editors (user_id, role, is_active)
  values (owner_id, 'blog_admin', true)
  on conflict (user_id) do update
  set role = 'blog_admin', is_active = true;
end
$owner_setup$;

-- Keep other active Co-CEOs' authored-post workflow as regular editors.
insert into public.blog_editors (user_id, role, is_active)
select profile.id, 'blog_editor', true
from public.employee_profiles as profile
join public.blog_authors as author on author.id = profile.id
where profile.role = 'Co-CEO' and profile.is_active = true
  and not exists (
    select 1 from public.blog_editors as existing
    where existing.user_id = profile.id and existing.role = 'blog_admin'
  )
on conflict (user_id) do nothing;

create unique index blog_editors_single_active_admin
  on public.blog_editors (role)
  where role = 'blog_admin' and is_active = true;

do $migration$
declare
  owner_count integer;
begin
  select count(*) into owner_count
  from public.blog_editors as editor
  join public.employee_profiles as profile on profile.id = editor.user_id
  where editor.role = 'blog_admin'
    and editor.is_active = true
    and profile.role = 'Co-CEO'
    and profile.is_active = true;

  if owner_count <> 1 then
    raise exception 'Blog author management requires exactly one active blog_admin with an active Co-CEO profile; found %', owner_count;
  end if;
end
$migration$;

create or replace function blog_private.current_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select editor.role
  from public.blog_editors as editor
  where editor.user_id = (select auth.uid())
    and editor.is_active = true
    and (
      (editor.role = 'blog_editor' and exists (
        select 1 from public.blog_authors as author
        where author.id = editor.user_id
      ))
      or (editor.role = 'blog_admin' and exists (
        select 1 from public.employee_profiles as profile
        where profile.id = editor.user_id
          and profile.role = 'Co-CEO'
          and profile.is_active = true
      ))
    )
  limit 1;
$$;
revoke all on function blog_private.current_role() from public, anon, authenticated;
grant execute on function blog_private.current_role() to authenticated;

-- Remove the legacy permissive policy: it let every active Blog author read all drafts.
drop policy if exists blog_posts_authenticated_read on public.blog_posts;

drop policy if exists blog_posts_authenticated_public_read on public.blog_posts;
create policy blog_posts_authenticated_public_read on public.blog_posts
for select to authenticated using (status = 'published');

drop policy if exists blog_posts_editor_read on public.blog_posts;
create policy blog_posts_editor_read on public.blog_posts
for select to authenticated using (
  (select blog_private.current_role()) = 'blog_admin'
  or (
    (select blog_private.current_role()) = 'blog_editor'
    and author_id = (select auth.uid())
  )
);

drop policy if exists blog_posts_editor_insert on public.blog_posts;
create policy blog_posts_editor_insert on public.blog_posts
for insert to authenticated with check (
  (select blog_private.current_role()) in ('blog_admin', 'blog_editor')
  and author_id = (select auth.uid())
);

drop policy if exists blog_posts_editor_update on public.blog_posts;
create policy blog_posts_editor_update on public.blog_posts
for update to authenticated using (
  (select blog_private.current_role()) = 'blog_admin'
  or (
    (select blog_private.current_role()) = 'blog_editor'
    and author_id = (select auth.uid())
  )
) with check (
  (select blog_private.current_role()) = 'blog_admin'
  or (
    (select blog_private.current_role()) = 'blog_editor'
    and author_id = (select auth.uid())
  )
);

drop policy if exists blog_posts_editor_delete on public.blog_posts;
create policy blog_posts_editor_delete on public.blog_posts
for delete to authenticated using (
  (select blog_private.current_role()) = 'blog_admin'
  or (
    (select blog_private.current_role()) = 'blog_editor'
    and author_id = (select auth.uid())
  )
);

-- The editor account directory and role assignments stay server-only.
revoke all on public.blog_editors from anon, authenticated;
