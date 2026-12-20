(function () {
  'use strict';
  var D = JSON.parse(document.getElementById('obb-data').textContent);
  var rows = [].slice.call(document.querySelectorAll('.row'));
  var grps = [].slice.call(document.querySelectorAll('.grp'));
  var panels = [].slice.call(document.querySelectorAll('.panel'));
  var famBtns = [].slice.call(document.querySelectorAll('[data-fam].chip, [data-fam].tile'));
  var sel = document.getElementById('f-var');
  var cnt = document.getElementById('cnt');
  var none = document.getElementById('none');
  var tip = document.getElementById('tip');
  var state = { f: '', v: '' };

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  // one row in the tab order (arrow keys move between rows); without this script every row is a tab stop
  function stop(r) {
    rows.forEach(function (x) { x.tabIndex = x === r ? 0 : -1; });
  }

  // ---------------------------------------------------------------- filters: family and variable
  function apply() {
    var shown = 0;
    grps.forEach(function (g) {
      var gv = !state.v || g.dataset.var === state.v;
      var wins = D.models.map(function () { return 0; });
      var prev = null, n = 0;
      [].forEach.call(g.querySelectorAll('.row'), function (r) {
        var ok = gv && (!state.f || r.dataset.fam === state.f);
        r.hidden = !ok;
        if (!ok) return;
        n++;
        r.querySelector('.lay').classList.toggle('rep', r.dataset.lay === prev);
        prev = r.dataset.lay;
        if (+r.dataset.win >= 0) wins[+r.dataset.win]++;
      });
      g.hidden = !n;
      shown += n;
      [].forEach.call(g.querySelectorAll('.pips'), function (p) {
        var k = wins[+p.dataset.m];
        p.textContent = '';
        for (var i = 0; i < k; i++) p.appendChild(document.createElement('i'));
        p.setAttribute('aria-label', D.models[+p.dataset.m] + ': ' + k + ' rows won');
      });
    });
    panels.forEach(function (p) { p.hidden = !p.querySelector('.grp:not([hidden])'); });
    famBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.fam === state.f)); });
    sel.value = state.v;
    cnt.textContent = shown === rows.length ? shown + ' rows' : shown + ' of ' + rows.length + ' rows';
    none.hidden = shown > 0;
    hide(true);
    stop(rows.filter(function (x) { return !x.hidden; })[0]);
    var h = [];
    if (state.f) h.push('f=' + encodeURIComponent(state.f));
    if (state.v) h.push('v=' + encodeURIComponent(state.v));
    try { history.replaceState(null, '', h.length ? '#' + h.join('&') : location.pathname + location.search); } catch (e) {}
  }
  famBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      state.f = state.f === b.dataset.fam ? '' : b.dataset.fam;
      apply();
      if (b.classList.contains('tile') && state.f) document.getElementById('rows').scrollIntoView({ block: 'start' });
    });
  });
  sel.addEventListener('change', function () { state.v = sel.value; apply(); });
  location.hash.replace(/^#/, '').split('&').forEach(function (kv) {
    var p = kv.split('=');
    if (p.length !== 2) return;
    var val = decodeURIComponent(p[1]), fam = val.replace(/[^a-z]/g, '');
    if (p[0] === 'f' && fam && document.querySelector('.chip[data-fam="' + fam + '"]')) state.f = fam;
    if (p[0] === 'v' && [].some.call(sel.options, function (o) { return o.value === val; })) state.v = val;
  });
  if (state.f || state.v) apply(); else stop(rows[0]);

  // ---------------------------------------------------------------- detail of a row: hover, focus, tap
  var cur = null, pinned = false;
  function build(r) {
    var d = D.rows[+r.dataset.i];
    var g = r.parentNode.querySelector('.gn');
    var lay = r.querySelector('.lay');
    tip.textContent = '';
    var h = el('h4');
    [].forEach.call(g.childNodes, function (n) { h.appendChild(n.cloneNode(true)); });
    if (lay.textContent) {
      h.appendChild(document.createTextNode(' · '));
      [].forEach.call(lay.childNodes, function (n) { h.appendChild(n.cloneNode(true)); });
    }
    tip.appendChild(h);
    var s = el('div', 'src');
    s.style.setProperty('--c', r.style.getPropertyValue('--c'));
    s.appendChild(r.querySelector('.pic').cloneNode(true));
    s.appendChild(el('span', null, d.d.toLowerCase() === d.f.toLowerCase() ? d.f : d.f + ' — ' + d.d));
    tip.appendChild(s);
    tip.appendChild(el('div', 'er', 'Observation error: ' + d.e + ' · resampled by ' + d.u + (d.n ? ' · n\u00a0=\u00a0' + d.n : '') + (d.t ? ' · ' + d.t : '')));
    var hasX = d.x.some(function (x) { return x; });
    var heads = d.s === 'none' ? ['Model', ''] : ['Model', 'Score', '90 % interval', 'Bias', 'Pattern'];
    if (!d.n && d.s !== 'none') heads.push('n');
    if (hasX) heads.push('To best, paired');
    var t = el('table'), tr = el('tr');
    var k = heads.length - 1;                                   // narrow screens: the numbers of a model under its name
    t.style.setProperty('--gt', hasX ? 'repeat(' + (k - 1) + ',minmax(0,1fr)) minmax(0,2.7fr)' : 'repeat(' + k + ',minmax(0,1fr))');
    heads.forEach(function (x) { tr.appendChild(el('th', null, x)); });
    t.appendChild(tr);
    D.models.forEach(function (m, i) {
      var c = d.m[i];
      tr = el('tr', d.k[i]);
      var td = el('td');
      td.appendChild(document.querySelector('.mh[data-m="' + i + '"] svg').cloneNode(true));
      td.appendChild(document.createTextNode(m));
      tr.appendChild(td);
      if (!c) {
        td = el('td', null, 'no output' + (d.w[i] ? ': ' + d.w[i] : ''));
        td.colSpan = heads.length - 1;
        tr.appendChild(td);
      } else {
        c.forEach(function (x, j) {
          if (j === 4 && d.n) return;
          tr.appendChild(el('td', null, (j === 0 && d.k[i] === 'tie' ? '= ' : '') + (x || '–')));
        });
        if (hasX) {
          td = el('td', null, d.x[i] ? d.x[i][0] : '');
          if (d.x[i]) td.appendChild(el('span', 'iv', d.x[i][1]));
          tr.appendChild(td);
        }
      }
      t.appendChild(tr);
    });
    tip.appendChild(t);
    var v = { tie: d.h === 'paired' ? 'Tied: the paired 90 % interval of the difference to the best includes 0.' : 'Tied: the 90 % intervals overlap.',
              one: 'Only one model has this output.',
              best: d.h === 'score' ? 'No interval for this row: the score alone decides.' : '' }[d.s];
    if (v) tip.appendChild(el('div', 'vd', v));
    if (d.o) tip.appendChild(el('div', 'nt', 'Note: ' + d.o));
  }
  function place(r) {
    var b = r.getBoundingClientRect(), W = document.documentElement.clientWidth;
    tip.hidden = false;
    var w = tip.offsetWidth, h = tip.offsetHeight;
    var strip = r.querySelector('.strip').getBoundingClientRect();
    var x = Math.max(10, Math.min(strip.left, W - w - 10));
    var below = b.bottom + 6 + h < window.innerHeight || b.top - 6 - h < 0;
    tip.style.left = (x + window.scrollX) + 'px';
    tip.style.top = ((below ? b.bottom + 6 : b.top - 6 - h) + window.scrollY) + 'px';
  }
  function show(r) {
    if (cur === r) return;
    hide(true);
    cur = r;
    r.classList.add('on');
    r.setAttribute('aria-describedby', 'tip');
    build(r);
    place(r);
  }
  function hide(force) {
    if (!cur || (pinned && !force)) return;
    cur.classList.remove('on');
    cur.removeAttribute('aria-describedby');
    cur = null;
    pinned = false;
    tip.hidden = true;
  }
  rows.forEach(function (r) {
    r.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse' && !pinned) show(r); });
    r.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hide(false); });
    r.addEventListener('focus', function () { if (!pinned) show(r); });
    r.addEventListener('blur', function () { hide(false); });
    r.addEventListener('click', function (e) {
      e.stopPropagation();
      if (pinned && cur === r) { hide(true); return; }
      show(r);
      pinned = true;
      stop(r);
    });
    r.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); r.click(); }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        var vis = rows.filter(function (x) { return !x.hidden; });
        var n = vis[vis.indexOf(r) + (e.key === 'ArrowDown' ? 1 : -1)];
        if (n) { e.preventDefault(); hide(true); stop(n); n.focus(); }
      }
    });
  });
  document.addEventListener('click', function () { hide(true); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(true); });
  window.addEventListener('resize', function () { if (cur) place(cur); });
})();
