import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { blogArticle, blogCard, renderText } from '../scripts/build-public-site.mjs';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const source = (path) => readFileSync(resolve(root, path), 'utf8');

test('internal links in Blog pages stay in the current tab', () => {
  for (const path of ['blog.html', 'blog-post.html', 'blog-admin.html']) {
    const html = source(path);
    for (const match of html.matchAll(/<a\b[^>]*>/gi)) {
      const href = match[0].match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1];
      const target = match[0].match(/\btarget\s*=\s*["']([^"']+)["']/i)?.[1];
      if (!href || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) continue;
      assert.notEqual(target?.toLowerCase(), '_blank', `${path} internal link ${href} must stay in the current tab`);
    }
  }
});

test('generated article navigation stays in the current tab; external share links remain new tabs', () => {
  const admin = source('blog-admin.js');
  const list = source('blog-list.js');
  const post = source('blog-post.js');
  assert.doesNotMatch(admin, /\.target\s*=\s*["']_blank["']/i, 'Admin article links must stay in the current tab');
  assert.doesNotMatch(list, /\.target\s*=\s*["']_blank["']/i, 'Blog card links must stay in the current tab');

  const nextStart = post.indexOf("var next = node('nav', 'growth-related')");
  const nextEnd = post.indexOf('article.appendChild(next)', nextStart);
  assert.ok(nextStart >= 0 && nextEnd > nextStart, 'Project next-step links are present');
  assert.doesNotMatch(post.slice(nextStart, nextEnd), /target\s*=\s*["']_blank["']/i);

  const relatedStart = post.indexOf('function loadRelated(');
  const relatedEnd = post.indexOf('async function load(', relatedStart);
  assert.ok(relatedStart >= 0 && relatedEnd > relatedStart, 'Related article links are present');
  assert.doesNotMatch(post.slice(relatedStart, relatedEnd), /target\s*=\s*["']_blank["']/i);
  assert.match(post, /https:\/\/www\.linkedin\.com\/sharing\/share-offsite/);
  assert.match(post, /https:\/\/twitter\.com\/intent\/tweet/);
});

test('generated static Blog links stay in the current tab and external article links may open separately', () => {
  const post = {
    title: 'Navigation fixture', slug: 'navigation-fixture', excerpt: 'Fixture excerpt',
    content: '[Internal page](contact.html) and [External page](https://outside.example/page)',
    category: 'SEO', published_at: '2026-12-01T00:00:00Z', reading_minutes: 1,
    view_count: 0,
  };
  assert.doesNotMatch(blogCard(post), /target="_blank"/i);
  const article = blogArticle(post);
  assert.doesNotMatch(article.match(/<nav class="growth-related"[\s\S]*?<\/nav>/)?.[0] || '', /target="_blank"/i);
  assert.match(article, /href="https:\/\/linkorasolution\.com\/contact\.html"(?![^>]*target="_blank")/i);
  assert.match(article, /href="https:\/\/outside\.example\/page" target="_blank"/i);
  assert.match(renderText('[Internal](https://linkorasolution.com/blog.html)'), /href="https:\/\/linkorasolution\.com\/blog\.html"(?![^>]*target="_blank")/i);
});

test('shared link handling keeps same-origin Blog navigation in the current tab', () => {
  const script = source('script.js');
  assert.match(script, /var isBlogPage =/);
  assert.match(script, /if \(isBlogPage && url\.origin === location\.origin\) \{[\s\S]*?link\.removeAttribute\('target'\)/);
  assert.match(script, /else if \(\/\^https\?:\$\/\.test\(url\.protocol\)/);
});

