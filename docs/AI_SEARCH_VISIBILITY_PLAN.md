# LINKORA SOLUTION AI search visibility plan

Audit snapshot: 2026-12-31. This plan combines conventional SEO with discovery in answer and generative search experiences. It does not promise inclusion in any answer surface.

## Verified starting point

- `robots.txt` returns 200 and allows all paths by wildcard. OAI-SearchBot and Googlebot user-agent requests to the home, services, About, Blog, On-Page SEO, Google Business Profile and Contact pages returned 200.
- The live sitemap returns 200, contains 20 unique canonical URLs, and does not list Blog Admin. The repository's live SEO audit passed all 20 sitemap pages and confirmed seven noindex exclusions.
- Published Blog articles are prerendered to static HTML by the Pages workflow; article titles, body content and metadata are available in initial HTML.
- The site has Organization and WebSite schema, BreadcrumbList markup, BlogPosting for published articles and Service markup on four service pages. The Organization node consistently uses `https://linkorasolution.com/#organization`.
- The published Blog contains eight articles. Two separate “Ranking in SEO” guides have overlapping subject matter and should be reviewed for distinct intent before adding another general ranking guide.
- The About page names the founder and describes his role and experience, but there are no public case studies or independently documented client outcomes in the reviewed site content. Add those only when clients approve and evidence is available.
- The codebase has no existing AI visibility chart or measurement source. The baseline values mentioned in the request could not be traced to a screenshot, query list, period or counting method; they are not imported as scores.
- Core Web Vitals were not independently measured in this pass. The repo's SEO audit checks crawl, metadata and document structure, not field performance.

## Crawler intent

OpenAI documents `OAI-SearchBot` as the search crawler and `GPTBot` as the crawler used for potential model training; these are separate robots controls. `ChatGPT-User` is a user-triggered fetch user agent. The current wildcard allow rule permits all three. Keep that policy unless the owner chooses a different training-data preference; allowing search crawling does not guarantee a citation.

Google says AI Overviews and AI Mode use Search's index, retrieval and quality systems. The practical work remains crawlability, useful pages, accurate information and clear organization. No special markup guarantees an AI result.

## Priority improvements

1. **Entity and service architecture:** publish the new Technical SEO, Ecommerce SEO and Business Web Development detail pages, each with distinct scope, useful checks, accurate FAQs and Service/Breadcrumb schema. Add contextual links from the homepage and service hub.
2. **Content consolidation:** compare the two current ranking guides at paragraph level. Preserve the stronger resource and either merge genuinely repeated material or rewrite the other around a distinct question, such as measuring organic progress responsibly. Do not create another broad “complete SEO guide” without a distinct audience need.
3. **Cluster work, one asset at a time:**
   - SEO foundations: what SEO does, technical checks, on-page intent mapping, local visibility, safe link evaluation, and measurement/reporting.
   - Ecommerce: category intent, product-page information, filters/variants, unavailable products, and product data accuracy.
   - Web development: migration checklist, mobile usability, performance measurement, content ownership, and redesign acceptance criteria.
   - Digital growth: SEO versus paid search, lead-quality measurement, organic landing pages, and when to fix conversion friction before increasing traffic.
   Each article should cite primary sources where needed, show an original example or decision process, state its limits and link to the service page that fits the reader's next question.
4. **Trust and entity signals:** keep organization facts consistent. Add approved official social or directory profiles only after verifying the exact URLs. Add client examples, author credentials and outcomes only with permission and evidence.
5. **Measurement:** use the local observation dashboard in `tools/ai-visibility-dashboard.html`. It starts empty and records platform, exact query, date, region, brand mention, source URL, cited page and competitor names. Export monthly JSON snapshots and report sample sizes. Do not compare counts unless query, region, method and period are held consistent.

## Manual query set and cadence

The dashboard includes 12 prompts covering agency selection, technical SEO, migration, on-page work, local profiles, ecommerce, retainers, link relevance, SEO versus paid search, redesigns, speed and developer handoff. Sample each query separately in ChatGPT Search, Google AI Overview, Google AI Mode and Gemini. Record “not observed” when the brand is absent. Test from fixed markets (Pakistan, UK and Australia) on the same monthly schedule, and retain the exact response/citation evidence when permitted. Search surfaces can vary by location, time and query wording.

Report:

- observations per platform and per query;
- share of samples mentioning LINKORA SOLUTION;
- share citing a LINKORA SOLUTION URL;
- exact cited pages and competitor brands observed;
- month-over-month changes using the same sample protocol.

These are manually sampled observations, not universal platform rankings. Search Console and analytics remain the sources for first-party Google traffic and query performance; platform-wide AI answer counts are not available from the public site.

## Competitor sample

Search-result spot checks surfaced [Selectask](https://selectask.com/) and [Web Vision Expert](https://webvisionexpert.com/) as Pakistan-based agencies that describe technical SEO, local SEO and web development. Their websites also state their own experience or project-volume claims; those were not independently verified. A useful gap for LINKORA SOLUTION is to make service scope, process, implementation limits and evidence standards as easy to compare as the services themselves, rather than competing through unverified volume claims.

## 90-day plan

### Days 1–30: distinct service intent and baseline

- Publish and validate the three service pages and their internal links.
- Start the repeatable manual AI sample log with a fixed query, region and date protocol; keep the old screenshot values out until their method is known.
- Review the two ranking articles for overlap and choose one distinct purpose for each.
- Measure representative mobile page performance with a documented lab/field method and capture first-party Search Console landing-page baselines if access is available.

### Days 31–60: helpful cluster depth

- Publish one reviewed technical migration checklist and one ecommerce filters/variants guide, based on actual implementation examples and primary documentation.
- Expand one local SEO resource around eligibility, accurate profile details and authentic review handling.
- Add contextual links from the pillar and service pages to these supporting guides.
- Record author/editor attribution and review dates; add first-party case evidence only if approved.

### Days 61–90: refine from evidence

- Compare Search Console impressions/clicks and qualified landing-page actions against the baseline.
- Repeat the same AI-platform query sample and report per-platform sample size, mentions and citations without extrapolation.
- Inspect pages that earn impressions but no meaningful visits, and pages cited in samples, then prioritize specific content improvements.
- Pursue genuine editorial contributions and relevant directory corrections. Do not buy ranking links, fabricate mentions or mass-produce near-duplicate pages.

## References

- [Google guide to optimizing for generative AI features in Search](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide)
- [Google guidance on attribution and factuality in Search generative AI features](https://developers.google.com/search/docs/fundamentals/gen-ai-attribution-factuality)
- [OpenAI crawler overview](https://developers.openai.com/api/docs/bots)
- [OpenAI guidance for making a site available in ChatGPT Search](https://help.openai.com/en/articles/9237897-searching-the-web-with-chatgpt)
