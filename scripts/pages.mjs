// Builds the public pages that search engines read: grammar guides, the Bengali start page, 404, robots.txt and sitemap.xml.
// Run "npm run pages" after changing content/ or the footer in public/index.html. The results are committed, so hosting needs no extra step.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GUIDES } from '../content/guides.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), SITE = 'https://netzwerk-a1-practice.vercel.app';
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** {German} becomes German text, **x** becomes bold. */
const rich = (s) => esc(s).replace(/\{([^}]*)\}/g, (_, g) => `<span class="de" lang="de">${g}</span>`).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
const plain = (s) => s.replace(/[{}*]/g, '');

const index = read('public/index.html');
const footer = index.match(/ {2}<footer class="site-foot"[\s\S]*?<\/footer>\n/)[0];
const icons = index.match(/ {2}<link rel="icon"[\s\S]*?(?= {2}<link rel="preconnect")/)[0];
const fonts = index.match(/ {2}<link rel="preconnect"[\s\S]*?display=swap">\n/)[0];
const mark = index.match(/<svg class="mark"[\s\S]*?<\/svg>/)[0];

function shell({ lang = 'en', title, desc, url, alt = '', ld, body, type = 'article', cls = 'doc-page', noindex = false }) {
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
${alt}  <meta property="og:type" content="${type}">
  <meta property="og:site_name" content="Netzwerk A1">
  <meta property="og:url" content="${SITE}${url}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:image" content="${SITE}/og.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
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
    <nav class="top-right top-links" aria-label="${bn ? 'প্রধান' : 'Main'}"><a href="/guide/"${bn ? ' hreflang="en" lang="en"' : ''}>${bn ? 'Grammar guides' : 'Guides'}</a><a href="${bn ? '/' : '/bn/'}" lang="${bn ? 'en' : 'bn'}" hreflang="${bn ? 'en' : 'bn'}">${bn ? 'English' : 'বাংলা'}</a><a class="btn small" href="/">${bn ? 'শুরু করুন' : 'Start learning'}</a></nav>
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
    { '@type': ['Article', 'LearningResource'], headline: g.title, description: g.desc, url: SITE + url(g), inLanguage: 'en', isAccessibleForFree: true, educationalLevel: 'A1', teaches: g.short, learningResourceType: 'Grammar guide', image: `${SITE}/og.png`, author: { '@type': 'Person', name: 'Sami Islam', url: 'https://github.com/sami12344' }, isPartOf: { '@id': `${SITE}/#site` } },
    crumbs([['Netzwerk A1', '/'], ['Grammar guides', '/guide/'], [`Kapitel ${g.ch}`, url(g)]])] } });
}
const list = (bn) => `<ul class="gd-list">${GUIDES.map((g) => `<li><a href="${url(g)}"${bn ? ' hreflang="en"' : ''}><b>Kapitel ${g.ch}</b><span${bn ? ' lang="en"' : ''}>${esc(g.short)}</span></a></li>`).join('')}</ul>`;
const guides = shell({ title: 'German A1 grammar, chapter by chapter | Netzwerk A1', url: '/guide/', type: 'website',
  desc: 'Twelve short German A1 grammar guides that follow the chapters of Netzwerk neu A1: clear tables, own examples, common mistakes and a quick check. In English with Bengali notes.',
  body: `    <article class="doc wide">
      <h1>German A1 grammar, chapter by chapter</h1>
      <p class="lead">Twelve short guides in the order of <i lang="de">Netzwerk neu A1</i>. Each one has clear tables, everyday examples, the mistakes learners really make and a quick check at the end. Every guide has a summary in Bengali.</p>
      ${list(false)}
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
const ALT = `  <link rel="alternate" hreflang="en" href="${SITE}/">\n  <link rel="alternate" hreflang="bn" href="${SITE}/bn/">\n  <link rel="alternate" hreflang="x-default" href="${SITE}/">\n`;
const bengali = shell({ lang: 'bn', cls: 'landing', type: 'website', title: 'বাংলায় জার্মান A1 শিখুন: Netzwerk A1-এর তিন বই এক জায়গায়', url: '/bn/', alt: ALT,
  desc: 'Netzwerk neu A1 দিয়ে বাংলায় জার্মান শিখুন: Kursbuch-এর শব্দের অর্থ, Übungsbuch-এর উত্তর যাচাই, ১,৯৭৬টি শব্দের বাংলা অর্থ ও উচ্চারণ, পরীক্ষা ও প্রতিদিনের পরিকল্পনা। বিনামূল্যে।',
  body: `    <div class="lp">\n${read('content/bn.html').trimEnd().replace('<!--guides-->', () => list(true)).replace('<!--faq-->', () => BN_FAQ.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('\n      '))}\n    </div>`,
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
const out = new Map([['guide/index.html', guides], ...GUIDES.map((g, i) => [`guide/${g.slug}/index.html`, guide(g, i)]), ['bn/index.html', bengali], ['404.html', missing], ['privacy.html', privacy],
  ['robots.txt', `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap.xml\n`]]);
/** Keeps the date of a page that did not change, so the sitemap stays honest. */
const stamp = (u, file) => { const same = !file || (fs.existsSync(path.join(ROOT, 'public', file)) && read(`public/${file}`) === out.get(file)); return (same && old.match(new RegExp(`<loc>${SITE}${u}</loc><lastmod>([^<]+)`))?.[1]) || TODAY; };
const pages = [['/', null], ['/bn/', 'bn/index.html'], ['/guide/', 'guide/index.html'], ...GUIDES.map((g) => [url(g), `guide/${g.slug}/index.html`]), ['/privacy.html', 'privacy.html']];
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
