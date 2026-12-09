#!/usr/bin/env bash
# Сборка VERNISSAGE для vernissage.kz на Tilda (Personal): страницы — блоки T123 (dist/tilda/), файлы сайта — с Vercel.
# На Vercel эту сборку запускает vercel.json ветки; постоянный адрес файлов VN_ASSET_ORIGIN закрепляется за сборкой
# (alias vernissage-kz.vercel.app), поэтому вставленные в Tilda блоки не ломаются при следующих сборках ветки.
# public/_assets/ — файлы уже вставленных в Tilda блоков, которых нет в новой сборке (до замены блоков в Tilda).
#   VN_ASSET_ORIGIN             адрес файлов сайта, по умолчанию https://vernissage-kz.vercel.app
#   PUBLIC_VN_CONFIGURATOR_URL  EASY 3.0, по умолчанию https://vernissage-3d.vercel.app/
set -euo pipefail
cd "$(dirname "$0")/.."
export VN_SITE_URL=https://vernissage.kz
export PUBLIC_VN_NOINDEX=0
export PUBLIC_VN_CONFIGURATOR_URL="${PUBLIC_VN_CONFIGURATOR_URL:-https://vernissage-3d.vercel.app/}"
export VN_ASSET_ORIGIN="${VN_ASSET_ORIGIN:-https://vernissage-kz.vercel.app}"
export VN_BUILD="$( (git rev-parse --short HEAD 2>/dev/null) || echo "${VERCEL_GIT_COMMIT_SHA:-local}" | cut -c1-7)"
rm -rf dist && npx astro build
rm -rf dist/lab dist/diag dist/legacy dist/cs dist/cine dist/media
node scripts/tilda-blocks.mjs dist "$VN_ASSET_ORIGIN"
# на Vercel остаются только файлы: страницы живут на Tilda (без дублей вне vernissage.kz)
find dist -name '*.html' -not -path 'dist/tilda/*' -delete
find dist -type d -empty -delete
rm -f dist/sitemap.xml dist/llms.txt dist/robots.txt dist/quiz-embed.js
echo "build $VN_BUILD → dist ($(du -sh dist | cut -f1)), файлы $VN_ASSET_ORIGIN, конструктор $PUBLIC_VN_CONFIGURATOR_URL"
