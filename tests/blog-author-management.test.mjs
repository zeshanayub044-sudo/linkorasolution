import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const admin = readFileSync(new URL('../blog-admin.html', import.meta.url), 'utf8');
const client = readFileSync(new URL('../blog-admin.js', import.meta.url), 'utf8');
const edge = readFileSync(new URL('../supabase/functions/blog-author-management/index.ts', import.meta.url), 'utf8');

test('Blog Admin exposes a managed author invitation panel', () => {
  assert.match(admin, /id="blog-team-panel"/);
  assert.match(admin, /id="blog-invite-form"/);
  assert.match(admin, /name="display_name"/);
  assert.match(admin, /name="email" type="email"/);
  assert.match(client, /action: 'invite'/);
  assert.match(client, /action: 'list'/);
  assert.match(client, /action: 'set-active'/);
});

test('Blog Editors can use the editor but only edit their own posts', () => {
  assert.match(client, /\['blog_admin', 'blog_editor'\]\.includes\(role\)/);
  assert.match(client, /role === 'blog_editor' && post && post\.author_id === user\.id/);
  assert.match(client, /role !== 'blog_admin'\) \{ panel\.hidden = true/);
});

test('privileged invitation actions are server-side and restricted to Blog Admins', () => {
  assert.match(edge, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(edge, /auth\.getUser\(bearer\.slice\(7\)\)/);
  assert.match(edge, /actor\.role !== "blog_admin"/);
  assert.match(edge, /inviteUserByEmail/);
  assert.match(edge, /role: "blog_editor"/);
  assert.match(edge, /eq\("role", "blog_editor"\)/);
  assert.doesNotMatch(admin + client, /SUPABASE_SERVICE_ROLE_KEY|sb_secret_/);
});
