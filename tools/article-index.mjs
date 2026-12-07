import fs from 'node:fs';

const groups = new Map([
  ['watch-notes', '観戦メモ'],
  ['data', 'Player Lens・データ'],
  ['game-view', '試合の見方'],
  ['teams-stadiums', '12球団・球場'],
  ['watch-home', '中継・配信'],
  ['watch-gear', '観戦グッズ・おすすめ'],
  ['watch-guide', '観戦準備・特集']
]);

const tagNames = {
  giants: '巨人戦', series: '3連戦', 'player-usage': '選手・起用', other: '他球団',
  'monthly-review': '月間振り返り', 'giants-ob': '巨人OB', farm: 'ファーム',
  'season-review': 'シーズン振り返り', npb: 'NPB', 'climax-series': 'クライマックスシリーズ',
  milestone: '記録', 'season-preview': 'シーズン展望', 'baseball-game': '野球ゲーム',
  tactics: '采配', 'fa-protect': 'FA・プロテクト', 'active-draft': '現役ドラフト'
};

function escape(value) {
  return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function groupOf(item) {
  if (item.group === 'recommendations') return 'watch-gear';
  if (item.group === 'site') return 'watch-guide';
  if (!groups.has(item.group)) throw new Error(`記事一覧のカテゴリーが不明です: ${item.path}`);
  return item.group;
}

function card(item) {
  const group = groupOf(item);
  const labels = new Set([groups.get(group), item.category, ...(item.badges || []),
    ...(item.tags || []).map(tag => tagNames[tag] || tag)].filter(Boolean));
  const search = [item.title, item.listTitle, item.description, item.listDescription,
    ...labels, ...(item.tags || []), ...(item.keywords || [])].filter(Boolean).join(' ');
  const date = value => `<time datetime="${escape(value)}">${escape(value)}</time>`;
  const published = item.published ? `公開 ${date(item.published)}` : '公開日未設定';
  const updated = item.updated && item.updated !== item.published ? ` ／ 更新 ${date(item.updated)}` : '';
  return `<article class="article-card compact" data-group="${group}" data-search="${escape(search)}">
<div class="badge-list">${[...labels].map(label => `<span class="badge">${escape(label)}</span>`).join('')}</div>
<h3><a href="${escape(item.path)}">${escape(item.listTitle || item.title)}</a></h3>
<p>${escape(item.listDescription || item.description)}</p>
<p class="microcopy">${published}${updated}</p>
</article>`;
}

export function updateArticleIndex(articles) {
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(new Date());
  const items = articles.filter(item => item.type !== 'tool' && !item.draft &&
    (!item.status || item.status === 'published') && (!item.published || item.published <= today))
    .sort((a, b) => (b.published || '').localeCompare(a.published || '') || a.path.localeCompare(b.path, 'en'));
  const filters = [['all', 'すべて'], ...groups].map(([id, label]) => {
    const count = id === 'all' ? items.length : items.filter(item => groupOf(item) === id).length;
    return `<button type="button" id="${id}" data-filter="${id}" aria-pressed="${id === 'all'}">${label}（${count}）</button>`;
  });
  const content = `<!-- AUTO:ARTICLE_GROUPS:START -->
<div class="watch-note-filter" role="group" aria-label="カテゴリー絞り込み" data-index-controls hidden>
${filters.join('\n')}
</div>
<h2 id="index-results" tabindex="-1">新着順の記事一覧</h2>
<p class="watch-note-filter-status" id="index-count" role="status">全${items.length}件を表示しています。</p>
<div class="category-article-grid" id="index-cards">
${items.map(card).join('\n')}
</div>
<!-- AUTO:ARTICLE_GROUPS:END -->`;
  const file = new URL('../articles/index.html', import.meta.url);
  const html = fs.readFileSync(file, 'utf8');
  const block = /<!-- AUTO:ARTICLE_GROUPS:START -->[\s\S]*?<!-- AUTO:ARTICLE_GROUPS:END -->/;
  if (!block.test(html)) throw new Error('記事一覧の生成マーカーがありません。');
  fs.writeFileSync(file, html.replace(block, () => content));
}
