import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../seo-tools.js', import.meta.url), 'utf8');
const sandbox = { window: {}, URL };
vm.runInNewContext(source, sandbox);
const tools = sandbox.window.LinkoraSeoTools;

test('metadata output escapes attribute content', () => {
  assert.equal(
    tools.buildMetaTags('A & B "guide"', "A <useful> description's"),
    '<title>A &amp; B &quot;guide&quot;</title>\n<meta name="description" content="A &lt;useful&gt; description&#39;s">'
  );
});

test('display URL keeps only an ordinary HTTP(S) host and path', () => {
  assert.equal(tools.displayUrl('https://www.example.com/services/seo/?utm_source=test#top'), 'www.example.com/services/seo');
  assert.equal(tools.displayUrl('javascript:alert(1)'), 'example.com');
  assert.equal(tools.displayUrl('not a URL'), 'example.com');
});

test('checklist summary separates verified work from outstanding checks', () => {
  const summary = tools.buildChecklistSummary([
    { label: 'Page purpose', checked: true },
    { label: 'Verified claims', checked: false }
  ]);
  assert.match(summary, /Completed: 1 of 2/);
  assert.match(summary, /- Page purpose/);
  assert.match(summary, /Items still to review:[\s\S]*- Verified claims/);
  assert.match(summary, /not a Google ranking score/);
});

test('public tool page has useful instructions and unique crawlable metadata', () => {
  const html = readFileSync(new URL('../seo-tools.html', import.meta.url), 'utf8');
  assert.match(html, /<title>Free SEO Snippet Preview/);
  assert.match(html, /<link rel="canonical" href="https:\/\/linkorasolution\.com\/seo-tools\.html">/);
  assert.match(html, /name="description"/);
  assert.match(html, /id="snippet-tool"/);
  assert.match(html, /id="page-checklist"/);
  assert.equal((html.match(/data-seo-check/g) || []).length, 12);
  assert.match(html, /does not crawl a website/);
  assert.match(html, /developers\.google\.com\/search\/docs\/appearance\/snippet/);
});

test('tool inputs stay in the browser and are not sent to a remote service', () => {
  assert.doesNotMatch(source, /\bfetch\s*\(|XMLHttpRequest|localStorage|sessionStorage|supabase/i);
});
