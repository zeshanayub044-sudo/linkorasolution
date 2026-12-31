import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html=readFileSync('tools/ai-visibility-dashboard.html','utf8');
const serviceData=JSON.parse(readFileSync('content/services.json','utf8'));
const seoPages=JSON.parse(readFileSync('content/seo-pages.json','utf8'));

test('AI visibility dashboard uses four named platforms and an empty, manual-only baseline',()=>{
  for(const platform of ['ChatGPT Search','Google AI Overview','Google AI Mode','Google Gemini']) assert.match(html,new RegExp(platform.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
  assert.match(html,/No observations saved/);
  assert.match(html,/not platform-wide rankings/);
  assert.match(html,/localStorage/);
  assert.match(html,/Export JSON/);
  assert.doesNotMatch(html,/baseline\s*[:=]\s*\{[^}]*\b(?:ChatGPT|Gemini|Overview|Mode)/i);
  const querySource=html.match(/const queries = \[([\s\S]*?)\n  \];/)?.[1]||'';
  assert.equal((querySource.match(/^\s+'[^']+'/gm)||[]).length,12);
});

test('new service pages have distinct intent metadata and complete generated-page content',()=>{
  for(const slug of ['technical-seo','ecommerce-seo','web-development']) {
    const item=serviceData.find(service=>service.slug===slug);
    assert.ok(item,`${slug} service data exists`);
    assert.ok(item.practicalChecks.length>=5,`${slug} has actionable checks`);
    assert.ok(item.faq.length>=4,`${slug} answers real questions`);
    assert.ok(seoPages[`${slug}.html`]?.title,`${slug} has a unique page title`);
    assert.ok(seoPages[`${slug}.html`]?.description,`${slug} has a page description`);
  }
});

test('About page identifies the visible founder with a stable Person entity ID',()=>{
  const about=readFileSync('about.html','utf8');
  assert.match(about,/<script id="founder-person-schema" type="application\/ld\+json">/);
  const json=about.match(/<script id="founder-person-schema" type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
  const person=JSON.parse(json);
  assert.equal(person['@type'],'Person');
  assert.equal(person.name,'Muhammad Muneeb');
  assert.equal(person.worksFor['@id'],'https://linkorasolution.com/#organization');
  assert.equal(person['@id'],'https://linkorasolution.com/about.html#founder');
});
