(function (root) {
  'use strict';

  function escapeAttribute(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/'/g, '&#39;');
  }

  function displayUrl(value) {
    try {
      var parsed = new URL(String(value || '').trim());
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return 'example.com';
      var path = parsed.pathname === '/' ? '' : parsed.pathname.replace(/\/$/, '');
      return parsed.hostname + path;
    } catch (_) {
      return 'example.com';
    }
  }

  function buildMetaTags(title, description) {
    var output = [];
    if (String(title || '').trim()) output.push('<title>' + escapeAttribute(title.trim()) + '</title>');
    if (String(description || '').trim()) output.push('<meta name="description" content="' + escapeAttribute(description.trim()) + '">');
    return output.join('\n');
  }

  function buildChecklistSummary(items) {
    var completed = items.filter(function (item) { return item.checked; });
    var pending = items.filter(function (item) { return !item.checked; });
    var lines = [
      'LINKORA SOLUTION — On-page review checklist',
      'Completed: ' + completed.length + ' of ' + items.length,
      '',
      'Verified items:'
    ];
    lines = lines.concat(completed.length ? completed.map(function (item) { return '- ' + item.label; }) : ['- None checked']);
    lines.push('', 'Items still to review:');
    lines = lines.concat(pending.length ? pending.map(function (item) { return '- ' + item.label; }) : ['- None']);
    lines.push('', 'This is a planning record, not a Google ranking score or performance prediction.');
    return lines.join('\n');
  }

  root.LinkoraSeoTools = Object.freeze({
    escapeAttribute: escapeAttribute,
    displayUrl: displayUrl,
    buildMetaTags: buildMetaTags,
    buildChecklistSummary: buildChecklistSummary
  });

  if (typeof document === 'undefined') return;

  var titleInput = document.getElementById('seo-title');
  var descriptionInput = document.getElementById('seo-description');
  var urlInput = document.getElementById('seo-url');
  if (!titleInput || !descriptionInput || !urlInput) return;

  var previewTitle = document.getElementById('seo-preview-title');
  var previewDescription = document.getElementById('seo-preview-description');
  var previewUrl = document.getElementById('seo-preview-url');
  var titleCount = document.getElementById('seo-title-count');
  var descriptionCount = document.getElementById('seo-description-count');
  var titleWidth = document.getElementById('seo-title-width');
  var descriptionWidth = document.getElementById('seo-description-width');
  var titleStatus = document.getElementById('seo-title-status');
  var descriptionStatus = document.getElementById('seo-description-status');
  var canvas = document.createElement('canvas');
  var context = canvas.getContext ? canvas.getContext('2d') : null;

  function measure(value, font) {
    if (!value) return 0;
    if (!context) return value.length * 8;
    context.font = font;
    return context.measureText(value).width;
  }

  function updatePreview() {
    var title = titleInput.value.trim();
    var description = descriptionInput.value.trim();
    var titlePixels = measure(title, '600 20px Arial');
    var descriptionPixels = measure(description, '14px Arial');

    previewTitle.textContent = title || 'Your page title will appear here';
    previewDescription.textContent = description || 'Your meta description preview will appear here. Write a clear summary that matches the page.';
    previewUrl.textContent = displayUrl(urlInput.value);
    titleCount.textContent = title.length + ' characters';
    descriptionCount.textContent = description.length + ' characters';
    titleWidth.textContent = Math.round(titlePixels) + ' px estimated';
    descriptionWidth.textContent = Math.round(descriptionPixels) + ' px estimated';
    titleStatus.textContent = !title ? 'Add a title to see its estimated width.' :
      (titlePixels > 600 ? 'This text may be truncated in the approximate desktop preview.' : 'Within this approximate desktop width; search engines may still rewrite it.');
    descriptionStatus.textContent = !description ? 'Add a description to see its estimated width.' :
      (descriptionPixels > 920 ? 'This text may be truncated in the approximate desktop preview.' : 'Within this approximate desktop width; the displayed snippet can vary by query.');
  }

  [titleInput, descriptionInput, urlInput].forEach(function (input) {
    input.addEventListener('input', updatePreview);
  });
  updatePreview();

  async function copyText(value) {
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(value);
      return;
    }
    var fallback = document.createElement('textarea');
    fallback.value = value;
    fallback.setAttribute('readonly', '');
    fallback.style.position = 'fixed';
    fallback.style.opacity = '0';
    document.body.appendChild(fallback);
    fallback.select();
    var copied = document.execCommand && document.execCommand('copy');
    fallback.remove();
    if (!copied) throw new Error('Clipboard access is unavailable.');
  }

  var copyMeta = document.getElementById('seo-copy-meta');
  var copyStatus = document.getElementById('seo-copy-status');
  copyMeta.addEventListener('click', async function () {
    var tags = buildMetaTags(titleInput.value, descriptionInput.value);
    if (!tags) {
      copyStatus.textContent = 'Enter a title or description first.';
      return;
    }
    try {
      await copyText(tags);
      copyStatus.textContent = 'Meta tags copied. Review them in your page source before publishing.';
    } catch (_) {
      copyStatus.textContent = 'Copy was not available in this browser. You can select and copy the text from the fields.';
    }
  });

  var checks = Array.prototype.slice.call(document.querySelectorAll('[data-seo-check]'));
  var progress = document.getElementById('seo-checklist-progress');
  var progressCount = document.getElementById('seo-checklist-count');
  var summary = document.getElementById('seo-checklist-summary');
  var summaryStatus = document.getElementById('seo-summary-status');

  function checklistItems() {
    return checks.map(function (input) {
      return { label: input.getAttribute('data-label') || 'Checklist item', checked: input.checked };
    });
  }

  function updateChecklist() {
    var completed = checks.filter(function (input) { return input.checked; }).length;
    progress.max = checks.length;
    progress.value = completed;
    progressCount.textContent = completed + ' of ' + checks.length + ' checks completed';
  }

  checks.forEach(function (input) { input.addEventListener('change', updateChecklist); });
  updateChecklist();

  function makeSummary() {
    summary.textContent = buildChecklistSummary(checklistItems());
    summary.hidden = false;
    return summary.textContent;
  }

  document.getElementById('seo-build-summary').addEventListener('click', function () {
    makeSummary();
    summaryStatus.textContent = 'Review summary created. Copy it for your project notes.';
  });

  document.getElementById('seo-copy-summary').addEventListener('click', async function () {
    var text = makeSummary();
    try {
      await copyText(text);
      summaryStatus.textContent = 'Checklist summary copied.';
    } catch (_) {
      summaryStatus.textContent = 'Copy was not available. Select the summary below and copy it manually.';
    }
  });

  document.getElementById('seo-reset-checklist').addEventListener('click', function () {
    checks.forEach(function (input) { input.checked = false; });
    summary.hidden = true;
    summary.textContent = '';
    summaryStatus.textContent = 'Checklist reset.';
    updateChecklist();
  });

  document.getElementById('seo-reset').addEventListener('click', function () {
    titleInput.value = '';
    descriptionInput.value = '';
    urlInput.value = '';
    copyStatus.textContent = 'Fields cleared.';
    updatePreview();
  });
}(window));
