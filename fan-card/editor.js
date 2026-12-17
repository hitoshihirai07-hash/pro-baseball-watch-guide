import {drawTicket} from './ticket.js';

const $ = id => document.getElementById(id);
const teams = [
  // Path, button, card, ticket header, ribbon, ribbon text, home ground.
  ['giants','巨人','読売ジャイアンツ','#13283d','#ff8a12','#13283d','東京ドーム'],
  ['tigers','阪神','阪神タイガース','#222222','#ffd327','#222222','阪神甲子園球場'],
  ['baystars','DeNA','横浜DeNAベイスターズ','#09499f','#65d5ff','#092851','横浜スタジアム'],
  ['swallows','ヤクルト','東京ヤクルトスワローズ','#142c53','#89cc28','#142c36','明治神宮野球場'],
  ['carp','広島','広島東洋カープ','#a31928','#e12336','#ffffff','マツダスタジアム'],
  ['dragons','中日','中日ドラゴンズ','#06377d','#1556ce','#ffffff','バンテリンドーム ナゴヤ'],
  ['fighters','日本ハム','北海道日本ハムファイターズ','#005783','#39c0ef','#09243d','エスコンフィールドHOKKAIDO'],
  ['hawks','ソフトバンク','福岡ソフトバンクホークス','#302d2a','#ffbd06','#222222','みずほPayPayドーム福岡'],
  ['buffaloes','オリックス','オリックス・バファローズ','#0b2040','#d7ad54','#0b2040','京セラドーム大阪'],
  ['lions','西武','埼玉西武ライオンズ','#132f57','#a6b7cc','#112542','ベルーナドーム'],
  ['marines','ロッテ','千葉ロッテマリーンズ','#20242b','#34373d','#ffffff','ZOZOマリンスタジアム'],
  ['eagles','楽天','東北楽天ゴールデンイーグルス','#60162d','#a51942','#ffffff','楽天モバイル 最強パーク宮城'],
  ['all','12球団好き・指定なし','','#153e44','#efb846','#112d34']
].map(([id,short,name,dark,accent,ink,park])=>({id,short,name,dark,accent,ink,park}));

function choice(parent, type, value, label, color) {
  const item = document.createElement('label');
  item.className = 'choice';
  const input = document.createElement('input');
  input.type = type;
  if (type === 'radio') input.name = 'team';
  input.value = value;
  item.append(input);
  if (color) {
    const dot = document.createElement('i');
    dot.style.backgroundColor = color;
    item.append(dot);
  }
  const title = document.createElement('span');
  title.textContent = label;
  item.append(title);
  parent.append(item);
  return input;
}

const initial = location.hash.slice(1);
let league;
teams.forEach((team,i)=>{
  if (i % 6 === 0 && team.name) {
    const h = document.createElement('h3');
    h.textContent = i ? 'パ・リーグ' : 'セ・リーグ';
    league = document.createElement('div');
    league.className = 'league';
    $('clubs').append(h,league);
  }
  const input = choice(team.name ? league : $('clubs'),'radio',team.id,team.short,
    team.name ? team.accent : '#92999d');
  input.checked = team.id === initial;
  if (team.park) $('parks').append(new Option(team.park,team.park));
});
for (const style of ['現地観戦','テレビ観戦','ネット配信','ラジオ','遠征好き','二軍観戦','データ派','応援歌好き','箱推し','推し選手中心','他球団も観戦']) {
  choice($('styles'),'checkbox',style,style);
}

const fields = [...document.querySelectorAll('#editor input[maxlength], #editor textarea')];
for (const field of fields) {
  const label = field.parentElement;
  label.className = 'field';
  field.autocomplete = 'off';
  const span = document.createElement('span');
  span.append(label.firstChild);
  label.prepend(span);
  const count = document.createElement('small');
  count.setAttribute('aria-hidden','true');
  span.append(count);
  const update = () => count.textContent = field.value.length + ' / ' + field.maxLength;
  field.addEventListener('input',update);
  update();
}
const value = id => $(id).value.trim().replace(/\s+/gu,' ');
// Chromium may defer HTMLCanvasElement.toBlob for seconds when the preview is hidden.
const canvas = typeof OffscreenCanvas !== 'undefined' && OffscreenCanvas.prototype.convertToBlob
  ? new OffscreenCanvas(1080, 1350) : document.createElement('canvas');
canvas.width = 1080;
canvas.height = 1350;
let imageURL, file, revision = 0;

