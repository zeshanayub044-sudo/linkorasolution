(function () {
  'use strict';
  var blog = window.LinkoraBlog;
  var article = document.getElementById('blog-article');
  var relatedSection = document.getElementById('blog-related');
  var relatedGrid = document.getElementById('blog-related-grid');
  var slug = document.body.dataset.blogSlug || new URLSearchParams(location.search).get('slug');

  function node(tag, className, value) {
    var item = document.createElement(tag);
    if (className) item.className = className;
    if (value !== undefined) item.textContent = value;
    return item;
  }
  function meta(name, value, property) {
    var selector = 'meta[' + (property ? 'property' : 'name') + '="' + name + '"]';
    var item = document.querySelector(selector);
    if (!item) {
      item = node('meta');
      item.setAttribute(property ? 'property' : 'name', name);
      document.head.appendChild(item);
    }
    item.content = value || '';
  }
  function notFound(message) {
    article.dataset.analyticsReady = 'false';
    document.dispatchEvent(new Event('linkora:public-page-unavailable'));
    document.title = 'Article not found | LINKORA SOLUTION';
    meta('robots', 'noindex,follow');
    document.getElementById('public-content-schema')?.remove();
    article.replaceChildren(node('p', '', message));
    article.firstChild.id = 'blog-article-status';
  }
  function setSeo(post, author) {
    var title = post.seo_title || post.title;
    var description = post.seo_description || post.excerpt;
    var url = blog.canonicalUrl(post.canonical_url, new URL(blog.postUrl(post.slug), location.origin).href);
    document.title = title + ' | LINKORA SOLUTION';
    meta('description', description);
    meta('robots', 'index,follow');
    meta('og:title', title, true);
    meta('og:description', description, true);
    meta('og:url', url, true);
    meta('og:image', blog.imageUrl(post.featured_image_url) || location.origin + '/assets/logo_primary_on_navy.png?v=4', true);
    meta('twitter:title', title);
    meta('twitter:description', description);
    meta('twitter:image', blog.imageUrl(post.featured_image_url) || location.origin + '/assets/logo_primary_on_navy.png?v=4');
    var canonical = document.querySelector('link[rel=canonical]') || node('link');
    canonical.rel = 'canonical'; canonical.href = url;
    if (!canonical.parentNode) document.head.appendChild(canonical);
    document.getElementById('public-content-schema')?.remove();
    var json = node('script');
    json.id = 'public-content-schema';
    json.type = 'application/ld+json';
    json.textContent = JSON.stringify({
      '@context': 'https://schema.org', '@type': 'BlogPosting', headline: post.title,
      description: description, image: blog.imageUrl(post.featured_image_url) || undefined,
      datePublished: post.published_at, dateModified: post.updated_at,
      author: { '@type': (!author.display_name || author.display_name === 'LINKORA SOLUTION') ? 'Organization' : 'Person', name: author.display_name || 'LINKORA SOLUTION editorial team' },
      publisher: { '@type': 'Organization', name: 'LINKORA SOLUTION', logo: { '@type': 'ImageObject', url: location.origin + '/assets/linkora-horizontal-color.png?v=4' } },
      mainEntityOfPage: url
    }).replace(/</g, '\\u003c');
    document.head.appendChild(json);
  }
  function render(post) {
    var author = post.blog_authors || {};
    setSeo(post, author);
    var back = article.querySelector('.blog-back'); article.replaceChildren(); if (back) article.appendChild(back);
    article.appendChild(node('span', 'blog-article__category', post.category));
    article.appendChild(node('h1', '', post.title));
    article.appendChild(node('p', 'blog-article__lead', post.excerpt));
    var dateLine = 'Published ' + blog.formatDate(post.published_at);
    if (new Date(post.updated_at).getTime() - new Date(post.published_at).getTime() > 60000) {
      dateLine += ' · Updated ' + blog.formatDate(post.updated_at);
    }
    article.appendChild(node('p', 'blog-article__meta', dateLine + ' · ' + post.reading_minutes + ' min read · ' + Number(post.view_count || 0).toLocaleString() + ' views'));
    var image = blog.imageUrl(post.featured_image_url);
    if (image) {
      var cover = node('img', 'blog-article__image');
      cover.src = image; cover.alt = post.title; cover.width = 1280; cover.height = 720; cover.decoding = 'async';
      article.appendChild(cover);
    }
    var byline = node('div', 'blog-article__author');
    if (author.avatar_url && /^https:\/\//.test(author.avatar_url)) {
      var avatar = node('img', 'blog-article__avatar');
      avatar.src = author.avatar_url; avatar.alt = '';
      byline.appendChild(avatar);
    }
    var identity = node('div');
    identity.appendChild(node('strong', '', author.display_name || 'LINKORA SOLUTION editorial team'));
    if (author.title) identity.appendChild(node('span', '', author.title));
    byline.appendChild(identity);
    article.appendChild(byline);
    var content = node('div', 'blog-article__content');
    blog.renderContent(content, post.content);
    article.appendChild(content);
    var share = node('div', 'blog-share');
    share.appendChild(node('span', '', 'Share this article:'));
    var current = encodeURIComponent(location.href);
    [['LinkedIn', 'https://www.linkedin.com/sharing/share-offsite/?url=' + current],
      ['X', 'https://twitter.com/intent/tweet?url=' + current + '&text=' + encodeURIComponent(post.title)],
      ['Email', 'mailto:?subject=' + encodeURIComponent(post.title) + '&body=' + current]].forEach(function (pair) {
      var link = node('a', '', pair[0]);
      link.href = pair[1];
      if (pair[0] !== 'Email') { link.target = '_blank'; link.rel = 'noopener noreferrer'; }
      share.appendChild(link);
    });
    article.appendChild(share);
    var next = node('nav', 'growth-related'); next.setAttribute('aria-label', 'Project next steps');
    [['seo-tools.html', 'Try the free SEO snippet preview', 'btn btn-ghost'], ['services.html', 'Explore SEO and website services', 'btn btn-ghost'], ['contact.html', 'Discuss Your Project', 'btn btn-gold']].forEach(function (item) {
      var cta = node('a', item[2], item[1]); cta.href = item[0]; cta.target = '_blank'; cta.rel = 'noopener noreferrer'; next.appendChild(cta);
    });
    article.appendChild(next);
    article.dataset.analyticsReady = 'true'; article.dataset.analyticsSlug = post.slug;
    document.dispatchEvent(new Event('linkora:public-page-ready'));
  }
  async function loadRelated(client, post) {
    var result = await client.from('blog_posts').select('title,slug,excerpt,category,published_at')
      .eq('status', 'published').neq('id', post.id).order('published_at', { ascending: false }).limit(3);
    if (result.error || !result.data || !result.data.length) return;
    result.data.forEach(function (other) {
      var card = node('article', 'blog-card');
      var body = node('div', 'blog-card__body');
      body.appendChild(node('span', 'blog-card__category', other.category));
      var h2 = node('h2'); var link = node('a', '', other.title); link.href = blog.postUrl(other.slug); link.target = '_blank'; link.rel = 'noopener noreferrer';
      h2.appendChild(link); body.appendChild(h2);
      body.appendChild(node('p', 'blog-card__excerpt', other.excerpt));
      body.appendChild(node('p', 'blog-card__meta', blog.formatDate(other.published_at)));
      card.appendChild(body); relatedGrid.appendChild(card);
    });
    relatedSection.hidden = false;
  }
  async function load() {
    if (!blog.validSlug(slug)) { notFound('This article could not be found.'); return; }
    try {
      var client = blog.createClient(false);
      var result = await client.from('blog_posts')
        .select('id,title,slug,excerpt,content,reading_minutes,featured_image_url,category,published_at,updated_at,view_count,seo_title,seo_description,canonical_url,blog_authors(display_name,title,bio,avatar_url)')
        .eq('slug', slug).eq('status', 'published').maybeSingle();
      if (result.error) throw result.error;
      if (!result.data) { notFound('This article is unavailable or has not been published.'); return; }
      render(result.data);
      try {
        var key = 'linkora.blog.view.' + slug;
        if (!sessionStorage.getItem(key)) {
          var count = await client.rpc('blog_record_view', { p_slug: slug });
          if (!count.error) sessionStorage.setItem(key, '1');
        }
      } catch (_) { /* A blocked storage/RPC call must not hide the article. */ }
      loadRelated(client, result.data).catch(function (error) { console.error('Related articles unavailable', error); });
    } catch (error) {
      notFound('The article could not be loaded. Please try again later.');
      console.error('Article loading failed', error);
    }
  }
  load();
}());
