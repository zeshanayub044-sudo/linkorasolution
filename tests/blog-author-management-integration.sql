-- Run against a disposable/test database only. All writes roll back.
begin;
do $test$
declare
  owner_id uuid;
  editor_id uuid;
  owner_post uuid;
  editor_post uuid;
  found_count integer;
  denied boolean;
begin
  select profile.id into owner_id
  from public.employee_profiles as profile
  join public.blog_editors as editor on editor.user_id = profile.id
  where profile.role = 'Co-CEO' and profile.is_active
    and editor.role = 'blog_admin' and editor.is_active;
  select id into editor_id
  from public.employee_profiles
  where role = 'Employee' and is_active and id <> owner_id
  order by id limit 1;
  if owner_id is null or editor_id is null then
    raise exception 'Integration fixture needs the primary CEO and one active employee';
  end if;

  insert into public.blog_authors (id, display_name)
  values (editor_id, 'Rollback-only blog author')
  on conflict (id) do nothing;
  insert into public.blog_editors (user_id, role, is_active)
  values (editor_id, 'blog_editor', true)
  on conflict (user_id) do update set role = 'blog_editor', is_active = true;

  perform set_config('request.jwt.claims', jsonb_build_object('sub', owner_id, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  if public.blog_current_role() <> 'blog_admin' then raise exception 'Primary CEO role missing'; end if;
  insert into public.blog_posts (title, slug, excerpt, content, status)
  values ('Owner private draft', 'test-owner-' || gen_random_uuid(), 'Owner excerpt', 'Owner content', 'draft')
  returning id into owner_post;
  execute 'reset role';

  perform set_config('request.jwt.claims', jsonb_build_object('sub', editor_id, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  if public.blog_current_role() <> 'blog_editor' then raise exception 'Invited author role missing'; end if;
  select count(*) into found_count from public.blog_posts where id = owner_post;
  if found_count <> 0 then raise exception 'Author can read another user''s draft'; end if;
  insert into public.blog_posts (title, slug, excerpt, content, status)
  values ('Author draft', 'test-editor-' || gen_random_uuid(), 'Author excerpt', 'Author content', 'draft')
  returning id into editor_post;
  update public.blog_posts set title = 'Author edited draft' where id = editor_post;
  get diagnostics found_count = row_count;
  if found_count <> 1 then raise exception 'Author cannot edit own draft'; end if;
  update public.blog_posts set title = 'Cross-author change' where id = owner_post;
  get diagnostics found_count = row_count;
  if found_count <> 0 then raise exception 'Author changed CEO draft'; end if;

  denied := false;
  begin
    update public.blog_posts set author_id = owner_id where id = editor_post;
  exception when insufficient_privilege then denied := true;
  end;
  if not denied then raise exception 'Author reassigned their post owner'; end if;
  denied := false;
  begin
    update public.blog_editors set role = 'blog_admin' where user_id = editor_id;
  exception when insufficient_privilege then denied := true;
  end;
  if not denied then raise exception 'Author changed their role'; end if;
  denied := false;
  begin
    insert into public.blog_authors (id, display_name) values (gen_random_uuid(), 'Forged author');
  exception when insufficient_privilege then denied := true;
  end;
  if not denied then raise exception 'Author created another author'; end if;

  update public.blog_posts set status = 'published' where id = editor_post;
  get diagnostics found_count = row_count;
  if found_count <> 1 then raise exception 'Author cannot publish own post'; end if;
  delete from public.blog_posts where id = editor_post;
  get diagnostics found_count = row_count;
  if found_count <> 1 then raise exception 'Author cannot manage own post'; end if;
  execute 'reset role';

  update public.blog_editors set is_active = false where user_id = editor_id;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', editor_id, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  if public.blog_current_role() is not null then raise exception 'Disabled author retained Blog access'; end if;
  execute 'reset role';

  perform set_config('request.jwt.claims', jsonb_build_object('sub', owner_id, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into found_count from public.blog_posts where id = owner_post;
  if found_count <> 1 then raise exception 'CEO cannot manage author drafts'; end if;
  delete from public.blog_posts where id = owner_post;
  execute 'reset role';
end $test$;
rollback;