async function render() {
  const current = ++revision;
  const selected = document.querySelector('#clubs :checked');
  const team = teams.find(t=>t.id===selected?.value) || teams.at(-1);
  const styles = Array.from(document.querySelectorAll('#styles :checked'), el=>el.value);
  if (value('other')) styles.push(value('other'));
  const name = value('nickname'), years = value('years');
  const rows = [
    ['推し選手',value('players')],['期待の若手',value('rookies')],['好きなOB',value('legends')],
    ['よく行く球場',value('park')],['観戦スタイル',styles.join('・')],
    ['きっかけ',value('start')],['思い出の試合',value('memory')],
    ['今季の楽しみ',value('season')],['ひとこと',value('message')]
  ].filter(([,v])=>v);
  const empty = !selected && !name && !years && !rows.length;
  $('actions').hidden = true;
  $('manual').hidden = true;
  $('notice').textContent = '';
  $('hint').textContent = empty ? '球団を選ぶか、項目を入力するとカードが表示されます。' : '';
  $('mode').textContent = empty ? '' : '1080 × 1350 px';
  $('data').href = '/player-lens/teams'+(team.name ? '/'+team.id : '');
  $('data').textContent = team.name ? team.short+'の選手成績' : '球団別の選手成績';
  if (empty) {
    if (imageURL) URL.revokeObjectURL(imageURL);
    imageURL = file = null;
    $('save').removeAttribute('href');
    $('ticket').alt = '';
    for (const image of [$('ticket'), $('mini')]) {
      image.hidden = true;
      image.removeAttribute('src');
    }
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
    return;
  }
  drawTicket(canvas, team, name, years, rows);
  const blob = await (canvas.convertToBlob
    ? canvas.convertToBlob({type:'image/png'}).catch(()=>null)
    : new Promise(resolve=>canvas.toBlob(resolve,'image/png')));
  if (current !== revision) return;
  if (!blob) {
    $('hint').textContent = '画像を生成できませんでした。別のブラウザでお試しください。';
    return;
  }
  if (imageURL) URL.revokeObjectURL(imageURL);
  imageURL = URL.createObjectURL(blob);
  $('ticket').alt = ['プロ野球ファン履歴書',team.name,name,years,...rows.map(row=>row.join(' '))].filter(Boolean).join('、');
  $('ticket').src = $('mini').src = imageURL;
  $('ticket').hidden = $('mini').hidden = false;
  $('save').href = imageURL;
  file = new File([blob],'baseball-fan-card.png',{type:'image/png'});
  $('share').hidden = !(navigator.share && navigator.canShare?.({files:[file]}));
  $('actions').hidden = false;
}

let frame;
$('editor').addEventListener('input', ()=>{
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(render);
});
$('clear').onclick = ()=>{
  if (!confirm('入力内容と選択をすべて消去しますか？')) return;
  for (const el of fields) {
    el.value = '';
    el.dispatchEvent(new Event('input'));
  }
  document.querySelectorAll('#editor :checked').forEach(el=>el.checked=false);
  history.replaceState(null,'',location.pathname);
  render();
  $('editor').scrollIntoView();
};

let returnTo;
$('show').onclick = event=>{
  event.preventDefault();
  returnTo = window.scrollY;
  $('preview').focus({preventScroll:true});
  $('preview').scrollIntoView();
};
$('back').onclick = ()=>{
  if (returnTo != null && matchMedia('(max-width:820px)').matches) {
    window.scrollTo(0,returnTo);
    $('show').focus({preventScroll:true});
  } else {
    $('editor').scrollIntoView();
    (document.querySelector('#clubs input:checked') || document.querySelector('#clubs input')).focus({preventScroll:true});
  }
};

// Only fixed public text goes into social links, never the profile.
const url = document.querySelector('link[rel=canonical]').href;
const post = 'プロ野球ファン履歴書を作ってみました⚾️\n皆さんの推し選手や思い出の試合も教えてください！\n#プロ野球ファン履歴書';
$('x').href = 'https://x.com/intent/tweet?'+new URLSearchParams({text:post,url});
$('threads').href = 'https://www.threads.com/intent/post?'+new URLSearchParams({text:post.split('#')[0].trim(),url});
$('manual').value = post+'\n'+url;
$('copy').onclick = async ()=>{
  try {
    await navigator.clipboard.writeText($('manual').value);
    $('notice').textContent = '投稿文とURLをコピーしました。';
  } catch {
    $('manual').hidden = false;
    $('manual').select();
    $('notice').textContent = '選択した文章をコピーしてください。';
  }
};
$('share').onclick = async ()=>{
  try {
    await navigator.share({files:[file]});
  } catch (e) {
    if (e.name !== 'AbortError') $('notice').textContent = '画像を保存してから投稿画面で添付してください。';
  }
};
render();
