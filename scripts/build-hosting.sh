#!/usr/bin/env bash
# Сборка сайта VERNISSAGE для хостинга заказчика (без Vercel): каталог dist/ загружается в корень vernissage.kz.
#   VN_SITE_URL                 адрес сайта (canonical, og:url), по умолчанию https://vernissage.kz
#   PUBLIC_VN_CONFIGURATOR_URL  адрес 3D-конструктора, по умолчанию https://3d.vernissage.kz/
#   PUBLIC_VN_NOINDEX=1         для тестового адреса (запрет индексации)
set -euo pipefail
cd "$(dirname "$0")/.."
export VN_SITE_URL="${VN_SITE_URL:-https://vernissage.kz}"
export PUBLIC_VN_CONFIGURATOR_URL="${PUBLIC_VN_CONFIGURATOR_URL:-https://3d.vernissage.kz/}"
export VN_BUILD="$(git rev-parse --short HEAD 2>/dev/null || echo local)"
unset VERCEL VERCEL_URL VERCEL_PROJECT_PRODUCTION_URL VERCEL_GIT_COMMIT_SHA
rm -rf dist && npx astro build
# служебные и прежние экспериментальные страницы и их медиа на рабочий сайт не попадают
rm -rf dist/lab dist/diag dist/legacy dist/cs dist/cine dist/media
cp hosting/.htaccess dist/.htaccess
cp hosting/assets.htaccess dist/_assets/.htaccess
printf 'User-agent: *\nAllow: /\n\nSitemap: %s/sitemap.xml\n' "$VN_SITE_URL" > dist/robots.txt
node scripts/seo-files.mjs dist "$VN_SITE_URL"
[ "${PUBLIC_VN_NOINDEX:-0}" = 1 ] && printf 'User-agent: *\nDisallow: /\n' > dist/robots.txt
echo "build $VN_BUILD → dist ($(du -sh dist | cut -f1)), сайт $VN_SITE_URL, конструктор $PUBLIC_VN_CONFIGURATOR_URL"
