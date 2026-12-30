// Tells Bing and the other search engines behind IndexNow which pages exist. Run "npm run indexnow" once after publishing new pages.
// The key is not a secret: the file public/<key>.txt only proves that the sender may speak for this site. Google does not take part;
// there the sitemap is entered in Search Console. "--dry" only shows what would be sent.
import fs from 'node:fs';

const KEY = '9afe39ef49fa41f15eca94e6630874aa', ROOT = new URL('../public/', import.meta.url);
const urlList = [...fs.readFileSync(new URL('sitemap.xml', ROOT), 'utf8').matchAll(/<loc>([^<]+)/g)].map((m) => m[1]), site = new URL(urlList[0]);
if (process.argv.includes('--dry')) { console.log(urlList.join('\n')); process.exit(0); }
const live = await fetch(new URL(`/${KEY}.txt`, site));
if (!live.ok || (await live.text()).trim() !== KEY) { console.error('The key file is not on the live site yet. Publish first.'); process.exit(1); }
const r = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host: site.host, key: KEY, urlList }) });
console.log(r.ok ? `${urlList.length} addresses sent.` : `Not accepted: ${r.status}`); process.exitCode = r.ok ? 0 : 1;
