/* ============================================================
   報告集（大会後に役員へ配る冊子）
   - 団体戦の結果（詳細）：トーナメントの山の、チームとチームの間の行に各対戦の３マッチを書く
   - 入賞者の写真（記録写真の「00_報道・HP掲載用」から６枚）
   - 優勝の横の注記（優勝回数など）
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

/* ---- 入賞者の写真（６枚） ---- */
var RP_PHOTO_WANT = [['MI', '入賞ペア'], ['WI', '入賞ペア'], ['MT', '優勝'], ['MT', '準優勝'], ['WT', '優勝'], ['WT', '準優勝']];
var RP_PHOTOS = null;      /* { 'MI:入賞ペア': { mime, b64 } } */
var RP_PHOTO_MSG = '';
function rpLoadPhotos() {
  if (RP_PHOTOS || RP_PHOTO_MSG === 'loading') return;
  var pw = staffPw();
  if (!pw) { RP_PHOTO_MSG = '役員・係員としてログインすると、写真が入ります。'; return; }
  RP_PHOTO_MSG = 'loading';
  postJson({ action: 'photoPress', pw: pw, want: RP_PHOTO_WANT }).then(function (r) {
    if (r.status !== 'ok') throw new Error(r.message || '写真を読み込めませんでした');
    RP_PHOTOS = {};
    var i;
    for (i = 0; i < (r.photos || []).length; i++) RP_PHOTOS[r.photos[i].code + ':' + r.photos[i].slot] = r.photos[i];
    RP_PHOTO_MSG = '';
    var el = document.getElementById('photos');
    if (el) el.outerHTML = photosPage();
  }).catch(function (err) {
    RP_PHOTO_MSG = '写真を読み込めませんでした（' + err.message + '）';
    var el = document.getElementById('photos');
    if (el) el.outerHTML = photosPage();
  });
}
/* 入賞チーム名（写真の見出し用） */
function rpPlace(code, which) {
  var d = DIV[code], i, f = null;
  if (!d) return '';
  for (i = 0; i < d.matches.length; i++) if (d.matches[i].id === code + '-F') f = d.matches[i];
  if (!f || f.state !== '終了' || !f.winner) return '';
  var t = which === '優勝' ? (f.winner === 'L' ? f.left : f.right) : (f.winner === 'L' ? f.right : f.left);
  return t ? (t.full || t.label) : '';
}
function photosPage() {
  var h = '<div class="ph-grid">', i, c, slot, ph, cap;
  for (i = 0; i < RP_PHOTO_WANT.length; i++) {
    c = RP_PHOTO_WANT[i][0];
    slot = RP_PHOTO_WANT[i][1];
    ph = RP_PHOTOS && RP_PHOTOS[c + ':' + slot];
    cap = NAME[c] + '　' + (slot === '入賞ペア' ? '入賞者' : slot + '　' + rpPlace(c, slot));
    h += '<figure class="ph-cell"><div class="ph-img">' + (ph ? '<img src="data:' + (ph.mime || 'image/jpeg') + ';base64,' + ph.b64 + '" alt="">' : '<span>' + (RP_PHOTO_MSG === 'loading' ? '写真を読み込んでいます…' : (RP_PHOTO_MSG || '写真がありません')) + '</span>') + '</div>' +
      '<figcaption>' + rpEsc(cap) + '</figcaption></figure>';
  }
  h += '</div>';
  return pg('photos', '入賞者の写真', h);
}
function teamResultPage(code) {
  var d = DIV[code];
  return pg('rs-' + code, titleOf('rs-' + code), d && d.matches.length ? '<div class="rs">' + rpTeamSvg(d, reportNote(code)) + '</div>' : '<div class="wait">結果がまだありません。</div>', d ? esc(d.date || '') + '　' + esc(d.venue || '') : '');
}
