'use strict';
const KEY = 'propdf_docs', CUR = 'propdf_cur';
const readDocs = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
function writeDocs(d) {
  try { localStorage.setItem(KEY, JSON.stringify(d)); return true; }
  catch { uiModal({ icon:'⚠️', title:'Storage full', body:'Auto-save failed. Save this document as a file.', buttons:[{ label:'OK' }] }); return false; }
}
let docId = Date.now();

function autoSave() {
  clearTimeout(asTimer);
  const title = $('doc-title').value, text = ed.innerText.trim();
  const docs = readDocs(), old = docs.find(d => d.id === docId);
  if (!old && !title && (!text || text === 'Start writing your document here…')) return;
  const doc = { id:docId, title, html:ed.innerHTML, lang:curLang, page:pageCfg, ts:Date.now() };
  writeDocs([doc, ...docs.filter(d => d.id !== docId)]);
  try { localStorage.setItem(CUR, docId); } catch {}
}
function showDoc(d) {
  docId = d.id || Date.now();
  $('doc-title').value = d.title || '';
  ed.innerHTML = d.html || '<p></p>';
  pageCfg = { ...DEF_PAGE, ...d.page };
  setLang(d.lang || 'en'); updateCounts(); phCleared = !!d.html;
}
function newDoc() {
  autoSave(); showDoc({ html:'<p>Start writing your document here…</p>' }); phCleared = false;
}
function loadFile(e) {
  const file = e.target.files?.[0]; if (!file) return;
  file.text().then(t => {
    const d = JSON.parse(t);
    autoSave(); showDoc({ ...d, id:Date.now() }); autoSave();
  }).catch(() => uiModal({ icon:'⚠️', title:'Invalid File', body:'This is not a valid .propdf file.', buttons:[{ label:'OK' }] }));
  e.target.value = '';
}
function showDocs() {
  autoSave();
  uiModal({ icon:'🗂', title:'My Documents', htmlBody:'<div id="dlist" style="max-height:50vh;overflow:auto"></div>', buttons:[{ label:'Close', cls:'mbtn-cancel' }] });
  const list = $('dlist'), docs = readDocs();
  if (!docs.length) list.textContent = 'No documents yet. Start typing and it is saved here.';
  docs.forEach(d => {
    const row = document.createElement('div'); row.className = 'drow';
    const add = (text, fn) => {
      const b = document.createElement('button'); b.className = 'mbtn mbtn-sec'; b.textContent = text; b.onclick = fn; row.appendChild(b);
    };
    add((d.title || 'Untitled') + ' · ' + new Date(d.ts).toLocaleDateString(), () => { closeModal(); showDoc(d); autoSave(); });
    add('✏️', () => renameDoc(d));
    add('🗑', () => uiModal({ icon:'🗑', title:'Delete document?', body:d.title || 'Untitled', buttons:[
      { label:'Cancel', cls:'mbtn-cancel', action:showDocs },
      { label:'Delete', cls:'mbtn-danger', action:() => {
        writeDocs(readDocs().filter(x => x.id !== d.id));
        if (d.id === docId) { docId = Date.now(); showDoc({ id:docId }); }
        showDocs();
      } }] }));
    list.appendChild(row);
  });
}
function renameDoc(d) {
  uiModal({ icon:'✏️', title:'Rename', htmlBody:'<input class="modal-input" id="rn">', buttons:[
    { label:'Cancel', cls:'mbtn-cancel', action:showDocs },
    { label:'Rename', action:() => {
      const title = $('rn').value.trim();
      if (d.id === docId) $('doc-title').value = title;
      writeDocs(readDocs().map(x => x.id === d.id ? { ...x, title } : x));
      showDocs();
    } }] });
  $('rn').value = d.title || ''; $('rn').focus();
}

/* start: reopen last document; bring over the old auto-save once */
try {
  const old = JSON.parse(localStorage.getItem('propdf_as'));
  if (old && writeDocs([{ ...old, id:old.ts || Date.now() }, ...readDocs()])) localStorage.removeItem('propdf_as');
} catch {}
const docs0 = readDocs();
const last = docs0.find(d => d.id == localStorage.getItem(CUR)) || docs0[0];
if (last) showDoc(last);
addEventListener('pagehide', autoSave);
