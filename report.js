/* ============================================================
   報告集（大会後に役員へ配る冊子）
   - 団体戦の結果（詳細）：トーナメントの山の、チームとチームの間の行に各対戦の３マッチを書く
   - 入賞者の写真（記録写真の「00_報道・HP掲載用」から10枚。男子・女子で１ページずつ）
   - 優勝の横の注記（優勝回数など）
   - 大会の様子（記録写真の「報告集_大会の様子」に入れた写真。男子・女子４枚ずつ）
   - 数字で見る大会・大会のまとめ（まとめの文章は設定シートの「報告集のまとめ」）
   program.html から使う。ES5
   ============================================================ */

/* 優勝の横に小さく書く注記（回ごと）。数字は「１桁は全角、２桁以上は半角」 */
var REPORT_NOTES = {
  40: { MI: '※初優勝', WI: '※初優勝', MT: '※２年ぶり２回目の優勝', WT: '※初優勝' }
};
function reportNote(code) {
  var m = /第\s*(\d+)\s*回/.exec((P && P.info && P.info.tournament) || '');
  var n = m ? parseInt(m[1], 10) : 0;
  return (REPORT_NOTES[n] && REPORT_NOTES[n][code]) || '';
}

var RP_RED = '#e60012';
var RP_CIRC = { '0': '⓪', '1': '①', '2': '②', '3': '③', '4': '④', '5': '⑤', '6': '⑥', '7': '⑦' };

