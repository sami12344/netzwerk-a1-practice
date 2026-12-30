// Builds the public pages that search engines read: grammar guides, the Bengali start page, 404, robots.txt and sitemap.xml.
// Run "npm run pages" after changing content/ or the footer in public/index.html. The results are committed, so hosting needs no extra step.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GUIDES } from '../content/guides.mjs';
import { TOPICS, BN_GRAMMAR } from '../content/topics.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), SITE = 'https://netzwerk-a1-practice.vercel.app';
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** {German} becomes German text, **x** becomes bold, [text](/address/) becomes a link. */
const rich = (s) => esc(s).replace(/\{([^}]*)\}/g, (_, g) => `<span class="de" lang="de">${g}</span>`).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+|\/[^)\s]*)\)/g, (_, t, u) => `<a href="${u}"${u[0] === '/' ? '' : ' rel="noopener"'}>${t}</a>`);
const plain = (s) => s.replace(/[{}*]/g, '');

const index = read('public/index.html');
const footer = index.match(/ {2}<footer class="site-foot"[\s\S]*?<\/footer>\n/)[0];
const icons = index.match(/ {2}<link rel="icon"[\s\S]*?(?= {2}<link rel="preconnect")/)[0];
const fonts = index.match(/ {2}<link rel="preconnect"[\s\S]*?display=swap">\n/)[0];
const mark = index.match(/<svg class="mark"[\s\S]*?<\/svg>/)[0];

function shell({ lang = 'en', title, desc, url, alt = '', ld, body, type = 'article', cls = 'doc-page', noindex = false, other = '' }) {
  const bn = lang === 'bn';
  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="referrer" content="no-referrer">
  <title>${esc(title)}</title>
${noindex ? '  <meta name="robots" content="noindex">\n' : `  <meta name="description" content="${esc(desc)}">
  <link rel="canonical" href="${SITE}${url}">
${alt}  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
  <meta property="og:type" content="${type}">
  <meta property="og:locale" content="${bn ? 'bn_BD' : 'en_GB'}">
  <meta property="og:site_name" content="Netzwerk A1">
  <meta property="og:url" content="${SITE}${url}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:image" content="${SITE}/og.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="Three books in black, red and gold: Kursbuch, Übungsbuch, Glossar">
  <meta name="twitter:card" content="summary_large_image">
`}  <meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#1d1c1a" media="(prefers-color-scheme: dark)">
${icons}${fonts}  <link rel="stylesheet" href="/styles.css">
  <script src="/boot.js"></script>
${ld ? `  <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>\n` : ''}</head>
<body class="${cls}">
  <a class="sr" href="#main">${bn ? 'মূল অংশে যান' : 'Skip to content'}</a>
  <header class="topbar">
    <a class="brand" href="/" aria-label="${bn ? 'Netzwerk A1, শুরুর পাতা' : 'Netzwerk A1, start page'}">${mark}<span>Netzwerk A1</span></a>
    <nav class="top-right top-links" aria-label="${bn ? 'প্রধান' : 'Main'}"><a href="${bn ? '/bn/grammar/' : '/guide/'}">${bn ? 'ব্যাকরণ' : 'Guides'}</a><a href="${other || (bn ? '/' : '/bn/')}" lang="${bn ? 'en' : 'bn'}" hreflang="${bn ? 'en' : 'bn'}">${bn ? 'English' : 'বাংলা'}</a><a class="btn small" href="/">${bn ? 'শুরু করুন' : 'Start learning'}</a></nav>
  </header>
  <main id="main">
${body}
  </main>
${footer}</body>
</html>
`;
}
const crumbs = (list) => ({ '@type': 'BreadcrumbList', itemListElement: list.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + url })) });
const table = (rows) => `<div class="tbl"><table><thead><tr>${rows[0].map((c) => `<th scope="col">${rich(c)}</th>`).join('')}</tr></thead><tbody>${rows.slice(1).map((r) => `<tr>${r.map((c, i) => (i === 0 ? `<th scope="row">${rich(c)}</th>` : `<td>${rich(c)}</td>`)).join('')}</tr>`).join('')}</tbody></table></div>`;
const url = (g) => `/guide/${g.slug}/`;
const PUBLISHED = '2026-12-28', AUTHOR = { '@type': 'Person', '@id': `${SITE}/#sami`, name: 'Sami Islam', url: 'https://github.com/sami12344' };
/** The same page in two languages: each one names both. */
const pair = (en, bn) => `  <link rel="alternate" hreflang="en" href="${SITE}${en}">\n  <link rel="alternate" hreflang="bn" href="${SITE}${bn}">\n  <link rel="alternate" hreflang="x-default" href="${SITE}${en}">\n`;

function guide(g, i) {
  const prev = GUIDES[i - 1], next = GUIDES[i + 1];
  const parts = g.sections.map(([h, ...rest]) => `      <h2>${esc(h)}</h2>\n${rest.filter(Boolean).map((x) => (Array.isArray(x) ? `      ${table(x)}` : `      <p>${rich(x)}</p>`)).join('\n')}`).join('\n');
  const body = `    <article class="doc">
      <p class="crumb"><a href="/guide/">Grammar guides</a> / Kapitel ${g.ch}</p>
      <h1>${esc(g.title)}</h1>
      <p class="under">Goes with <i lang="de">Netzwerk neu A1</i>, Kapitel ${g.ch}: <span lang="de">${esc(g.de)}</span></p>
      <p class="lead">${rich(g.lead)}</p>
      <div class="bn-note" lang="bn"><b>বাংলায় সংক্ষেপে</b><p>${rich(g.bn)}</p></div>
${parts}
      <h2>Common mistakes</h2>
      <div class="tbl"><table class="wrong"><thead><tr><th scope="col">Not like this</th><th scope="col">Like this</th><th scope="col">Why</th></tr></thead><tbody>${g.mistakes.map(([a, b, c]) => `<tr><td lang="de"><s>${esc(a)}</s></td><td lang="de"><b>${esc(b)}</b></td><td>${rich(c)}</td></tr>`).join('')}</tbody></table></div>
      <h2>Quick check</h2>
      <p>Say the answer first, then open it.</p>
      <ol class="quick">${g.quiz.map(([q, a]) => `<li><details><summary>${esc(q)}</summary><span class="de" lang="de">${esc(a)}</span></details></li>`).join('')}</ol>
      <div class="cta-box"><b>Practise Kapitel ${g.ch}</b><p>Learn its words with cards, take a short test, listen to sentences and keep a log of your mistakes. Free, with Bengali, English and six more languages.</p><a class="btn" href="/">Start learning</a></div>
      <nav class="pn" aria-label="Other chapters">${prev ? `<a href="${url(prev)}">← Kapitel ${prev.ch}: ${esc(prev.short)}</a>` : '<span></span>'}${next ? `<a href="${url(next)}">Kapitel ${next.ch}: ${esc(next.short)} →</a>` : '<a href="/guide/">All guides</a>'}</nav>
    </article>`;
  return shell({ title: `${g.title} | Netzwerk A1 Kapitel ${g.ch}`, desc: g.desc, url: url(g), body, ld: { '@context': 'https://schema.org', '@graph': [
    { '@type': ['Article', 'LearningResource'], headline: g.title, description: g.desc, url: SITE + url(g), inLanguage: 'en', isAccessibleForFree: true, educationalLevel: 'A1', teaches: g.short, learningResourceType: 'Grammar guide', image: `${SITE}/og.png`, datePublished: PUBLISHED, dateModified: g.updated || PUBLISHED, author: AUTHOR, isPartOf: { '@id': `${SITE}/#site` } },
    crumbs([['Netzwerk A1', '/'], ['Grammar guides', '/guide/'], [`Kapitel ${g.ch}`, url(g)]])] } });
}
const list = (bn) => `<ul class="gd-list">${GUIDES.map((g) => `<li><a href="${url(g)}"${bn ? ' hreflang="en"' : ''}><b>Kapitel ${g.ch}</b><span${bn ? ' lang="en"' : ''}>${esc(g.short)}</span></a></li>`).join('')}</ul>`;
const more = (lang) => `<ul class="gd-list two">${TOPICS.filter((t) => t.lang === lang).map((t) => `<li><a href="${t.url}"><b>${esc(t.short)}</b></a></li>`).join('')}</ul>`;
const guides = shell({ title: 'German A1 grammar, chapter by chapter | Netzwerk A1', url: '/guide/', type: 'website', alt: pair('/guide/', '/bn/grammar/'), other: '/bn/grammar/',
  desc: 'Twelve short German A1 grammar guides that follow the chapters of Netzwerk neu A1: clear tables, own examples, common mistakes and a quick check. In English with Bengali notes.',
  body: `    <article class="doc wide">
      <h1>German A1 grammar, chapter by chapter</h1>
      <p class="lead">Twelve short guides in the order of <i lang="de">Netzwerk neu A1</i>. Each one has clear tables, everyday examples, the mistakes learners really make and a quick check at the end. Every guide has a summary in Bengali.</p>
      ${list(false)}
      <h2>Exam and study plan</h2>
      ${more('en')}
      <p>Texts and examples are written for this site. They do not replace the books: use them next to your Kursbuch, or to look something up quickly.</p>
      <div class="cta-box"><b>Practise what you read</b><p>Cards and tests for all 1,976 words, listening sets, checked answers and a daily plan.</p><a class="btn" href="/">Start learning</a></div>
    </article>`,
  ld: { '@context': 'https://schema.org', '@graph': [{ '@type': 'CollectionPage', name: 'German A1 grammar, chapter by chapter', url: `${SITE}/guide/`, inLanguage: 'en', isPartOf: { '@id': `${SITE}/#site` }, hasPart: GUIDES.map((g) => ({ '@type': 'Article', headline: g.title, url: SITE + url(g) })) }, crumbs([['Netzwerk A1', '/'], ['Grammar guides', '/guide/']])] } });

const BN_FAQ = [
  ['ছাপা বই কি লাগবে?', 'Glossar, পরীক্ষা, শোনার অনুশীলন, ভুলের খাতা ও পরিকল্পনার জন্য লাগবে না। Kursbuch ও Übungsbuch পড়তে নিজের বইয়ের PDF একবার খুলতে হয়, সেটি আপনার ব্রাউজারেই থাকে।'],
  ['এটি কি বিনামূল্যে?', 'হ্যাঁ। কোনো টাকা লাগে না, কোনো বিজ্ঞাপনও নেই। অগ্রগতি জমা রাখার জন্য Google দিয়ে সাইন ইন করতে হয়।'],
  ['কতদিনে A1 শেষ হবে?', 'সেটা নির্ভর করে দিনে কত সময় দিতে পারেন তার উপর। পরিকল্পনার পাতায় শেষ করার তারিখ ও দিনের মিনিট লিখলে সাইট পুরো কাজ ভাগ করে দেয়, আর তারিখটা সম্ভব না হলে সেটাও জানায়।'],
  ['এটি কি Klett-এর নিজস্ব ওয়েবসাইট?', 'না। Netzwerk neu A1 দিয়ে যারা শিখছেন, তাদের জন্য সামি ইসলামের তৈরি একটি স্বাধীন প্রকল্প। বই ও শব্দতালিকার স্বত্ব Ernst Klett Sprachen-এর।'],
];
const ALT = pair('/', '/bn/');

// ---------------------------------------------------------------- exam and study pages, Bengali grammar page
const part = (x) => (Array.isArray(x) ? table(x) : typeof x === 'string' ? `<p>${rich(x)}</p>` : x.faq ? x.faq.map(([q, a]) => `<h3>${rich(q)}</h3>\n      <p>${rich(a)}</p>`).join('\n      ') : `<${x.ol ? 'ol' : 'ul'} class="steps">${(x.ol || x.ul).map((y) => `<li>${rich(y)}</li>`).join('')}</${x.ol ? 'ol' : 'ul'}>`);
const day = (d, bn) => new Date(`${d}T12:00:00Z`).toLocaleDateString(bn ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const cta = ([h, t], bn) => `<div class="cta-box"><b>${esc(h)}</b><p>${esc(t)}</p><a class="btn" href="/">${bn ? 'বিনামূল্যে শুরু করুন' : 'Start learning'}</a></div>`;
const home = (bn) => (bn ? [['Netzwerk A1', '/bn/'], ['ব্যাকরণ', '/bn/grammar/']] : [['Netzwerk A1', '/'], ['Grammar guides', '/guide/']]);
function topic(t) {
  const bn = t.lang === 'bn', twin = TOPICS.find((x) => x.key === t.key && x.lang !== t.lang), faq = t.sections.flatMap((s) => s.filter((x) => x.faq).flatMap((x) => x.faq));
  const up = bn ? ['/bn/grammar/', 'জার্মান A1 ব্যাকরণ'] : ['/guide/', 'Grammar guides'], rest = TOPICS.filter((x) => x.lang === t.lang && x !== t);
  const body = `    <article class="doc">
      <p class="crumb"><a href="${up[0]}">${up[1]}</a></p>
      <h1>${esc(t.head)}</h1>
      <p class="under">${bn ? 'হালনাগাদ' : 'Updated'}: <time datetime="${t.updated}">${day(t.updated, bn)}</time></p>
      <p class="lead">${rich(t.lead)}</p>
${t.sections.map(([h, ...rest]) => `      <h2>${esc(h)}</h2>\n${rest.map((x) => `      ${part(x)}`).join('\n')}`).join('\n')}
      ${cta(t.cta, bn)}
      <nav class="pn" aria-label="${bn ? 'আরও পাতা' : 'More pages'}">${rest.map((x) => `<a href="${x.url}">${esc(x.short)}</a>`).join('')}<a href="${up[0]}">${up[1]}</a></nav>
    </article>`;
  const en = bn ? twin : t, bengali = bn ? t : twin;
  return shell({ lang: t.lang, title: t.title, desc: t.desc, url: t.url, alt: pair(en.url, bengali.url), other: twin.url, body, ld: { '@context': 'https://schema.org', '@graph': [
    { '@type': 'Article', headline: t.title, description: t.desc, url: SITE + t.url, mainEntityOfPage: SITE + t.url, inLanguage: t.lang, isAccessibleForFree: true, image: `${SITE}/og.png`, datePublished: t.updated, dateModified: t.updated, author: AUTHOR, isPartOf: { '@id': `${SITE}/#site` } },
    { '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: words(q), acceptedAnswer: { '@type': 'Answer', text: words(a) } })) },
    crumbs([...home(bn), [t.short, t.url]])] } });
}
/** Text only, for structured data. */
function words(s) { return plain(s).replace(/\[([^\]]+)\]\([^)]*\)/g, '$1'); }
const BN_NUM = (n) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
const bnGrammar = shell({ lang: 'bn', title: 'জার্মান A1 ব্যাকরণ বাংলায়: ১২ অধ্যায়ের সহজ সারাংশ | Netzwerk A1', url: '/bn/grammar/', type: 'website', alt: pair('/guide/', '/bn/grammar/'), other: '/guide/',
  desc: 'জার্মান A1-এর ব্যাকরণ সহজ বাংলায়: der, die, das, Akkusativ, Dativ, Modalverben, Perfekt ও বাক্যের গঠন। Netzwerk neu A1-এর ১২টি অধ্যায় ধরে, উদাহরণ ও সাধারণ ভুলসহ।',
  body: `    <article class="doc">
      <p class="crumb"><a href="/bn/">Netzwerk A1</a></p>
      <h1>জার্মান A1 ব্যাকরণ, বাংলায়</h1>
      <p class="lead"><i lang="de">Netzwerk neu A1</i>-এর বারোটি অধ্যায়ের ব্যাকরণ এক পাতায়। প্রতিটি অধ্যায়ে মূল নিয়ম, দৈনন্দিন কিছু বাক্য অর্থসহ, আর যে ভুলগুলো আমরা সবচেয়ে বেশি করি।</p>
      <ul class="gd-list short">${GUIDES.map((x) => `<li><a href="#k${x.ch}"><b>অধ্যায় ${BN_NUM(x.ch)}</b><span>${esc(BN_GRAMMAR[x.ch][0])}</span></a></li>`).join('')}</ul>
${GUIDES.map((x) => `      <section id="k${x.ch}">
      <h2>অধ্যায় ${BN_NUM(x.ch)}: ${esc(BN_GRAMMAR[x.ch][0])}</h2>
      <p>${rich(x.bn)}</p>
      <div class="tbl"><table><thead><tr><th scope="col">জার্মান</th><th scope="col">বাংলা</th></tr></thead><tbody>${BN_GRAMMAR[x.ch][1].map(([d, b]) => `<tr><td lang="de">${esc(d)}</td><td>${esc(b)}</td></tr>`).join('')}</tbody></table></div>
      <div class="tbl"><table class="wrong"><thead><tr><th scope="col">ভুল</th><th scope="col">সঠিক</th></tr></thead><tbody>${x.mistakes.map(([a, b]) => `<tr><td lang="de"><s>${esc(a)}</s></td><td lang="de"><b>${esc(b)}</b></td></tr>`).join('')}</tbody></table></div>
      <p><a href="${url(x)}" hreflang="en">পুরো নিয়ম, টেবিল ও ছোট পরীক্ষা (ইংরেজিতে)</a></p>
      </section>`).join('\n')}
      <h2>পরীক্ষা ও পড়ার পরিকল্পনা</h2>
      ${more('bn')}
      ${cta(['নিয়মগুলো অনুশীলন করুন', 'প্রতিটি অধ্যায়ের শব্দ, ছোট পরীক্ষা, শোনার অনুশীলন আর নিজের ভুলের খাতা। বিনামূল্যে।'], true)}
    </article>`,
  ld: { '@context': 'https://schema.org', '@graph': [{ '@type': ['CollectionPage', 'LearningResource'], name: 'জার্মান A1 ব্যাকরণ, বাংলায়', url: `${SITE}/bn/grammar/`, inLanguage: 'bn', isAccessibleForFree: true, educationalLevel: 'A1', learningResourceType: 'Grammar guide', author: AUTHOR, isPartOf: { '@id': `${SITE}/#site` } }, crumbs(home(true))] } });

const bengali = shell({ lang: 'bn', cls: 'landing', type: 'website', title: 'বাংলায় জার্মান A1 শিখুন: Netzwerk A1-এর তিন বই এক জায়গায়', url: '/bn/', alt: ALT,
  desc: 'Netzwerk neu A1 দিয়ে বাংলায় জার্মান শিখুন: Kursbuch-এর শব্দের অর্থ, Übungsbuch-এর উত্তর যাচাই, ১,৯৭৬টি শব্দের বাংলা অর্থ ও উচ্চারণ, পরীক্ষা ও প্রতিদিনের পরিকল্পনা। বিনামূল্যে।',
  body: `    <div class="lp">\n${read('content/bn.html').trimEnd().replace('<!--guides-->', () => `${list(true)}\n      <p class="lp-more"><a href="/bn/grammar/">সব নিয়ম এক পাতায়, বাংলায়</a></p>\n      ${more('bn')}`).replace('<!--faq-->', () => BN_FAQ.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('\n      '))}\n    </div>`,
  ld: { '@context': 'https://schema.org', '@graph': [{ '@type': 'WebPage', name: 'বাংলায় জার্মান A1 শিখুন', url: `${SITE}/bn/`, inLanguage: 'bn', isPartOf: { '@id': `${SITE}/#site` }, about: { '@id': `${SITE}/#app` } }, { '@type': 'FAQPage', mainEntity: BN_FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }] } });

const missing = shell({ title: 'Page not found | Netzwerk A1', noindex: true, body: `    <article class="doc">
      <h1>This page does not exist.</h1>
      <p class="lead">The address may be old or mistyped. <span lang="de">Kein Problem.</span></p>
      <p><a class="btn" href="/">Go to the start page</a> <a class="btn soft" href="/guide/">Grammar guides</a></p>
    </article>` });

const privacy = shell({ title: 'Privacy | Netzwerk A1', url: '/privacy.html', type: 'website', desc: 'What Netzwerk A1 stores about you, what stays in your browser, which services are involved and how to have your data deleted.',
  body: `    <article class="doc">\n      <h1>Privacy</h1>\n      ${read('content/privacy.html').trimEnd()}\n    </article>` });

const TODAY = process.env.PAGES_DATE || new Date().toISOString().slice(0, 10);
const old = fs.existsSync(path.join(ROOT, 'public/sitemap.xml')) ? read('public/sitemap.xml') : '';
const out = new Map([['guide/index.html', guides], ...GUIDES.map((g, i) => [`guide/${g.slug}/index.html`, guide(g, i)]), ['bn/index.html', bengali], ['bn/grammar/index.html', bnGrammar], ...TOPICS.map((t) => [`${t.url.slice(1)}index.html`, topic(t)]), ['404.html', missing], ['privacy.html', privacy],
  ['robots.txt', `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap.xml\n`]]);
/** Keeps the date of a page that did not change, so the sitemap stays honest. */
const stamp = (u, file) => { const same = !file || (fs.existsSync(path.join(ROOT, 'public', file)) && read(`public/${file}`) === out.get(file)); return (same && old.match(new RegExp(`<loc>${SITE}${u}</loc><lastmod>([^<]+)`))?.[1]) || TODAY; };
const pages = [['/', null], ['/bn/', 'bn/index.html'], ['/bn/grammar/', 'bn/grammar/index.html'], ['/guide/', 'guide/index.html'], ...TOPICS.map((t) => [t.url, `${t.url.slice(1)}index.html`]), ...GUIDES.map((g) => [url(g), `guide/${g.slug}/index.html`]), ['/privacy.html', 'privacy.html']];
out.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(([u, f]) => `  <url><loc>${SITE}${u}</loc><lastmod>${stamp(u, f)}</lastmod></url>`).join('\n')}\n</urlset>\n`);

// "--check" only compares, for the test that keeps content/ and public/ in step.
const check = process.argv.includes('--check'), stale = [];
for (const [f, text] of out) {
  const to = path.join(ROOT, 'public', f), have = fs.existsSync(to) ? read(`public/${f}`) : null;
  if (have !== null && have.replace(/\r\n/g, '\n') === text.replace(/\r\n/g, '\n')) continue; // Windows line endings do not count as a change
  if (check) { stale.push(f); continue; }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, text);
}
if (stale.length) { console.error(`Out of date, run "npm run pages": ${stale.join(', ')}`); process.exit(1); }
if (!check) { const long = GUIDES.filter((g) => plain(g.desc).length > 170 || plain(g.desc).length < 110).map((g) => `${g.ch}: ${g.desc.length}`); console.log(`${out.size} files ready.`, long.length ? `Description length: ${long.join(', ')}` : ''); }
