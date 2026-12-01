/* 巨人の今（/giants/）向け Player Lens 既存データ自動連動スクリプト */
(function () {
  var root = document.querySelector('[data-giants-snapshot]');
  if (!root || !window.fetch) return;

  var DATA_BASE = '/player-lens/data/';
  var TEAM_SHORT = '巨人';
  var TEAM_PARAM = encodeURIComponent(TEAM_SHORT);

  function parseCsvLine(line) {
    var cells = [];
    var cell = '';
    var quoted = false;
    for (var i = 0; i < line.length; i += 1) {
      var ch = line[i];
      if (ch === '"') {
        if (quoted && line[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          quoted = !quoted;
        }
      } else if (ch === ',' && !quoted) {
        cells.push(cell);
        cell = '';
      } else {
        cell += ch;
      }
    }
    cells.push(cell);
    return cells;
  }

  function parseCsv(text) {
    var lines = String(text || '')
      .replace(/^\uFEFF/, '')
      .replace(/\r/g, '')
      .split('\n')
      .filter(function (line) { return line.trim() !== ''; });
    if (lines.length < 2) return [];
    var headers = parseCsvLine(lines[0]);
    return lines.slice(1).map(function (line) {
      var values = parseCsvLine(line);
      var row = {};
      headers.forEach(function (key, index) {
        row[key] = values[index] !== undefined ? values[index].trim() : '';
      });
      return row;
    });
  }

  function fetchCsv(relativePath) {
    return fetch(DATA_BASE + relativePath, { cache: 'no-cache' })
      .then(function (response) {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response.text();
      })
      .then(parseCsv);
  }

  function toNumber(value) {
    var parsed = Number(String(value || '').replace(/[^\d.-]/g, ''));
    return Number.isFinite(parsed) ? parsed : 0;
  }

  function isGiantsTeam(value) {
    var text = String(value || '').trim();
    return text === '巨人' || text.indexOf('読売') !== -1 || text.indexOf('ジャイアンツ') !== -1;
  }

  function formatRate(value) {
    var num = toNumber(value);
    if (!Number.isFinite(num)) return '-';
    return num.toFixed(3).replace(/^0(?=\.)/, '');
  }

  function formatEra(value) {
    var num = toNumber(value);
    if (!Number.isFinite(num)) return '-';
    return num.toFixed(2);
  }

  function buildPlayerUrl(type, name) {
    var params = new URLSearchParams({ type: type, team: TEAM_SHORT, name: name });
    return '/player-lens/player?' + params.toString();
  }

  function latestDate(values) {
    var cleaned = values.filter(Boolean);
    if (!cleaned.length) return '';
    cleaned.sort(function (a, b) {
      return String(b).replace(/\D/g, '').localeCompare(String(a).replace(/\D/g, ''));
    });
    return cleaned[0];
  }

  function calcRecentBatterOps(row) {
    var ab = toNumber(row['打数']);
    var hits = toNumber(row['安打']);
    var doubles = toNumber(row['二塁打']);
    var triples = toNumber(row['三塁打']);
    var hr = toNumber(row['本塁打']);
    var singles = Math.max(0, hits - doubles - triples - hr);
    var bb = toNumber(row['四球']);
    var hbp = toNumber(row['死球']);
    var sf = toNumber(row['犠飛']);
    var obpDen = ab + bb + hbp + sf;
    var obp = obpDen > 0 ? (hits + bb + hbp) / obpDen : 0;
    var slg = ab > 0 ? (singles + doubles * 2 + triples * 3 + hr * 4) / ab : 0;
    return {
      avg: ab > 0 ? hits / ab : 0,
      ops: obp + slg,
      hr: hr,
      hits: hits,
      pa: toNumber(row['打席'])
    };
  }

  function renderCard(slotName, data) {
    var card = root.querySelector('[data-snapshot-card="' + slotName + '"]');
    if (!card || !data) return;
    if (data.href) card.setAttribute('href', data.href);
    var labelEl = card.querySelector('.giants-stat-label');
    var valueEl = card.querySelector('.giants-stat-value');
    var subEl = card.querySelector('.giants-stat-sub');
    var linkEl = card.querySelector('.giants-stat-link');
    if (labelEl && data.label) labelEl.textContent = data.label;
    if (valueEl && data.value) valueEl.textContent = data.value;
    if (subEl && data.sub) subEl.textContent = data.sub;
    if (linkEl && data.linkText) linkEl.textContent = data.linkText;
  }

  function renderMeta(statsDate, txDate, txCount, isOffSeason) {
    var metaEl = document.querySelector('[data-giants-snapshot-meta]');
    if (!metaEl) return;
    var parts = [];
    if (statsDate) {
      parts.push('Player Lens連動（成績：' + statsDate + '時点）');
    }
    metaEl.textContent = '';
    if (parts.length) {
      metaEl.appendChild(document.createTextNode(parts.join('')));
    }
    if (txDate && isOffSeason) {
      if (parts.length) metaEl.appendChild(document.createTextNode(' ／ '));
      var link = document.createElement('a');
      link.href = '/player-lens/transactions?team=' + TEAM_PARAM;
      link.textContent = '入退団 ' + txDate + '更新（' + txCount + '件）';
      metaEl.appendChild(link);
    }
  }

  Promise.allSettled([
    fetchCsv('npb_standings.csv'),
    fetchCsv('2026stats_batter.csv'),
    fetchCsv('2026_batter_left_and_right_stats.csv'),
    fetchCsv('2026stats_pitcher.csv'),
    fetchCsv('recent_batter_6days.csv'),
    fetchCsv('recent_pitcher_6days.csv'),
    fetchCsv('transactions/npb_transactions_2026.csv')
  ]).then(function (results) {
    var standings = results[0].status === 'fulfilled' ? results[0].value : [];
    var batters = results[1].status === 'fulfilled' ? results[1].value : [];
    var batterSplits = results[2].status === 'fulfilled' ? results[2].value : [];
    var pitchers = results[3].status === 'fulfilled' ? results[3].value : [];
    var recentBatters = results[4].status === 'fulfilled' ? results[4].value : [];
    var recentPitchers = results[5].status === 'fulfilled' ? results[5].value : [];
    var transactions = results[6].status === 'fulfilled' ? results[6].value : [];

    var giantsStanding = standings.find(function (row) { return isGiantsTeam(row['球団']); });
    var centralFirst = standings.find(function (row) {
      return String(row['リーグ'] || '').indexOf('セ') !== -1 && String(row['順位']) === '1';
    });

    var remainingGames = giantsStanding ? toNumber(giantsStanding['残り試合']) : 0;
    var isOffSeason = !giantsStanding || remainingGames === 0;

    // カード1: 順位・勝敗
    if (giantsStanding) {
      var rank = giantsStanding['順位'];
      var wins = toNumber(giantsStanding['勝利']);
      var losses = toNumber(giantsStanding['敗戦']);
      var draws = toNumber(giantsStanding['分け']);
      var diffText = '';
      if (rank === '1') {
        diffText = 'セ首位';
      } else if (centralFirst) {
        var gb = ((toNumber(centralFirst['勝利']) - toNumber(centralFirst['敗戦'])) - (wins - losses)) / 2;
        if (gb > 0) diffText = '首位と' + (Number.isInteger(gb) ? gb : gb.toFixed(1)) + '差';
      }
      var statusNote = remainingGames > 0 ? '残り' + remainingGames + '試合' : '全' + giantsStanding['試合数'] + '試合終了';
      renderCard('standing', {
        label: remainingGames > 0 ? 'セ・リーグ順位' : '2026年 セ順位',
        value: 'セ' + rank + '位（' + wins + '勝' + losses + '敗' + draws + '分）',
        sub: [diffText, statusNote].filter(Boolean).join('・'),
        href: '/player-lens/standings?team=' + TEAM_PARAM,
        linkText: '順位・対戦実績を見る →'
      });
    }

    // カード2: チーム打撃・投手サマリー
    var gBatters = batters.filter(function (row) { return isGiantsTeam(row['チーム']); });
    var gSplits = batterSplits.filter(function (row) { return isGiantsTeam(row['球団名'] || row['チーム']); });
    var gPitchers = pitchers.filter(function (row) { return isGiantsTeam(row['チーム']); });
    if (gBatters.length || gPitchers.length) {
      var totalAb = gSplits.reduce(function (sum, row) { return sum + toNumber(row['打数']); }, 0);
      var totalHits = gSplits.reduce(function (sum, row) { return sum + toNumber(row['安打']); }, 0);
      var teamAvg = totalAb > 0 ? formatRate(totalHits / totalAb) : '-';
      var totalHr = gBatters.reduce(function (sum, row) { return sum + toNumber(row['本塁打']); }, 0);
      var totalRbi = gBatters.reduce(function (sum, row) { return sum + toNumber(row['打点']); }, 0);
      var totalOuts = gPitchers.reduce(function (sum, row) { return sum + toNumber(row['投球回(アウト)']); }, 0);
      var totalEr = gPitchers.reduce(function (sum, row) { return sum + toNumber(row['自責点']); }, 0);
      var teamEra = totalOuts > 0 ? formatEra((totalEr * 27) / totalOuts) : '-';
      renderCard('team', {
        label: 'チーム打撃・投手',
        value: '打率 ' + teamAvg + ' / 防 ' + teamEra,
        sub: totalHr + '本塁打・' + totalRbi + '打点',
        href: '/player-lens/teams/giants',
        linkText: '巨人チーム成績を見る →'
      });
    }

    // カード3: 注目打者（シーズン中は直近6試合、オフ期は今季主力OPSトップ）
    if (!isOffSeason && recentBatters.length) {
      var gRecentBatters = recentBatters
        .filter(function (row) {
          return isGiantsTeam(row['球団名'] || row['チーム']) && row['ポジション'] !== '投手' && toNumber(row['打席']) >= 18;
        })
        .map(function (row) {
          return { row: row, m: calcRecentBatterOps(row) };
        })
        .sort(function (a, b) { return b.m.ops - a.m.ops || b.m.hits - a.m.hits; });
      if (gRecentBatters.length) {
        var topRb = gRecentBatters[0];
        renderCard('batter', {
          label: '直近6試合 注目野手',
          value: topRb.row['選手名'],
          sub: '打率 ' + formatRate(topRb.m.avg) + '・OPS ' + formatRate(topRb.m.ops) + '（' + topRb.m.hr + '本）',
          href: buildPlayerUrl('batter', topRb.row['選手名']),
          linkText: '個人成績を見る →'
        });
      }
    } else if (gBatters.length) {
      var seasonTopBatter = gBatters
        .filter(function (row) { return toNumber(row['打席']) >= 300; })
        .sort(function (a, b) { return toNumber(b['OPS']) - toNumber(a['OPS']); })[0]
        || gBatters.sort(function (a, b) { return toNumber(b['OPS']) - toNumber(a['OPS']); })[0];
      if (seasonTopBatter) {
        renderCard('batter', {
          label: '2026年 注目打者（OPS）',
          value: seasonTopBatter['選手名'],
          sub: '打率 ' + formatRate(seasonTopBatter['打率']) + '・' + toNumber(seasonTopBatter['本塁打']) + '本・OPS ' + formatRate(seasonTopBatter['OPS']),
          href: buildPlayerUrl('batter', seasonTopBatter['選手名']),
          linkText: '個人成績を見る →'
        });
      }
    }

    // カード4: 注目投手（シーズン中は直近6試合、オフ期は今季主力防御率トップ）
    if (!isOffSeason && recentPitchers.length) {
      var gRecentPitchers = recentPitchers
        .filter(function (row) {
          return isGiantsTeam(row['チーム']) && toNumber(row['登板']) >= 3 && toNumber(row['投球回(アウト)']) >= 12;
        })
        .sort(function (a, b) {
          return toNumber(a['防御率']) - toNumber(b['防御率']) || toNumber(b['奪三振']) - toNumber(a['奪三振']);
        });
      if (gRecentPitchers.length) {
        var topRp = gRecentPitchers[0];
        renderCard('pitcher', {
          label: '直近6試合 注目投手',
          value: topRp['選手名'],
          sub: '防 ' + formatEra(topRp['防御率']) + '・' + toNumber(topRp['登板']) + '登板・' + toNumber(topRp['奪三振']) + '奪三振',
          href: buildPlayerUrl('pitcher', topRp['選手名']),
          linkText: '個人成績を見る →'
        });
      }
    } else if (gPitchers.length) {
      var seasonTopPitcher = gPitchers
        .filter(function (row) { return toNumber(row['投球回(アウト)']) >= 240; })
        .sort(function (a, b) { return toNumber(a['防御率']) - toNumber(b['防御率']); })[0]
        || gPitchers.filter(function (row) { return toNumber(row['投球回(アウト)']) >= 90; })
          .sort(function (a, b) { return toNumber(a['防御率']) - toNumber(b['防御率']); })[0];
      if (seasonTopPitcher) {
        renderCard('pitcher', {
          label: '2026年 注目投手（防御率）',
          value: seasonTopPitcher['選手名'],
          sub: '防 ' + formatEra(seasonTopPitcher['防御率']) + '・' + toNumber(seasonTopPitcher['勝']) + '勝・' + toNumber(seasonTopPitcher['奪三振']) + '奪三振',
          href: buildPlayerUrl('pitcher', seasonTopPitcher['選手名']),
          linkText: '個人成績を見る →'
        });
      }
    }

    var statsDate = latestDate([
      giantsStanding ? giantsStanding['更新日'] : '',
      gPitchers[0] ? gPitchers[0]['更新日'] : ''
    ]);
    var gTransactions = transactions.filter(function (row) { return isGiantsTeam(row['球団']); });
    var txDate = latestDate(gTransactions.map(function (row) { return row['更新日']; }));
    renderMeta(statsDate, txDate, gTransactions.length, isOffSeason);
  });
})();
