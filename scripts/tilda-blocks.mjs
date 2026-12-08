// Блоки Tilda T123 для сайта на vernissage.kz (тариф Personal): готовая разметка каждой страницы, стили, скрипты и файлы —
// с постоянного адреса на Vercel (VN_ASSET_ORIGIN). Запуск: node scripts/tilda-blocks.mjs dist https://vernissage-kz.vercel.app
// Результат в dist/tilda/:
//   <адрес>.t123.html — содержимое блока T123 (вставить целиком);
//   <адрес>.head.html — «HTML-код для вставки внутрь HEAD» в настройках страницы (hreflang, robots);
//   pages.json        — адрес, заголовок и описание каждой страницы для настроек Tilda.
// Tilda сама ставит canonical (адрес без слеша в конце), favicon, og:url и подключает свои стили и скрипты.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { PAGES } from '../src/i18n/pages.mjs';

const [dist = 'dist', originArg] = process.argv.slice(2);
const ORIGIN = (originArg || process.env.VN_ASSET_ORIGIN || '').replace(/\/$/, '');
if (!/^https:\/\/[\w.-]+$/.test(ORIGIN)) throw new Error('VN_ASSET_ORIGIN: нужен адрес https://…');
const SITE = 'https://vernissage.kz';
const BUILD = process.env.VN_BUILD || 'local';

// страницы на Tilda: /quiz/ не нужна (квиз встроен в каждую страницу), политика конфиденциальности уже есть на Tilda (/privacy)
const ROUTES = PAGES.filter((p) => p !== 'quiz/');
const all = [...ROUTES, ...ROUTES.map((p) => 'kk/' + p)];
const tildaPath = (p) => '/' + p.replace(/\/$/, ''); // '' → '/', 'kk/create-3d/' → '/kk/create-3d'
const pageRoutes = new Set([...all, 'privacy/', 'quiz/', 'kk/quiz/'].map((p) => '/' + p));

// файлы сборки в корне dist, которые не являются страницами: _assets, journey, brand …
const fileRoots = readdirSync(dist, { withFileTypes: true })
  .filter((d) => !(d.isDirectory() && (existsSync(`${dist}/${d.name}/index.html`) || d.name === 'kk' || d.name === 'portfolio' || d.name === 'tilda')) && d.name !== 'index.html')
  .map((d) => d.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
const fileRe = new RegExp(`(^|["'(,\\s;=])/((?:${fileRoots.join('|')})(?:[/?#"'\\s),&]|$))`, 'g');

/** корневые адреса файлов → постоянный адрес на Vercel; адреса страниц → адреса Tilda без слеша в конце */
function rewrite(s) {
  s = s.replace(fileRe, (_, pre, rest) => `${pre}${ORIGIN}/${rest}`);
  s = s.replace(/(\shref=")(\/[\w/-]*\/)((?:[?#][^"]*)?")/g, (m, a, path, tail) => (pageRoutes.has(path) && path !== '/' ? a + path.replace(/\/$/, '') + tail : m));
  return s;
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const out = `${dist}/tilda`;
mkdirSync(out, { recursive: true });
const pages = [];

for (const p of all) {
  const file = `${dist}/${p}index.html`;
  if (!existsSync(file)) continue;
  const html = readFileSync(file, 'utf8');
  const htmlTag = html.match(/<html([^>]*)>/)[1];
  const attr = (n) => htmlTag.match(new RegExp(`\\s${n}="([^"]*)"`))?.[1];
  const lang = attr('lang') || 'ru';
  const head = html.match(/<head>([\s\S]*?)<\/head>/)[1];
  const body = html.match(/<body[^>]*>([\s\S]*)<\/body>/)[1];
  // Astro иногда выводит скрипт страницы после </html> (браузер переносит его в body) — его тоже берём
  const after = html.slice(html.lastIndexOf('</body>') + 7).match(/<script[\s\S]*?<\/script>/g) ?? [];
  const meta = (re) => unesc(head.match(re)?.[1] ?? '');
  const title = unesc(head.match(/<title>([^<]*)<\/title>/)?.[1] ?? '');
  const description = meta(/<meta name="description" content="([^"]*)"/);
  const noindex = /<meta name="robots" content="[^"]*noindex/.test(head);
  const alternates = [...head.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)]
    .map(([, l, u]) => [l, SITE + tildaPath(new URL(u).pathname.replace(/^\//, ''))]);
  const altLinks = alternates.map(([l, u]) => `<link rel="alternate" hreflang="${l}" href="${u}">`).join('\n');

  // из <head> в блок переносится только то, что нужно для работы: шрифты, стили, ранние скрипты, JSON-LD
  const keep = [...head.matchAll(/<link rel="(?:preload|stylesheet|preconnect)"[^>]*>|<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g)].map((m) => m[0]);
  // атрибуты <html> страницы: язык, тема, классы (Tilda задаёт свой <html lang="ru">); ставятся до остальных скриптов
  const cls = attr('class'), theme = attr('data-theme');
  const boot = `<script>(function(d){d.lang=${JSON.stringify(lang)};${cls ? `d.classList.add(${cls.split(/\s+/).map((c) => JSON.stringify(c)).join(',')});` : ''}${theme ? `d.setAttribute('data-theme',${JSON.stringify(theme)});` : ''}})(document.documentElement)</script>`;
  const block = [
    `<!-- VERNISSAGE · ${tildaPath(p)} · сборка ${BUILD} · блок T123 целиком, без правок -->`,
    boot,
    altLinks, // для переключателя языка; для поисковиков те же ссылки — в HEAD страницы
    ...keep.map(rewrite),
    `<div class="vn-page" lang="${lang}">`,
    rewrite(body.trim()),
    ...after.map(rewrite),
    '</div>',
    // страница выносится из #allrecords: общие стили Tilda (#allrecords a, ul, ol …) и её обработчики ссылок к ней не применяются;
    // скрипт выполняется сразу после разметки, до модулей сайта
    `<script>(function(p){var r=document.getElementById('allrecords');p&&r&&r.parentNode.insertBefore(p,r)})(document.currentScript.previousElementSibling)</script>`,
  ].join('\n');
  const name = p === '' ? 'index' : p.replace(/\/$/, '').replace(/\//g, '_');
  writeFileSync(`${out}/${name}.t123.html`, block + '\n');
  const headCode = [altLinks, noindex ? '<meta name="robots" content="noindex">' : ''].filter(Boolean).join('\n');
  writeFileSync(`${out}/${name}.head.html`, headCode + '\n');
  pages.push({ file: name, address: tildaPath(p), lang, title, description, noindex, bytes: Buffer.byteLength(block), chars: block.length });
}
writeFileSync(`${out}/pages.json`, JSON.stringify({ build: BUILD, origin: ORIGIN, pages }, null, 2) + '\n');
for (const x of pages) console.log(`tilda: ${x.address.padEnd(28)} ${String(x.chars).padStart(6)} символов${x.noindex ? ' (noindex)' : ''}`);
const leftovers = pages.flatMap((x) => [...readFileSync(`${out}/${x.file}.t123.html`, 'utf8').matchAll(/(?:src|href|srcset|data-[\w-]+)="(\/(?!\/)[^"]*)"/g)].map((m) => m[1]).filter((u) => !pageRoutes.has(u.replace(/[?#].*/, '')) && !/^\/[\w/-]*$/.test(u.replace(/[?#].*/, '')) ));
if (leftovers.length) { console.error('tilda: корневые адреса файлов остались:', [...new Set(leftovers)].slice(0, 10)); process.exit(1); }
