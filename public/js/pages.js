'use strict';
const PAPER = { A4:[210,297], A3:[297,420], A5:[148,210], Letter:[215.9,279.4], Legal:[215.9,355.6] };
const DEF_PAGE = { size:'A4', or:'p', mar:'18', num:'1' };
var pageCfg = { ...DEF_PAGE };
const $ = id => document.getElementById(id);
const dims = () => { const d = PAPER[pageCfg.size]; return pageCfg.or === 'l' ? [d[1], d[0]] : d; };

/* Split a block: the part that fits stays in body, the rest is returned */
function splitBlock(el, body) {
  const pts = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let t; (t = walk.nextNode());)
    for (const m of t.data.matchAll(/\s+/g)) pts.push([t, m.index + m[0].length]);
  const part = (i, head) => {
    const r = document.createRange(); r.selectNodeContents(el);
    head ? r.setEnd(...pts[i]) : r.setStart(...pts[i]);
    const c = el.cloneNode(false); c.appendChild(r.cloneContents()); return c;
  };
  let lo = 0, hi = pts.length - 1, best = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1, c = part(mid, true);
    body.appendChild(c);
    if (body.scrollHeight <= body.clientHeight + 1) { best = mid; lo = mid + 1; } else hi = mid - 1;
    c.remove();
  }
  if (best < 0) return null;
  const head = part(best, true), tail = part(best, false);
  body.appendChild(head);
  if (el.tagName === 'OL') tail.start = (el.start || 1) + head.children.length - 1;
  return tail;
}

function paginate() {
  const [w, h] = dims(), m = +pageCfg.mar, box = $('measure'), sheets = [];
  box.innerHTML = '';
  const newBody = () => {
    const s = document.createElement('div'); s.className = 'sheet';
    s.style.cssText = `width:${w}mm;height:${h - .3}mm;padding:${m}mm`;
    const b = document.createElement('div'); b.className = 'doc';
    b.lang = curLang; b.dir = curLang === 'ar' ? 'rtl' : 'ltr';
    s.appendChild(b); box.appendChild(s); sheets.push(s); return b;
  };
  let body = newBody(), loose = null;
  const queue = [];
  ed.childNodes.forEach(n => {
    if (n.nodeType === 1 && /^(P|DIV|H[1-6]|UL|OL|BLOCKQUOTE|PRE|HR)$/.test(n.tagName)) { queue.push(n.cloneNode(true)); loose = null; }
    else if (n.nodeType === 1 || n.textContent.trim()) {
      if (!loose) queue.push(loose = document.createElement('p'));
      loose.appendChild(n.cloneNode(true));
    }
  });
  while (queue.length && sheets.length < 500) {
    const el = queue.shift();
    body.appendChild(el);
    if (body.scrollHeight <= body.clientHeight + 1) continue;
    el.remove();
    const rest = splitBlock(el, body);
    if (rest) { queue.unshift(rest); body = newBody(); }
    else if (body.childNodes.length) { queue.unshift(el); body = newBody(); }
    else body.appendChild(el);
  }
  if (pageCfg.num === '1') sheets.forEach((s, i) => {
    const n = document.createElement('span');
    n.style.bottom = m / 3 + 'mm'; n.textContent = `${i + 1} / ${sheets.length}`; s.appendChild(n);
  });
  return sheets;
}

function fitPreview() {
  $('pv-pages').style.zoom = Math.min(1, (innerWidth - 30) / (dims()[0] * 96 / 25.4));
}
async function renderPreview() {
  await document.fonts.ready;
  const s = paginate();
  $('pv-pages').replaceChildren(...s);
  $('pv-count').textContent = s.length + (s.length === 1 ? ' page' : ' pages');
  fitPreview();
}
function openPreview() {
  for (const k in pageCfg) $('pv-' + k).value = pageCfg[k];
  DD.forEach(f => f());
  $('preview').classList.add('open'); renderPreview();
}
function closePreview() { $('preview').classList.remove('open'); }
function showPrintModal() { openPreview(); }
['size','or','mar','num'].forEach(k => $('pv-' + k).onchange = e => { pageCfg[k] = e.target.value; autoSave(); renderPreview(); });
addEventListener('resize', () => { if ($('preview').classList.contains('open')) fitPreview(); });

addEventListener('beforeprint', () => {
  const [w, h] = dims();
  let st = $('page-rule');
  if (!st) { st = document.createElement('style'); st.id = 'page-rule'; document.head.appendChild(st); }
  st.textContent = `@page{size:${w}mm ${h}mm;margin:0}`;
  $('print-root').replaceChildren(...paginate());
  document.title = $('doc-title').value || 'Document';
});

function downloadPdf() {
  const go = () => makePdf($('pdf-name').value.trim().replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|]/g, '_') || 'document');
  uiModal({ icon:'📄', title:'PDF file name', htmlBody:'<input class="modal-input" id="pdf-name" autocomplete="off">', buttons:[
    { label:'Cancel', cls:'mbtn-cancel' }, { label:'Download', action:go }] });
  const i = $('pdf-name');
  i.value = $('doc-title').value || 'document';
  i.onkeydown = e => { if (e.key === 'Enter') { closeModal(); go(); } };
  i.focus(); i.select();
}

async function makePdf(name) {
  const btn = $('pv-dl'); btn.disabled = true;
  try {
    await renderPreview();
    const [w, h] = dims(), sheets = [...$('pv-pages').children];
    const o = w > h ? 'landscape' : 'portrait';
    const pdf = new jspdf.jsPDF({ unit:'mm', format:[w, h], orientation:o });
    $('pv-pages').style.zoom = 1;
    for (let i = 0; i < sheets.length; i++) {
      btn.textContent = `${i + 1}/${sheets.length}…`;
      const c = await html2canvas(sheets[i], { scale:2, backgroundColor:'#fff' });
      if (i) pdf.addPage([w, h], o);
      pdf.addImage(c.toDataURL('image/jpeg', .92), 'JPEG', 0, 0, w, h);
      c.width = 0;
    }
    pdf.save(name + '.pdf');
  } catch (e) {
    uiModal({ icon:'⚠️', title:'PDF not created', body:'Try the Print button instead. ' + e.message, buttons:[{ label:'OK' }] });
  }
  btn.disabled = false; btn.textContent = 'Download PDF'; fitPreview();
}
