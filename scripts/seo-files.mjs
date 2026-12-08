// sitemap.xml (ru + kk с hreflang) и llms.txt для сборки хостинга. Запуск: node scripts/seo-files.mjs dist https://vernissage.kz
// Берёт только страницы, которые есть в dist и не закрыты noindex; тексты для llms.txt — из title/description самих страниц.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { PAGES } from '../src/i18n/pages.mjs';

const [dist = 'dist', site = 'https://vernissage.kz'] = process.argv.slice(2);
const base = site.replace(/\/$/, '');
const html = (p) => { const f = `${dist}/${p}index.html`; return existsSync(f) ? readFileSync(f, 'utf8') : null; };
const meta = (h, re) => (h.match(re)?.[1] ?? '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').trim();
const indexable = (h) => h && !/<meta name="robots" content="[^"]*noindex/i.test(h);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const today = new Date().toISOString().slice(0, 10);

// /quiz/ — страница для встраивания квиза, в карту сайта не входит
const ru = [...PAGES, 'privacy/'].filter((p) => p !== 'quiz/' && indexable(html(p)));
const urls = [];
for (const p of ru) {
  const kk = PAGES.includes(p) && indexable(html(`kk/${p}`)) ? `kk/${p}` : null;
  const alt = kk ? [`ru|${p}`, `kk|${kk}`, `x-default|${p}`] : [];
  for (const own of kk ? [p, kk] : [p]) {
    const links = alt.map((a) => { const [l, q] = a.split('|'); return `\n    <xhtml:link rel="alternate" hreflang="${l}" href="${esc(base + '/' + q)}"/>`; }).join('');
    urls.push(`  <url>\n    <loc>${esc(base + '/' + own)}</loc>\n    <lastmod>${today}</lastmod>${links}\n  </url>`);
  }
}
writeFileSync(`${dist}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`);

const home = html('') ?? '';
const desc = (h) => meta(h, /<meta name="description" content="([^"]*)"/);
const title = (h) => meta(h, /<title>([^<]*)<\/title>/);
const lines = [`# VERNISSAGE`, '', `> ${desc(home)}`, '', '## Страницы', ''];
for (const p of ru) { const h = html(p); lines.push(`- [${title(h)}](${base}/${p}): ${desc(h)}`); }
const kkPages = ru.filter((p) => PAGES.includes(p) && indexable(html(`kk/${p}`)));
if (kkPages.length) { lines.push('', '## Қазақша', ''); for (const p of kkPages) { const h = html(`kk/${p}`); lines.push(`- [${title(h)}](${base}/kk/${p}): ${desc(h)}`); } }
lines.push('', '## Контакты', '', `- Сайт: ${base}/`, '- Стоимость рассчитывает менеджер после бесплатного замера; цены на сайте не публикуются.', '');
const ld = home.match(/<script type="application\/ld\+json">(.*?)<\/script>/s);
if (ld) { try { const j = JSON.parse(ld[1]); lines.splice(lines.length - 1, 0, `- Телефон: ${j.telephone}`, `- Адрес: ${j.address?.addressLocality}, ${j.address?.streetAddress}`, ...(j.openingHours ? [`- Часы работы: ${j.openingHours.join(', ')}`] : [])); } catch {} }
writeFileSync(`${dist}/llms.txt`, lines.join('\n'));
console.log(`seo: sitemap.xml ${urls.length} адресов, llms.txt ${lines.length} строк`);
