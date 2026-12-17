// Draw at export resolution so preview and download always use identical lettering.
const navy = '#10253f';
const paper = '#fff5de';
const segmenter = typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter('ja', {granularity:'grapheme'}) : null;

function wrap(ctx, value, width) {
  const chars = segmenter ? Array.from(segmenter.segment(value), s => s.segment) : Array.from(value);
  const lines = [];
  let line = '';
  for (const char of chars) {
    // Keep closing punctuation with its preceding word, even near the edge.
    if (line && ctx.measureText(line + char).width > width && (ctx.measureText(line).width > width + 30 || !/^[、。！？・」』）…,.!?]/u.test(char))) {
      lines.push(line);
      line = '';
    }
    line += char;
  }
  return [...lines, line];
}

export function drawTicket(canvas, team, name, years, rows) {
  const ctx = canvas.getContext('2d');
  const {accent, dark, ink} = team;
  const font = (size, weight = 800) => {
    ctx.font = weight + ' ' + size + 'px "Hiragino Kaku Gothic ProN","Yu Gothic",Meiryo,sans-serif';
  };
  function text(value, x, y, size, maxWidth, color=navy, align='center', weight=800) {
    font(size, weight);
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(value, x, y, maxWidth);
  }
  function rule(x, y, endX, endY, color=navy, width=3) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.lineTo(endX,endY);
    ctx.stroke();
  }
  function polygon(points, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [x,y] of points) ctx.lineTo(x,y);
    ctx.closePath();
    ctx.fill();
  }
  function stripes(x, y, count, h, w) {
    for (let i=0; i<count; i++,x+=w*1.65) {
      polygon([[x,y],[x+w,y],[x+w+h*.63,y-h],[x+h*.63,y-h]],accent);
    }
  }
  function stitches(cx, cy, radius, begin, end, color, spacing, thickness) {
    ctx.save();
    ctx.translate(cx,cy);
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.beginPath();
    ctx.arc(0,0,radius,begin,end);
    ctx.stroke();
    for (let a=begin; a<end; a+=spacing/radius) {
      ctx.save();
      ctx.rotate(a);
      rule(radius-2*thickness, -thickness, radius, thickness, color, thickness*.8);
      rule(radius, thickness, radius+2*thickness, -thickness, color, thickness*.8);
      ctx.restore();
    }
    ctx.restore();
  }
  function baseball(x,y,r) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(r/120,r/120);
    ctx.rotate(.46);
    ctx.beginPath();
    ctx.arc(0,0,116,0,Math.PI*2);
    ctx.fillStyle = paper;
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = dark;
    ctx.stroke();
    ctx.clip();
    for (let i=0;i<2;i++) {
      stitches(-192,0,145,-1,1,dark,15,5);
      ctx.rotate(Math.PI);
    }
    // Fine engraved shadow along the lower rim.
    for (let i=0;i<12;i++) {
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0,-i*5,111+i*3,1.04+i*.023,2.92-i*.055);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.clearRect(0,0,1080,1350);
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.lineCap = 'round';
  const edge = new Path2D('M30 3H1050Q1050 30 1077 30V1158a30 30 0 0 0 0 60V1320Q1050 1320 1050 1347H30Q30 1320 3 1320V1218a30 30 0 0 0 0-60V30Q30 30 30 3Z');
  const stock = ctx.createLinearGradient(0,0,1000,1350);
  stock.addColorStop(0,'#fae3b7');
  stock.addColorStop(.2,paper);
  stock.addColorStop(.7,'#fffaed');
  stock.addColorStop(1,'#f9e1b3');
  ctx.fillStyle = stock;
  ctx.fill(edge);
  ctx.strokeStyle = '#b8915f';
  ctx.lineWidth = 4;
  ctx.stroke(edge);
  ctx.clip(edge);

  polygon([[30,68],[65,32],[1015,32],[1050,68],[1050,246],[30,222]], dark);
  stitches(347,370,338,3.65,4.27,paper,26,6);
  stitches(1110,554,377,4.08,4.49,paper,26,6);
  ctx.save();
  ctx.translate(598,120);
  ctx.rotate(-.039);
  ctx.transform(1,0,-.12,1,0,0);
  text('プロ野球ファン履歴書',0,0,85,825,paper);
  polygon([[-112,58],[400,48],[378,60],[-129,73]],accent);
  ctx.restore();
  stripes(55,306,2,86,23);
  polygon([[132,306],[186,220],[902,220],[848,306]],accent);
  text(team.name ? team.name+' FAN' : 'プロ野球 FAN',517,264,49,658,ink);

  // Share spare vertical space between the identity area and short answers.
  const top = 486 + Math.max(0,5-rows.length)*38;
  const bottom = 1148;
  const hasBio = !!(name || years);
  const bioY = rows.length ? (top+308)/2 : 810;
  const ballY = !rows.length && hasBio ? 527 : rows.length ? bioY : 697;
  const radius = !rows.length ? (hasBio ? 167 : 245) : hasBio ? Math.min(144,(top-322)/2) : (top-332)/2;
  const ballX = hasBio && rows.length ? 914 : 540;
  if (ballX === 540) {
    for (const side of [-1,1]) {
      for (let i=-1; i<=1; i++) {
        rule(540+side*(radius+33),ballY+32*i,540+side*(408-Math.abs(i)*36),ballY+32*i,accent,12);
      }
    }
  } else {
    stripes(755,top-4,5,top-310,36);
  }
  baseball(ballX,ballY,radius);

  const bio = [['ニックネーム',name],['ファン歴',years]].filter(([,v])=>v);
  const space = rows.length ? 714 : 962;
  const w = space / (bio.length || 1);
  bio.forEach(([label,value],i)=>{
    const x = 50+w*(i+.5);
    if (i) rule(50+w,bioY-58,50+w,bioY+58);
    text(label,x,bioY-43,31,w-20);
    font(72);
    const chars = segmenter ? Array.from(segmenter.segment(value), s=>s.segment) : Array.from(value);
    const mid = Math.ceil(chars.length/2);
    const lines = ctx.measureText(value).width > (w-36)*1.9 && chars.length>1
      ? [chars.slice(0,mid).join(''),chars.slice(mid).join('')] : [value];
    lines.forEach((line,j)=>text(line,x,bioY+31+46*(j-(lines.length-1)/2),lines.length>1?43:72,w-32));
  });

  if (rows.length === 1) {
    const [[label,value]] = rows;
    const center = (top+bottom)/2;
    let size = 68;
    let lines;
    do {
      font(size);
      lines = wrap(ctx,value,930);
      if (lines.length*size*1.3 < bottom-top-148) break;
      size -= 2;
    } while (size > 18);
    const titleY = center - lines.length*size*.65 - 25;
    rule(48,top,1032,top,dark,4);
    rule(48,bottom,1032,bottom,dark,4);
    text(label,540,titleY,44,440);
    for (const x of [291,789]) text('★',x,titleY,45,50,accent);
    lines.forEach((s,i)=>text(s,540,center+45+(i-(lines.length-1)/2)*size*1.3,size,930));
  } else if (rows.length) {
    let size = rows.length <= 4 ? 48 : 41;
    let layout, height;
    const available = bottom-top;
    do {
      font(size);
      layout = rows.map(([label,value])=>({label,lines:wrap(ctx,value,658)}));
      height = layout.reduce((sum,row)=>sum+row.lines.length*size*1.24,0);
      if (height + rows.length*12 <= available) break;
      size--;
    } while (size > 0);
    const gap = (available-height)/rows.length;
    let y = top;
    rule(48,y,1032,y,dark,4);
    rule(338,y,338,bottom,dark,2);
    for (const {label,lines} of layout) {
      const h = gap+lines.length*size*1.24;
      const center = y+h/2;
      text('★',80,center,Math.min(38,h*.7),42,accent);
      text(label,111,center,Math.min(34,h*.74),211,navy,'left');
      lines.forEach((s,i)=>text(s,361,center+(i-(lines.length-1)/2)*size*1.24,size,658,navy,'left',700));
      y += h;
      rule(48,y,1032,y,dark,2);
    }
  }
  ctx.setLineDash([14,15]);
  rule(54,1188,1026,1188,dark,3);
  ctx.setLineDash([]);
  stripes(216,1264,3,38,15);
  stripes(775,1264,3,38,15);
  text('プロ野球観戦メモ',540,1246,49,430);
  text('pro-baseball-watch-guide.com/fan-card/',540,1301,34,950);
  ctx.restore();
}
