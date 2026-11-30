/* BioExpRef: filterable table of published experimental measurements. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var TECH = [['', 'All'], ['SAXS', 'SAXS'], ['smFRET', 'smFRET'], ['NMR', 'NMR'], ['Phase separation', 'Saturation concentration']];
  var rows = [], tech = '', open = null;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function repo(id) {
    if (!id) return null;
    var a = el('a', '', /^SASD/.test(id) ? 'SASBDB ' + id : 'BMRB ' + id);
    a.title = 'Open the repository entry';
    a.href = /^SASD/.test(id) ? 'https://www.sasbdb.org/data/' + id + '/' : 'https://bmrb.io/data_library/summary/index.php?bmrbId=' + id;
    a.target = '_blank'; a.rel = 'noopener'; return a;
  }
  /* each cited paper as a link to its DOI; short = "Author et al., year" */
  function cites(parent, r, short) {
    var c = r.source.split(';'), d = r.source_doi ? r.source_doi.split(';') : [];
    c.forEach(function (t, i) {
      t = t.trim(); if (!t) return;
      if (i) parent.appendChild(document.createTextNode('; '));
      var label = short ? t.replace(/^([^,]+),.*\((\d{4})\)$/, '$1 $2') : t, doi = (d[i] || '').trim();
      if (!doi) { parent.appendChild(document.createTextNode(label)); return; }
      var a = el('a', '', label); a.href = 'https://doi.org/' + doi; a.target = '_blank'; a.rel = 'noopener'; a.title = t; parent.appendChild(a);
    });
  }
  function pair(dl, k, v) { dl.appendChild(el('dt', '', k)); dl.appendChild(el('dd', '', v)); }
  /* compact conditions: temperature, pH, salt or ionic strength */
  function cond(r) {
    var o = [];
    if (r.temperature_K) o.push(r.temperature_K + ' K');
    if (r.pH) o.push('pH ' + r.pH);
    if (r.salt) o.push(r.salt); else if (r.ionic_strength_mM) o.push('I = ' + r.ionic_strength_mM + ' mM');
    return o.join(', ');
  }
  function value(r) {
    if (r.value === '') return r.profile ? 'per residue (CSV)' : r.repository_id ? 'in repository' : 'in source';
    return r.value + (r.unit && r.unit !== 'fraction' ? ' ' + r.unit : '');
  }
  function tabs() {
    TECH.forEach(function (t) {
      var n = t[0] ? rows.filter(function (r) { return r.technique === t[0]; }).length : rows.length;
      var b = el('button', 'atl-tab', t[1] + ' (' + n + ')'); b.type = 'button'; b.setAttribute('role', 'tab'); b.dataset.k = t[0];
      b.addEventListener('click', function () { tech = t[0]; open = null; observables(); render(); });
      $('exp-tabs').appendChild(b);
    });
  }
  function modKind(r) { return r.modification ? r.modification.split(/[:( ]/)[0] : ''; }
  function observables() {
    var s = $('exp-obs'), seen = {};
    s.length = 1;
    var m = $('exp-mod'), mk = {}; m.length = 2;
    rows.forEach(function (r) { var k = modKind(r); if (k && (!tech || r.technique === tech) && !mk[k]) { mk[k] = 1; m.appendChild(new Option(k.charAt(0).toUpperCase() + k.slice(1), k)); } });
    rows.forEach(function (r) { if ((!tech || r.technique === tech) && !seen[r.observable]) { seen[r.observable] = 1; s.appendChild(new Option(r.observable.charAt(0).toUpperCase() + r.observable.slice(1), r.observable)); } });
  }
  function render() {
    Array.from($('exp-tabs').children).forEach(function (b) { b.setAttribute('aria-selected', b.dataset.k === tech ? 'true' : 'false'); });
    var q = $('exp-q').value.trim().toLowerCase(), obs = $('exp-obs').value, sort = $('exp-sort').value, mod = $('exp-mod').value;
    var list = rows.filter(function (r) {
      return (!tech || r.technique === tech) && (!mod || (mod === 'any' ? !!r.modification : modKind(r) === mod)) && (!obs || r.observable === obs || (obs === 'mean helicity' && /mean helicity/.test(r.observable)) || (obs === 'chemical shifts' && /^chemical shifts/.test(r.observable))) &&
        (!q || (r.system + ' ' + r.detail + ' ' + r.source + ' ' + r.repository_id + ' ' + r.observable + ' ' + r.sample + ' ' + r.organism + ' ' + r.uniprot + ' ' + r.conditions + ' ' + r.salt + ' ' + r.modification).toLowerCase().indexOf(q) >= 0);
    });
    if (sort === 'system') list.sort(function (a, b) { return a.system.localeCompare(b.system, undefined, { numeric: true }) || a.detail.localeCompare(b.detail, undefined, { numeric: true }); });
    if (sort === 'up' || sort === 'down') list.sort(function (a, b) {
      var x = a.value === '' ? NaN : +a.value, y = b.value === '' ? NaN : +b.value;
      if (isNaN(x) || isNaN(y)) return isNaN(x) - isNaN(y);
      return sort === 'up' ? x - y : y - x;
    });
    if (sort === 'temp') list.sort(function (a, b) { var x = +a.temperature_K || Infinity, y = +b.temperature_K || Infinity; return x - y; });
    $('exp-count').textContent = list.length + (list.length === 1 ? ' measurement' : ' measurements') + (list.length < rows.length ? ' of ' + rows.length : '');
    var body = $('exp-body'); body.textContent = '';
    list.forEach(function (r) {
      var tr = el('tr', 'exp-row'); tr.tabIndex = 0; tr.setAttribute('aria-expanded', open === r.id ? 'true' : 'false');
      tr.appendChild(el('th', '', r.system)).scope = 'row';
      tr.appendChild(el('td', '', r.detail));
      tr.appendChild(el('td', '', r.technique === 'Phase separation' ? 'Phase separation' : r.technique));
      tr.appendChild(el('td', '', r.observable));
      tr.appendChild(el('td', 'exp-num' + (r.value === '' ? ' exp-none' : ''), value(r)));
      var c = cond(r); tr.appendChild(el('td', 'exp-cond' + (c ? '' : ' exp-none'), c || (r.conditions ? 'see entry' : 'not yet added')));
      var src = el('td', 'exp-src'), link = repo(r.repository_id);
      if (r.source) cites(src, r, true);
      if (link) { if (r.source) src.appendChild(el('br')); src.appendChild(link); }
      Array.from(src.querySelectorAll('a')).forEach(function (x) { x.addEventListener('click', function (e) { e.stopPropagation(); }); });
      tr.appendChild(src);
      function toggle() { open = open === r.id ? null : r.id; render(); }
      tr.addEventListener('click', toggle);
      tr.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
      body.appendChild(tr);
      if (open === r.id) {
        var d = el('tr', 'exp-more'), td = el('td'); td.colSpan = 7;
        var dl = el('dl');
        dl.appendChild(el('dt', '', 'Entry')); dl.appendChild(el('dd', '', r.id));
        var dd = el('dd'); cites(dd, r, false);
        var rl = repo(r.repository_id); if (rl) { if (r.source) dd.appendChild(document.createTextNode('; ')); dd.appendChild(rl); }
        if (r.rg_mff) { pair(dl, 'Refined Rg', r.rg_mff + ' ± ' + r.rg_mff_err + ' Å, ν = ' + r.nu_mff); pair(dl, 'Refinement', r.mff_note); }
        if (r.curve) { dl.appendChild(el('dt', '', 'Scattering curve')); var cf = el('dd'); var ca = el('a', '', 'Download q, I(q), error (STARLING data set)'); ca.href = r.curve; ca.setAttribute('download', ''); cf.appendChild(ca); dl.appendChild(cf); }
        if (r.modification) pair(dl, 'Modification', r.modification);
        if (r.sample) pair(dl, 'Sample', r.sample);
        if (r.organism) pair(dl, 'Organism', r.organism);
        if (r.uniprot) { var u = el('a', '', r.uniprot); u.href = 'https://www.uniprot.org/uniprotkb/' + r.uniprot.split('-')[0] + '/entry'; u.target = '_blank'; u.rel = 'noopener'; dl.appendChild(el('dt', '', 'UniProt')); dl.appendChild(el('dd')).appendChild(u); }
        if (r.temperature_K) pair(dl, 'Temperature', r.temperature_K + ' K (' + (Math.round((+r.temperature_K - 273.15) * 10) / 10) + ' °C)');
        if (r.pH) pair(dl, 'pH', r.pH);
        if (r.salt) pair(dl, 'Salt', r.salt);
        if (r.ionic_strength_mM) pair(dl, 'Ionic strength', r.ionic_strength_mM + ' mM');
        if (r.conditions) pair(dl, /^SASD/.test(r.repository_id) ? 'Buffer' : 'As deposited', r.conditions);
        if (r.sequence) { dl.appendChild(el('dt', '', 'Sequence')); var sq = el('dd'); sq.appendChild(el('code', 'exp-seq', r.sequence)); sq.appendChild(el('span', 'exp-len', ' ' + r.sequence.length + ' residues, as deposited')); dl.appendChild(sq); }
        if (r.profile) { dl.appendChild(el('dt', '', 'Profile')); var pf = el('dd'); var pa = el('a', '', /helicity/.test(r.observable) ? 'Download per-residue helicity (CSV)' : 'Download per-residue I/I0 (CSV)'); pa.href = r.profile; pa.setAttribute('download', ''); pf.appendChild(pa); dl.appendChild(pf); }
        dl.appendChild(el('dt', '', 'Source')); dl.appendChild(dd);
        if (r.note) { dl.appendChild(el('dt', '', 'Note')); dl.appendChild(el('dd', '', r.note)); }
        td.appendChild(dl); d.appendChild(td); body.appendChild(d);
      }
    });
    if (!list.length) { var e = el('tr'), c = el('td', 'exp-empty', 'No measurements match these filters.'); c.colSpan = 7; e.appendChild(c); body.appendChild(e); }
  }
  fetch('expdata/index.json').then(function (r) { return r.json(); }).then(function (d) {
    rows = d.rows.map(function (a) { var o = {}; d.keys.forEach(function (k, i) { o[k] = a[i]; }); return o; });
    var ul = $('exp-stats');
    [[rows.length, 'measurements']].concat(TECH.slice(1).map(function (t) { return [rows.filter(function (r) { return r.technique === t[0]; }).length, t[1]]; })).forEach(function (s) {
      var li = el('li'); li.appendChild(el('strong', '', String(s[0]))); li.appendChild(el('span', '', s[1])); ul.appendChild(li);
    });
    tabs(); observables(); render();
    ['exp-q', 'exp-obs', 'exp-mod', 'exp-sort'].forEach(function (id) { $(id).addEventListener('input', function () { open = null; render(); }); });
  }).catch(function () { $('exp-count').textContent = 'The collection could not be loaded.'; });
})();