function rpEsc(s) {
  return String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function rpPair(p) { return p && p.length ? p.join('・') : ''; }
function rpScore(g, w, kind) {
  if (kind === 'abort' || !g) return ['', ''];
  var a = String(g).split('-');
  var f = function (v, win) { if (v === 'R') return 'Ｒ'; return win ? (RP_CIRC[v] || v) : v; };
  return [f(a[0] || '', w === 'L'), f(a[1] || '', w === 'R')];
}
function rpTeamScore(sc, side, w) {
  var a = String(sc || '').split('-');
  var v = side === 'L' ? (a[0] || '') : (a[1] || '');
  return w === side ? (RP_CIRC[v] || v) : v;
}

function RpSvg() { this.o = []; }
RpSvg.prototype.line = function (x1, y1, x2, y2, red) {
  this.o.push('<line x1="' + x1.toFixed(2) + '" y1="' + y1.toFixed(2) + '" x2="' + x2.toFixed(2) + '" y2="' + y2.toFixed(2) + '" stroke="' + (red ? RP_RED : '#000') + '" stroke-width="' + (red ? 0.75 : 0.3) + '" stroke-linecap="square"/>');
};
/* opt: anchor, weight, fill, fit（この幅を超えたら縮める） */
RpSvg.prototype.text = function (x, y, s, size, opt) {
  opt = opt || {};
  s = String(s === undefined || s === null ? '' : s);
  if (!s) return;
  var n = 0, i;
  for (i = 0; i < s.length; i++) n += s.charCodeAt(i) > 0x2000 ? 1 : 0.55;
  var extra = '';
  if (opt.fit && n * size > opt.fit) extra = ' textLength="' + opt.fit.toFixed(2) + '" lengthAdjust="spacingAndGlyphs"';
  this.o.push('<text x="' + x.toFixed(2) + '" y="' + y.toFixed(2) + '" font-size="' + size.toFixed(2) + '" text-anchor="' + (opt.anchor || 'start') + '" font-weight="' + (opt.weight || 400) + '" fill="' + (opt.fill || '#000') + '"' + extra + '>' + rpEsc(s) + '</text>');
};
/* 短い名前は枠いっぱいに字を散らす */
RpSvg.prototype.spaced = function (x, y, w, s, size) {
  s = String(s || '');
  var n = s.length, i;
  if (n <= 1 || n > 5 || (w - size) / (n - 1) < size) { this.text(x, y, s, size, { weight: 700, fit: w }); return; }
  var step = (w - size) / (n - 1);
  for (i = 0; i < n; i++) this.text(x + i * step, y, s.charAt(i), size, { weight: 700 });
};
/* １マッチの行：ペア　得点　ペア（勝ったペアは太字、打ち切り・欠員は灰色） */
RpSvg.prototype.match = function (mid, y, p, size, gap, pw) {
  var GR = '#777', ab = p.kind === 'abort' || !p.g;
  if (p.l && p.l.length) this.text(mid - gap, y, rpPair(p.l), size, { anchor: 'end', weight: p.w === 'L' && !ab ? 700 : 400, fit: pw });
  else this.text(mid - gap, y, '（欠員）', size * 0.9, { anchor: 'end', fill: GR });
  if (p.r && p.r.length) this.text(mid + gap, y, rpPair(p.r), size, { weight: p.w === 'R' && !ab ? 700 : 400, fit: pw });
  else this.text(mid + gap, y, '（欠員）', size * 0.9, { fill: GR });
  if (ab) { this.text(mid, y, '打ち切り', size * 0.85, { anchor: 'middle', fill: GR }); return; }
  var sc = rpScore(p.g, p.w, p.kind);
  this.text(mid - gap / 2, y, sc[0], size + 0.25, { anchor: 'middle', fill: RP_RED });
  this.text(mid, y, '—', size, { anchor: 'middle', fill: RP_RED });
  this.text(mid + gap / 2, y, sc[1], size + 0.25, { anchor: 'middle', fill: RP_RED });
};

/* 団体戦の結果（詳細）の図。d は進行表のデータ（16チーム・１回戦〜決勝） */
function rpTeamSvg(d, note) {
  var code = d.division.code;
  var ms = {}, teams = {}, i, k, side;
  for (i = 0; i < d.matches.length; i++) {
    var m0 = d.matches[i];
    ms[m0.id] = m0;
    for (k = 0; k < 2; k++) {
      var t0 = k ? m0.right : m0.left;
      if (t0 && t0.decided && t0.slot) teams[parseInt(t0.slot, 10)] = t0;
    }
  }
  if (!ms[code + '-F']) return '<div class="wait">結果がまだありません。</div>';
  var s = new RpSvg(), W = 210;
  var yTop = 34, rowH = 10.5, lineH = 5.1, blk = rowH + 3 * lineH + 1.6;
  var xLc0 = 10, xLc1 = 83, xRc0 = 127, xRc1 = 200;
  var JX = { L: [87, 93, 99], R: [123, 117, 111] };
  var nameSize = 5.8, detSize = 2.85;
  var teamY = function (k) { return yTop + k * blk; };
  var pairs = function (m) { return (m && m.team && m.team.pairs) || []; };

  var drawTeam = function (sd, k, slot) {
    var t = teams[slot] || { label: '', sub: '' }, y = teamY(k);
    if (sd === 'L') {
      s.text(xLc0 + 2.5, y + 1.8, String(slot), 3.4, { anchor: 'middle' });
      s.spaced(xLc0 + 6.5, y + 1.9, 30, t.label, nameSize);
      s.text(xLc0 + 40, y + 1.6, '（', 3.6);
      s.text(xLc0 + 54, y + 1.6, t.sub, 3.4, { anchor: 'middle', fit: 12 });
      s.text(xLc1 - 3.4, y + 1.6, '）', 3.6);
    } else {
      s.spaced(xRc0 + 1.5, y + 1.9, 30, t.label, nameSize);
      s.text(xRc0 + 34, y + 1.6, '（', 3.6);
      s.text(xRc0 + 48, y + 1.6, t.sub, 3.4, { anchor: 'middle', fit: 12 });
      s.text(xRc0 + 57.5, y + 1.6, '）', 3.6);
      s.text(xRc1 - 0.5, y + 1.8, String(slot), 3.4, { anchor: 'end' });
    }
  };
  var drawDetail = function (sd, k, m) {
    var ps = pairs(m), x0, x1, j;
    if (!ps.length) return;
    if (sd === 'L') { x0 = xLc0 + 1; x1 = xLc1 - 0.5; } else { x0 = xRc0 + 0.5; x1 = xRc1 - 0.5; }
    var mid = (x0 + x1) / 2, pw = (x1 - x0) / 2 - 6, y = teamY(k) + rowH - 1.4;
    for (j = 0; j < ps.length && j < 3; j++) s.match(mid, y + j * lineH, ps[j], detSize, 6, pw);
  };
  var node = function (sd, xFrom, y, xj, yMid, red, label) {
    s.line(xFrom, y, xj, y, red);
    s.line(xj, y, xj, yMid, red);
    if (!label) return;
    var ly = y < yMid ? y - 0.7 : y + 3;
    if (sd === 'L') s.text(xj + 0.9, ly, label, 3, { fill: RP_RED });
    else s.text(xj - 0.9, ly, label, 3, { anchor: 'end', fill: RP_RED });
  };
  var done = function (m) { return m && m.state === '終了' && m.winner; };
  var both = function (sd, m, a, b, xj, dk) {
    var yMid = (a[1] + b[1]) / 2, ok = done(m);
    node(sd, a[0], a[1], xj, yMid, ok && m.winner === 'L', ok ? rpTeamScore(m.score, 'L', m.winner) : '');
    node(sd, b[0], b[1], xj, yMid, ok && m.winner === 'R', ok ? rpTeamScore(m.score, 'R', m.winner) : '');
    drawDetail(sd, dk, m);
    return [xj, yMid];
  };
  var IDS = { L: { R1: ['R1-1', 'R1-2', 'R1-3', 'R1-4'], QF: ['QF-1', 'QF-2'], SF: 'SF-1' },
              R: { R1: ['R1-5', 'R1-6', 'R1-7', 'R1-8'], QF: ['QF-3', 'QF-4'], SF: 'SF-2' } };
  var out = {}, sides = ['L', 'R'];
  for (i = 0; i < 2; i++) {
    side = sides[i];
    var base = side === 'L' ? 1 : 9, xt = side === 'L' ? xLc1 : xRc0, p1 = [], p2 = [];
    for (k = 0; k < 8; k++) drawTeam(side, k, base + k);
    for (k = 0; k < 4; k++) p1.push(both(side, ms[code + '-' + IDS[side].R1[k]], [xt, teamY(2 * k)], [xt, teamY(2 * k + 1)], JX[side][0], 2 * k));
    for (k = 0; k < 2; k++) p2.push(both(side, ms[code + '-' + IDS[side].QF[k]], p1[2 * k], p1[2 * k + 1], JX[side][1], 4 * k + 1));
    out[side] = both(side, ms[code + '-' + IDS[side].SF], p2[0], p2[1], JX[side][2], 3);
  }
  /* 決勝：左右の線を真ん中で合わせ、優勝チームまで縦線を１本 */
  var f = ms[code + '-F'], fin = done(f), xc = W / 2, yc = out.L[1], yTopLine = 25;
  for (i = 0; i < 2; i++) {
    side = sides[i];
    s.line(out[side][0], out[side][1], xc, out[side][1], fin && f.winner === side);
    if (fin) s.text(side === 'L' ? xc - 1.2 : xc + 1.2, out[side][1] - 0.9, rpTeamScore(f.score, side, f.winner), 3.2, { anchor: side === 'L' ? 'end' : 'start', fill: RP_RED });
  }
  if (fin) {
    s.line(xc, yc, xc, yTopLine, true);
    var ch = f.winner === 'L' ? f.left : f.right;
    s.o.push('<text x="' + xc + '" y="' + (yTopLine - 2) + '" font-size="4.6" text-anchor="middle" font-weight="700">' + rpEsc(ch.label) +
      '<tspan font-size="3.8" font-weight="400">（' + rpEsc(ch.sub) + '）</tspan>' +
      (note ? '<tspan font-size="3" font-weight="400" fill="' + RP_RED + '" dx="1.5">' + rpEsc(note) + '</tspan>' : '') + '</text>');
  }
  /* 決勝の詳細 */
  var yF = teamY(7) + rowH + 9, yr = yF + 9.5, tl = f.left || {}, tr = f.right || {};
  s.text(xc, yF, '決　勝', 4.6, { anchor: 'middle', weight: 700 });
  s.o.push('<text x="' + (xc - 10) + '" y="' + yr + '" text-anchor="end"><tspan font-size="4">' + rpEsc(tl.slot) + '　</tspan><tspan font-size="5.6" font-weight="700">' + rpEsc(tl.label) + '</tspan><tspan font-size="3.8">（' + rpEsc(tl.sub) + '）</tspan></text>');
  if (fin) {
    s.text(xc - 5, yr, rpTeamScore(f.score, 'L', f.winner), 5, { anchor: 'middle', fill: RP_RED });
    s.text(xc, yr, '—', 4, { anchor: 'middle', fill: RP_RED });
    s.text(xc + 5, yr, rpTeamScore(f.score, 'R', f.winner), 5, { anchor: 'middle', fill: RP_RED });
  }
  s.o.push('<text x="' + (xc + 10) + '" y="' + yr + '" text-anchor="start"><tspan font-size="5.6" font-weight="700">' + rpEsc(tr.label) + '</tspan><tspan font-size="3.8">（' + rpEsc(tr.sub) + '）</tspan><tspan font-size="4">　' + rpEsc(tr.slot) + '</tspan></text>');
  var fp = pairs(f);
  for (i = 0; i < fp.length && i < 3; i++) s.match(xc, yr + 9 + i * 6.2, fp[i], 3.5, 8.5, 48);
  return '<svg class="rs-svg" viewBox="0 17 210 263" xmlns="http://www.w3.org/2000/svg">' + s.o.join('') + '</svg>';
}

/* ---- 入賞者の写真（10枚）：男子・女子で１ページずつ。個人戦の入賞者１枚と、団体戦の優勝・準優勝・第３位２チームの４枚 ---- */
var RP_PHOTO_WANT = [['MI', '入賞ペア'], ['MT', '優勝'], ['MT', '準優勝'], ['MT', '3位1'], ['MT', '3位2'],
  ['WI', '入賞ペア'], ['WT', '優勝'], ['WT', '準優勝'], ['WT', '3位1'], ['WT', '3位2']];
var RP_PHOTOS = null;      /* { 'MI:入賞ペア': { mime, b64, name } } */
var RP_PHOTO_MSG = '';
function rpLoadPhotos() {
  if (RP_PHOTOS || RP_PHOTO_MSG === 'loading') return;
  var pw = staffPw();
  if (!pw) { RP_PHOTO_MSG = RP_SNAP_MSG = '役員・係員としてログインすると、写真が入ります。'; return; }
  RP_PHOTO_MSG = 'loading';
  postJson({ action: 'photoPress', pw: pw, want: RP_PHOTO_WANT }).then(function (r) {
    if (r.status !== 'ok') throw new Error(r.message || '写真を読み込めませんでした');
    RP_PHOTOS = {};
    var i, p, seen = {};
    for (i = 0; i < (r.photos || []).length; i++) {
      p = r.photos[i];
      /* 第３位の２枚が同じ写真になったときは、２枚目を出さない */
      if (seen[p.code + ':' + p.name]) continue;
      seen[p.code + ':' + p.name] = true;
      RP_PHOTOS[p.code + ':' + p.slot] = p;
    }
    RP_PHOTO_MSG = '';
    rpRedrawPhotos();
  }).catch(function (err) {
    RP_PHOTO_MSG = '写真を読み込めませんでした（' + err.message + '）';
    rpRedrawPhotos();
  }).then(rpLoadSnaps);
}
function rpRedrawPhotos() { rpRedraw('photos', photosPage()); }
function rpRedraw(grp, html) {
  var secs = document.querySelectorAll('.pg[data-grp="' + grp + '"]');
  if (!secs.length) return;
  secs[0].insertAdjacentHTML('beforebegin', html);
  var i;
  for (i = 0; i < secs.length; i++) secs[i].parentNode.removeChild(secs[i]);
}
function rpMatch(code, id) {
  var d = DIV[code], i;
  if (!d) return null;
  for (i = 0; i < d.matches.length; i++) if (d.matches[i].id === code + '-' + id) return d.matches[i];
  return null;
}
/* 優勝・準優勝・第３位（２つ）の順に、勝ち上がりから入賞者を出す */
function rpPodium(code) {
  var f = rpMatch(code, 'F');
  return [placeOf(f, 'win'), placeOf(f, 'lose'), placeOf(rpMatch(code, 'SF-1'), 'lose'), placeOf(rpMatch(code, 'SF-2'), 'lose')];
}
function rpTeamName(t) { return t ? (t.full || t.label || '') : ''; }
/* 写真のファイル名（男子団体戦_3位_チーム名.jpg）からチーム名を取り出す */
function rpNameFromFile(ph) {
  var m = ph && /^[^_]+_[^_]+_(.+?)(\.[a-z]+)?$/i.exec(ph.name || '');
  return m ? m[1] : '';
}
function rpPhotoBox(code, slot) {
  var ph = RP_PHOTOS && RP_PHOTOS[code + ':' + slot];
  if (ph) return '<div class="ph-img"><img src="data:' + (ph.mime || 'image/jpeg') + ';base64,' + ph.b64 + '" alt=""></div>';
  return '<div class="ph-img"><span>' + rpEsc(RP_PHOTO_MSG === 'loading' ? '写真を読み込んでいます…' : (RP_PHOTO_MSG || '写真がありません')) + '</span></div>';
}
function rpIndivBlock(code) {
  var pd = rpPodium(code);
  var labels = ['優勝', '準優勝', '第３位', '第３位'];
  var h = '<div class="ph-band">' + rpEsc(NAME[code]) + '</div><div class="ph-ind"><figure class="ph-cell">' + rpPhotoBox(code, '入賞ペア') + '</figure><dl class="ph-list">';
  var i, w, sch;
  for (i = 0; i < 4; i++) {
    w = pd[i];
    sch = w ? (fullSchool(w) || schoolText(w)) : '';
    h += '<div class="' + (i === 0 ? 'win' : '') + '"><dt>' + labels[i] + '</dt><dd>' +
      (w ? '<b>' + rpEsc(w.names && w.names.length ? w.names.join('・') : w.label) + '</b>' + (sch ? '<small>（' + rpEsc(sch) + '）</small>' : '') : '') + '</dd></div>';
  }
  return h + '</dl></div>';
}
function rpTeamBlock(code) {
  var pd = rpPodium(code);
  var thirds = [rpTeamName(pd[2]), rpTeamName(pd[3])];
  var cells = [['優勝', '優勝', rpTeamName(pd[0])], ['準優勝', '準優勝', rpTeamName(pd[1])], ['3位1', '第３位', ''], ['3位2', '第３位', '']];
  /* 第３位の写真は、ファイル名のチーム名で見出しをつける（写真がなければ勝ち上がりの順） */
  var used = {}, i, j, nm;
  for (i = 2; i < 4; i++) {
    nm = rpNameFromFile(RP_PHOTOS && RP_PHOTOS[code + ':' + cells[i][0]]);
    for (j = 0; j < 2 && nm; j++) if (!used[j] && thirds[j] && (thirds[j] === nm || thirds[j].indexOf(nm) >= 0 || nm.indexOf(thirds[j]) >= 0)) { used[j] = true; nm = thirds[j]; break; }
    cells[i][2] = nm;
  }
  for (i = 2; i < 4; i++) if (!cells[i][2]) for (j = 0; j < 2; j++) if (!used[j] && thirds[j]) { used[j] = true; cells[i][2] = thirds[j]; break; }
  var h = '<div class="ph-band">' + rpEsc(NAME[code]) + '</div><div class="ph-grid">';
  for (i = 0; i < 4; i++) {
    h += '<figure class="ph-cell' + (i === 0 ? ' win' : '') + '">' + rpPhotoBox(code, cells[i][0]) +
      '<figcaption><span>' + cells[i][1] + '</span>' + rpEsc(cells[i][2]) + '</figcaption></figure>';
  }
  return h + '</div>';
}
function photosPage() {
  return pg('photos', '入賞者の写真', rpIndivBlock('MI') + rpTeamBlock('MT')) +
    '<section class="pg" data-grp="photos">' + rpIndivBlock('WI') + rpTeamBlock('WT') + '</section>';
}
/* ---- 大会の様子（写真８枚）：記録写真の「報告集_大会の様子」。ファイル名の頭（男子／女子）で分け、撮った順に並べる ---- */
var RP_SNAPS = null;
var RP_SNAP_MSG = '';
function rpLoadSnaps() {
  if (RP_SNAPS || RP_SNAP_MSG === 'loading') return;
  var pw = staffPw();
  if (!pw) { RP_SNAP_MSG = '役員・係員としてログインすると、写真が入ります。'; return; }
  RP_SNAP_MSG = 'loading';
  rpRedraw('scenes', scenesPage());
  return postJson({ action: 'photoSnaps', pw: pw }).then(function (r) {
    if (r.status !== 'ok') throw new Error(r.message || '写真を読み込めませんでした');
    RP_SNAPS = r.photos || [];
    RP_SNAP_MSG = '';
    rpRedraw('scenes', scenesPage());
  }).catch(function (err) {
    RP_SNAP_MSG = '写真を読み込めませんでした（' + err.message + '）';
    rpRedraw('scenes', scenesPage());
  });
}
var RP_SCENE_WORD = { '競技': '試合の様子' };
/* ファイル名（男子個人戦_開会式_1128-0856_0015.jpg）から見出しと撮った時刻を取り出す */
function rpSnapInfo(name) {
  var a = String(name || '').replace(/\.[a-z]+.*$/i, '').split('_');
  var t = /(\d{4}-\d{4})/.exec(name || '');
  return { sex: a[0].indexOf('女子') === 0 ? '女' : a[0].indexOf('男子') === 0 ? '男' : '',
    cap: a[0] + (a[1] ? '　' + (RP_SCENE_WORD[a[1]] || a[1]) : ''), at: t ? t[1] : String(name || '') };
}
function scenesPage() {
  var by = { '男': [], '女': [] }, i, f, inf, h = '';
  for (i = 0; i < (RP_SNAPS || []).length; i++) {
    f = RP_SNAPS[i];
    inf = rpSnapInfo(f.name);
    if (by[inf.sex]) by[inf.sex].push({ f: f, inf: inf });
  }
  var order = [['男', '男子'], ['女', '女子']], k, list, j;
  for (k = 0; k < 2; k++) {
    list = by[order[k][0]];
    list.sort(function (x, y) { return x.inf.at < y.inf.at ? -1 : x.inf.at > y.inf.at ? 1 : 0; });
    h += '<div class="ph-band">' + order[k][1] + '</div><div class="sc-grid">';
    for (j = 0; j < 4; j++) {
      f = list[j];
      h += '<figure class="ph-cell"><div class="ph-img">' + (f ? '<img src="data:' + (f.f.mime || 'image/jpeg') + ';base64,' + f.f.b64 + '" alt="">' :
        '<span>' + rpEsc(RP_SNAP_MSG === 'loading' ? '写真を読み込んでいます…' : (RP_SNAP_MSG || '写真がありません')) + '</span>') + '</div>' +
        '<figcaption>' + (f ? rpEsc(f.inf.cap) : '') + '</figcaption></figure>';
    }
    h += '</div>';
  }
  return pg('scenes', '大会の様子', h);
}

/* ---- 数字で見る大会・大会のまとめ ---- */
function rpCount(code) {
  var d = DIV[code], o = { done: 0, bye: 0, first: '', last: '' }, i, m;
  if (!d) return o;
  for (i = 0; i < d.matches.length; i++) {
    m = d.matches[i];
    if (m.state !== '終了') continue;
    if (m.note === '不戦勝') { o.bye++; continue; }
    o.done++;
    if (m.start && (!o.first || m.start < o.first)) o.first = m.start;
    if (m.end && (!o.last || m.end > o.last)) o.last = m.end;
  }
  return o;
}
function rpHm(t) { return String(t || '').replace(/^0(\d)/, '$1'); }
function summaryPage() {
  var codes = ['MI', 'WI', 'MT', 'WT'];
  var rows = { entry: [], players: [], clubs: [], games: [], time: [], changes: [] };
  var total = 0, i, j, c, n, set, list, ct;
  for (i = 0; i < codes.length; i++) {
    c = codes[i];
    set = {};
    if (c === 'MI' || c === 'WI') {
      list = (P.pairs && P.pairs[c]) || [];
      for (j = 0; j < list.length; j++) { if (list[j].a.team) set[list[j].a.team] = 1; if (list[j].b.team) set[list[j].b.team] = 1; }
      rows.entry.push(list.length + 'ペア');
      n = list.length * 2;
      rows.clubs.push(Object.keys(set).length + 'チーム');
    } else {
      list = ((P.teams && P.teams[c]) || []).filter(function (t) { return t.applied; });
      n = 0;
      for (j = 0; j < list.length; j++) { n += list[j].players.filter(function (p) { return !p.vacant; }).length; if (list[j].district) set[list[j].district] = 1; }
      rows.entry.push(list.length + 'チーム');
      rows.clubs.push(Object.keys(set).length + '地区');
    }
    total += n;
    rows.players.push(n + '名');
    ct = rpCount(c);
    rows.games.push(ct.done + '試合' + (ct.bye ? '<small>ほかに不戦勝 ' + ct.bye + '</small>' : ''));
    rows.time.push(ct.first ? rpHm(ct.first) + '〜' + rpHm(ct.last) : '');
    rows.changes.push(((P.changes || []).filter(function (x) { return x.div === c; }).length) + '件');
  }
  var head = '<tr><th></th>' + codes.map(function (x) { return '<th>' + rpEsc(NAME[x]) + '</th>'; }).join('') + '</tr>';
  var line = function (label, a) { return '<tr><th>' + label + '</th>' + a.map(function (v) { return '<td>' + v + '</td>'; }).join('') + '</tr>'; };
  var dates = [P.info.indivDate, P.info.indivDate, P.info.teamDate, P.info.teamDate].map(function (v) { return rpEsc(String(v || '').replace(/^令和\d+年/, '')); });
  var venues = [P.info.venueM, P.info.venueW, P.info.venueM, P.info.venueW].map(rpEsc);
  var h = '<div class="ph-band">数字で見る大会</div><table class="sm-t"><thead>' + head + '</thead><tbody>' +
    line('日程', dates) + line('会場', venues) + line('出場', rows.entry) + line('選手', rows.players) +
    line('所属・地区', rows.clubs.map(function (v, k) { return v + '<small>' + (k < 2 ? '（選手の所属チーム数）' : '（出場チームの地区数）') + '</small>'; })) +
    line('試合数', rows.games) + line('競技時間', rows.time) + line('選手変更', rows.changes) + '</tbody></table>' +
    '<p class="sm-total">出場した選手　計 ' + total + '名（個人戦・団体戦の延べ人数）</p>';
  var memo = String(P.reportSummary || '').replace(/^\s+|\s+$/g, '');
  h += '<div class="ph-band">大会のまとめ</div>' + (memo ? '<div class="sm-box">' + rpEsc(memo) + '</div>' : '<div class="sm-box sm-lines">' + new Array(14).join('<i></i>') + '</div>');
  return pg('summary', '数字で見る大会・大会のまとめ', h);
}

function teamResultPage(code) {
  var d = DIV[code];
  return pg('rs-' + code, titleOf('rs-' + code), d && d.matches.length ? '<div class="rs">' + rpTeamSvg(d, reportNote(code)) + '</div>' : '<div class="wait">結果がまだありません。</div>', d ? esc(d.date || '') + '　' + esc(d.venue || '') : '');
}
