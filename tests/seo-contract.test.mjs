import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inspectHtml, validatePages, privatePages, robotsAllows, isHtmlPageExclusion } from '../scripts/audit-public-seo.mjs';
const url = 'https://linkorasolution.com/';
const html = `<head><title>Example &amp; Topic</title><META content='Useful public description' NAME='description'><link href='${url}' rel='canonical'><meta property='og:title' content='Example'><meta property='og:description' content='Description'><meta property='og:url' content='${url}'><meta property='og:image' content='https://linkorasolution.com/assets/logo_primary_on_navy.png?v=4'></head><main><h1>Topic</h1><h2>Scope</h2><h3>Details</h3></main>`;
test('Trustpilot verification endpoint is exempted narrowly from HTML page exclusion checks', () => {
  assert.equal(isHtmlPageExclusion('59611624-a7bc-46d3-974d-4e44508af420.html'), false);
  assert.equal(isHtmlPageExclusion('attendance.html'), true);
  assert.equal(isHtmlPageExclusion('other-verification.html'), true);
  assert.equal(isHtmlPageExclusion('index.html'), false);
});
test('robots audit respects crawler groups and the most specific matching path', () => {
  assert.equal(robotsAllows('User-agent: *\nAllow: /\nUser-agent: SomeAIbot\nDisallow: /', '/about.html'), true);
  assert.equal(robotsAllows('User-agent: *\nAllow: /\nUser-agent: Googlebot\nDisallow: /', '/about.html'), false);
  assert.equal(robotsAllows('User-agent: *\nDisallow: /\nAllow: /services.html', '/services.html'), true);
  assert.equal(robotsAllows('User-agent: *\nDisallow: /admin/\n# Disallow: /', '/about.html'), true);
});
test('SEO audit reads reordered attributes and ignores commented directives', () => {
  const p = inspectHtml(html.replace('</head>', '<!-- <meta name="robots" content="noindex"> --></head>'), url);
  assert.equal(p.title, 'Example & Topic'); assert.deepEqual(validatePages([p]), []);
});
test('public noindex cannot hide in alternate attribute order or HTTP headers', () => {
  const p = inspectHtml(html.replace('</head>', "<meta content='noindex,follow' name='Googlebot'></head>"), url);
  assert.ok(validatePages([p]).some(e => e.includes('indexing blocked')));
  assert.ok(validatePages([{ ...inspectHtml(html, url), xRobots: 'noindex' }]).some(e => e.includes('indexing blocked')));
});
test('audit rejects broken public metadata, private sitemap entries and heading gaps', () => {
  const p = inspectHtml(html.replace('<h3>Details</h3>', '<h4>Details</h4>').replace("rel='canonical'", "rel='alternate'"), url);
  assert.ok(validatePages([p]).some(e => e.includes('self-canonical')));
  assert.ok(validatePages([p]).some(e => e.includes('Skipped heading')));
  assert.ok(validatePages([{ ...p, url: url + 'blog-admin.html' }]).some(e => e.includes('Private/generic')));
});
test('audit catches duplicate metadata and invalid schema without executing scripts', () => {
  const p = inspectHtml(html.replace('</head>', '<script type="application/ld+json">not JSON</script></head>'), url);
  const errors = validatePages([p, { ...p, url: url + 'about.html' }]);
  assert.ok(errors.some(e => e.includes('Duplicate title'))); assert.ok(errors.some(e => e.includes('Duplicate description'))); assert.ok(errors.some(e => e.includes('Invalid JSON-LD')));
});
test('actual static public pages retain unique, crawlable initial metadata', () => {
  const files = ['index.html', ...Object.keys(JSON.parse(readFileSync('content/seo-pages.json', 'utf8')))];
  const pages = files.map(file => inspectHtml(readFileSync(file, 'utf8'), url + (file === 'index.html' ? '' : file)));
  assert.deepEqual(validatePages(pages), []);
  for (const file of privatePages) assert.match(inspectHtml(readFileSync(file, 'utf8'), url + file).robots, /noindex/);
});

test('AdSense readiness pass keeps public claims, founder details, service pricing and privacy disclosures accurate', () => {
  const home = readFileSync('index.html', 'utf8');
  const about = readFileSync('about.html', 'utf8');
  const servicesPage = readFileSync('services.html', 'utf8');
  const onPage = readFileSync('on-page-seo.html', 'utf8');
  const privacy = readFileSync('privacy.html', 'utf8');
  const serviceData = JSON.parse(readFileSync('content/services.json', 'utf8'));
  assert.doesNotMatch(home, /100–250[\s\S]{0,100}Existing package scopes/);
  assert.match(home, /What We Review First/);
  assert.match(about, /Muhammad Muneeb/);
  assert.match(about, /more than five years of experience/);
  assert.match(about, /assets\/leadership\/muhammad-muneeb-founder\.webp/);
  assert.match(servicesPage, /PKR 60,000 one-time/);
  assert.doesNotMatch(servicesPage, /PKR 70,000/);
  assert.match(onPage, /PKR 60,000 one-time/);
  assert.doesNotMatch(onPage, /PKR 70,000/);
  assert.match(privacy, /Google AdSense ads are not currently running/);
  assert.match(privacy, /web beacons or IP addresses/);
  assert.match(privacy, /Google Ads Settings/);
  assert.match(privacy, /aboutads\.info/);
  assert.deepEqual(serviceData.map(item => item.slug), ['backlinks', 'guest-posting', 'on-page-seo', 'gmb', 'technical-seo', 'ecommerce-seo', 'web-development']);
  for (const item of serviceData) {
    assert.ok(item.practicalTitle && item.practicalIntro && item.practicalChecks?.length >= 5, item.slug + ' needs a useful service-specific checklist');
    assert.ok(item.nextStepTitle && item.nextStepCopy, item.slug + ' needs a service-specific next step');
    assert.doesNotMatch(item.faq.flat().join(' '), /PKR 70,000/);
  }
});

test('free SEO tools page is crawlable, useful and linked from the public site', () => {
  const tool = readFileSync('seo-tools.html', 'utf8');
  const home = readFileSync('index.html', 'utf8');
  const blog = readFileSync('blog.html', 'utf8');
  const sitemap = readFileSync('sitemap.xml', 'utf8');
  assert.match(tool, /<h1>Review your search snippet before you publish\.<\/h1>/);
  assert.match(tool, /does not crawl your URL or predict rankings/);
  assert.match(tool, /does not send them to LINKORA SOLUTION/);
  assert.equal((tool.match(/data-seo-check/g) || []).length, 12);
  assert.match(home, /seo-tools\.html/);
  assert.match(blog, /seo-tools\.html/);
  assert.match(sitemap, /https:\/\/linkorasolution\.com\/seo-tools\.html/);
});
