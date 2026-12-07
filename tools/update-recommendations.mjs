import { updateArticleIndex } from './article-index.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RECOMMENDATIONS_PATH = path.join(ROOT, 'data', 'recommendations.json');
const ARTICLES_DATA_PATH = path.join(ROOT, 'data', 'articles.json');
const SITEMAP_PATH = path.join(ROOT, 'sitemap.xml');
const SITE_URL = 'https://pro-baseball-watch-guide.com';

function validateRecommendationData(data) {
  if (!data || !Array.isArray(data.articles)) {
    throw new Error('data/recommendations.json の articles が配列ではありません。');
  }
  const paths = new Set();
  for (const item of data.articles) {
    for (const key of ['path', 'source', 'title', 'published']) {
      if (!item[key]) throw new Error(`${item.path || '不明'}: ${key} がありません。`);
    }
    if (!item.path.startsWith('/articles/')) {
      throw new Error(`${item.path}: おすすめ記事は /articles/ 配下にしてください。`);
    }
    if (paths.has(item.path)) throw new Error(`おすすめ記事のURL重複: ${item.path}`);
    paths.add(item.path);
    if (!fs.existsSync(path.join(ROOT, item.source))) {
      throw new Error(`おすすめ記事の元ページがありません: ${item.source}`);
    }
  }
}

function normalizeItem(item) {
  return {
    type: item.type || 'recommendation',
    path: item.path,
    source: item.source,
    slug: item.slug || item.path.split('/').filter(Boolean).pop(),
    title: item.title,
    listTitle: item.listTitle || item.title,
    description: item.description || item.listDescription || '',
    listDescription: item.listDescription || item.description || '',
    category: item.category || '観戦グッズ・おすすめ',
    group: 'recommendations',
    published: item.published,
    updated: item.updated || item.published,
    keywords: Array.isArray(item.keywords) ? item.keywords : [],
    tags: Array.isArray(item.tags) ? item.tags : [],
    badges: Array.isArray(item.badges) && item.badges.length ? item.badges : ['観戦グッズ'],
    search: item.search !== false,
    sitemap: item.sitemap !== false,
    order: item.order ?? 999
  };
}

function mergeIntoArticleData(recommendations) {
  const data = JSON.parse(fs.readFileSync(ARTICLES_DATA_PATH, 'utf8'));
  if (!Array.isArray(data.articles)) throw new Error('data/articles.json の articles が配列ではありません。');

  const previousRecommendationPaths = data.articles
    .filter(item => item.group === 'recommendations' || item.type === 'recommendation')
    .map(item => item.path)
    .filter(Boolean);
  const base = data.articles.filter(item => item.group !== 'recommendations' && item.type !== 'recommendation');
  data.articles = [...base, ...recommendations];
  data.updated = data.articles.reduce(
    (latest, item) => (item.updated || item.published || '') > latest ? (item.updated || item.published) : latest,
    data.updated || ''
  );
  fs.writeFileSync(ARTICLES_DATA_PATH, JSON.stringify(data, null, 2) + '\n', 'utf8');
  return { articles: data.articles, previousRecommendationPaths };
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function updateSitemap(items, previousPaths = []) {
  let xml = fs.readFileSync(SITEMAP_PATH, 'utf8');
  const pathsToRemove = new Set([
    ...previousPaths,
    ...items.map(item => item.path)
  ].filter(Boolean));
  for (const itemPath of pathsToRemove) {
    const loc = `${SITE_URL}${itemPath}`;
    const pattern = new RegExp(`\\s*<url><loc>${escapeRegExp(loc)}</loc><lastmod>[^<]*</lastmod></url>\\s*`, 'g');
    xml = xml.replace(pattern, '\n');
  }

  const entries = items
    .filter(item => item.sitemap !== false)
    .map(item => `  <url><loc>${SITE_URL}${item.path}</loc><lastmod>${item.updated || item.published}</lastmod></url>`)
    .join('\n');

  if (!xml.includes('</urlset>')) throw new Error('sitemap.xml の </urlset> が見つかりません。');
  xml = xml.replace('</urlset>', `${entries ? entries + '\n' : ''}</urlset>`);
  xml = xml.replace(/\n{3,}/g, '\n\n');
  fs.writeFileSync(SITEMAP_PATH, xml, 'utf8');
}

if (!fs.existsSync(RECOMMENDATIONS_PATH)) {
  console.log('data/recommendations.json がないため、おすすめ記事更新をスキップしました。');
  process.exit(0);
}

const source = JSON.parse(fs.readFileSync(RECOMMENDATIONS_PATH, 'utf8'));
validateRecommendationData(source);
const recommendations = source.articles.filter(item => !item.draft && (!item.status || item.status === 'published')).map(normalizeItem);
const { articles, previousRecommendationPaths } = mergeIntoArticleData(recommendations);
updateArticleIndex(articles);
updateSitemap(recommendations, previousRecommendationPaths);
console.log(`おすすめ記事 ${recommendations.length}件を記事検索・記事一覧・サイトマップへ反映しました。`);
