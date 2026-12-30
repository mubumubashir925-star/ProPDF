'use strict';

/* ══ STATE ═════════════════════════════════════════════════════ */
const ed       = document.getElementById('editor');
const selBlock = document.getElementById('sel-block');
let curLang    = 'en';
let clrMode    = 'txt';
let curTxtClr  = '#1a1209';
let curHlClr   = '#ffe066';
let savedRange = null;
let phCleared  = false;

const FONTS = {
  serif:"'Lora',Georgia,'Times New Roman',serif",
  sans :"'Segoe UI',Arial,Helvetica,sans-serif",
  mono :"'Courier New',Courier,monospace",
  ml   :"'Noto Sans Malayalam',sans-serif",
  ar   :"'Noto Naskh Arabic',serif",
};

const PAL_TXT = [
  '#000000','#1a1a2e','#1a1209','#4a3728','#7a4f1d','#8b1a1a',
  '#1c3a1c','#1a1a5c','#555555','#8b4513','#b5651d','#cc4444',
  '#2d7a2d','#2255aa','#9a6b00','#c9943b','#e0af55','#888888',
  '#ffffff','#f5f0e8','#ffe0b2','#ffcccc','#ccf0cc','#cce5ff',
];
const PAL_HL = [
  '#ffe066','#ffc04d','#ff8c00','#ffaaaa','#ff6b6b','#ee82ee',
  '#90ee90','#00ced1','#add8e6','#b8860b','#40e0d0','#ff69b4',
  'transparent','#ffffff','#f5f5f5','#ffe4b5','#e0ffe0','#e0f0ff',
  '#fffacd','#ffd700','#98fb98','#afeeee','#f0e68c','#dda0dd',
];

try { document.execCommand('styleWithCSS', false, false); } catch(e){}

/* ══ FIXED LAYOUT ══════════════════════════════════════════════ */
function adjustLayout() {
  const h = document.getElementById('top-chrome').getBoundingClientRect().height;
  const wa = document.getElementById('work-area');
  wa.style.marginTop = h + 'px';
  wa.style.height    = `calc(100dvh - ${h}px - 22px)`;
}
new ResizeObserver(adjustLayout).observe(document.getElementById('top-chrome'));
adjustLayout();

/* ══ SELECTION SAVE / RESTORE ══════════════════════════════════ */
function saveSel() {
  const s = window.getSelection();
  if (s && s.rangeCount > 0) savedRange = s.getRangeAt(0).cloneRange();
}
function restoreSel() {
  if (!savedRange) return;
  ed.focus({preventScroll:true});
  try {
    const s = window.getSelection();
    s.removeAllRanges();
    s.addRange(savedRange.cloneRange());
  } catch(e) {}
}

/* ══ TOOLBAR HANDLERS ══════════════════════════════════════════ */
function tbFmt(e, cmd) {
  e.preventDefault();
  restoreSel();
  document.execCommand(cmd, false, null);
  syncTb();
}
function tbUR(e, cmd) {   // Undo/Redo — no keyboard popup
  e.preventDefault();
  document.execCommand(cmd, false, null);
  syncTb(); updateCounts();
}
function tbHR(e) {
  e.preventDefault();
  restoreSel();
  document.execCommand('insertHorizontalRule', false, null);
}

function applyBlock(tag) {
  restoreSel();
  document.execCommand('formatBlock', false, tag);
  setTimeout(() => {
    try {
      const s = window.getSelection();
      if (s && s.rangeCount) {
        const n = s.getRangeAt(0).commonAncestorContainer;
        const blk = n.nodeType === 3 ? n.parentElement : n;
        const r = document.createRange();
        r.selectNodeContents(blk);
        s.removeAllRanges(); s.addRange(r);
        savedRange = r.cloneRange();
      }
    } catch(e) {}
    syncTb();
  }, 0);
}
function applyFont(k) { restoreSel(); document.execCommand('fontName', false, FONTS[k] || FONTS.serif); }
function applySize(v) { restoreSel(); document.execCommand('fontSize', false, v); }

/* ══ COLOR PANEL ════════════════════════════════════════════════ */
function buildPal(mode) {
  const grid = document.getElementById('clr-grid');
  const pal  = mode === 'txt' ? PAL_TXT : PAL_HL;
  const cur  = mode === 'txt' ? curTxtClr : curHlClr;
  grid.innerHTML = '';
  pal.forEach(c => {
    const s = document.createElement('div');
    s.className = 'clr-swatch' + (c === cur ? ' sel' : '');
    s.title = c;
    if (c === 'transparent') {
      s.style.cssText = 'background:repeating-linear-gradient(135deg,#fff 0,#fff 4px,#f00 4px,#f00 8px);border:2px solid #555';
    } else {
      s.style.cssText = `background:${c};${c === '#ffffff' ? 'border:2px solid #555' : ''}`;
    }
    s.onmousedown = (e) => { e.preventDefault(); applyClr(c); };
    grid.appendChild(s);
  });
  document.getElementById('clr-inp').value = (cur === 'transparent' || !cur.startsWith('#')) ? '#ffff00' : cur;
}

function openClr(e, mode) {
  e.preventDefault(); saveSel(); clrMode = mode;
  document.getElementById('clr-panel-title').textContent = mode === 'txt' ? 'Text Color' : 'Highlight Color';
  buildPal(mode);
  const panel = document.getElementById('clr-panel');
  const rect  = e.currentTarget.getBoundingClientRect();
  const pw = 216;
  let left = rect.left;
  if (left + pw > window.innerWidth - 8) left = window.innerWidth - pw - 8;
  panel.style.top  = (rect.bottom + 4) + 'px';
  panel.style.left = Math.max(4, left) + 'px';
  panel.classList.add('open');
}
function closeClr(e) { if (e) e.preventDefault(); document.getElementById('clr-panel').classList.remove('open'); }
function applyClr(c) {
  restoreSel();
  if (clrMode === 'txt') {
    if (c === 'transparent') c = '#000000';
    curTxtClr = c;
    document.getElementById('bar-txt').style.background = c;
    document.execCommand('foreColor', false, c);
  } else {
    curHlClr = c;
    document.getElementById('bar-hl').style.background = c === 'transparent'
      ? 'repeating-linear-gradient(135deg,#888 0,#888 2px,transparent 0,transparent 50%) 0/5px 5px'
      : c;
    document.execCommand('hiliteColor', false, c === 'transparent' ? 'transparent' : c);
  }
  buildPal(clrMode); syncTb();
}
function pickCustom(c) { applyClr(c); }

document.addEventListener('mousedown', e => {
  const p = document.getElementById('clr-panel');
  if (p.classList.contains('open') && !p.contains(e.target) && !e.target.closest('.clr-btn')) closeClr();
}, true);

/* ══ LANGUAGE ════════════════════════════════════════════════ */
function setLang(lang) {
  curLang = lang;
  ed.setAttribute('lang', lang);
  ed.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
  const lbl = { en:'English · LTR', ml:'Malayalam · LTR', ar:'Arabic · RTL' };
  document.getElementById('sb-lang').textContent = lbl[lang] || lang;
  document.querySelectorAll('.lb').forEach(b => b.classList.remove('active'));
  document.getElementById('lb-' + lang)?.classList.add('active');
  syncTb();
}

/* ══ TOOLBAR SYNC ═════════════════════════════════════════════ */
function syncTb() {
  const qs = c => { try { return document.queryCommandState(c); } catch { return false; } };
  const qv = c => { try { return document.queryCommandValue(c).toLowerCase(); } catch { return ''; } };
  [['t-b','bold'],['t-i','italic'],['t-u','underline'],['t-s','strikeThrough'],
   ['t-sub','subscript'],['t-sup','superscript'],
   ['t-ul','insertUnorderedList'],['t-ol','insertOrderedList'],
   ['t-al','justifyLeft'],['t-ac','justifyCenter'],['t-ar','justifyRight'],['t-aj','justifyFull'],
  ].forEach(([id, c]) => document.getElementById(id)?.classList.toggle('active', qs(c)));
  const bm = { h1:'h1',h2:'h2',h3:'h3',h4:'h4',blockquote:'blockquote',pre:'pre' };
  selBlock.value = bm[qv('formatBlock')] || 'p';
}

function updateCounts() {
  const t = ed.innerText || '';
  const w = t.trim() ? t.trim().split(/\s+/).filter(Boolean).length : 0;
  document.getElementById('sb-words').textContent = w + (w === 1 ? ' word' : ' words');
  document.getElementById('sb-chars').textContent = t.length + (t.length === 1 ? ' char' : ' chars');
}

/* ══ MODAL SYSTEM ═════════════════════════════════════════════ */
function uiModal({ icon='', title='', htmlBody='', body='', buttons=[] }) {
  document.getElementById('modal-icon').textContent  = icon;
  document.getElementById('modal-title').textContent = title;
  const bodyEl = document.getElementById('modal-body');
  if (htmlBody) bodyEl.innerHTML = htmlBody;
  else          bodyEl.textContent = body;
  const btnsEl = document.getElementById('modal-btns');
  btnsEl.innerHTML = '';
  buttons.forEach(({ label, cls='mbtn-ok', action }) => {
    const btn = document.createElement('button');
    btn.className = 'mbtn ' + cls;
    btn.textContent = label;
    btn.onclick = () => { closeModal(); action?.(); };
    btnsEl.appendChild(btn);
  });
  document.getElementById('modal-overlay').classList.add('open');
}
function closeModal() { document.getElementById('modal-overlay').classList.remove('open'); }
document.getElementById('modal-overlay').addEventListener('click', e => {
  if (e.target === document.getElementById('modal-overlay')) closeModal();
});

function isDirty() {
  const t = ed.innerText.trim();
  return t && t !== 'Start writing your document here…';
}

/* ══ FIX 3: NEW DOC — with Save option ═══════════════════════ */
function newDoc() {
  if (!isDirty()) { _doNew(); return; }

  uiModal({
    icon: '📄',
    title: 'New Document',
    body: 'What would you like to do with the current document first?',
    buttons: [
      { label: 'Cancel',        cls: 'mbtn-cancel', action: null },
      { label: 'Discard',       cls: 'mbtn-danger',
        action: () => _doNew() },
      { label: '💾 Save & New', cls: 'mbtn-ok',
        action: () => saveProject({ afterSave: _doNew }) },
    ]
  });
}

function _doNew() {
  ed.innerHTML = '<p>Start writing your document here…</p>';
  document.getElementById('doc-title').value = '';
  setLang('en'); selBlock.value = 'p'; updateCounts(); phCleared = false;
}

/* ══ FIX 1: SAVE — asks for name + folder ════════════════════ */
// opts.afterSave: callback to run after successful save
function saveProject(opts = {}) {
  const currentName = document.getElementById('doc-title').value.trim();

  if (!currentName) {
    // Ask for name first
    uiModal({
      icon: '💾',
      title: 'Save Document',
      htmlBody: `
        <div class="modal-field">
          <label>Document name</label>
          <input class="modal-input" id="save-name-inp" type="text"
            placeholder="e.g. My Report" maxlength="120" autocomplete="off"
            onkeydown="if(event.key==='Enter'){document.getElementById('save-confirm-btn').click()}">
        </div>`,
      buttons: [
        { label: 'Cancel', cls: 'mbtn-cancel', action: null },
        { label: 'Save',   cls: 'mbtn-ok',     action: () => {
          const name = document.getElementById('save-name-inp')?.value?.trim();
          if (!name) {
            uiModal({
              icon:'⚠️', title:'Name Required',
              body:'Please enter a name for your document.',
              buttons:[{ label:'OK', action: () => saveProject(opts) }]
            });
            return;
          }
          document.getElementById('doc-title').value = name;
          _doSave(name, opts);
        }},
      ]
    });
    // Focus input and set up confirm button ref
    setTimeout(() => {
      const inp = document.getElementById('save-name-inp');
      if (inp) inp.focus();
      // Tag the save button for Enter key reference
      const btns = document.querySelectorAll('#modal-btns .mbtn');
      btns.forEach(b => { if (b.textContent === 'Save') b.id = 'save-confirm-btn'; });
    }, 60);
    return;
  }

  _doSave(currentName, opts);
}

async function _doSave(title, opts = {}) {
  const data = {
    version: '1.3', app: 'ProPDF', title,
    html: ed.innerHTML, lang: curLang, page: pageCfg,
    savedAt: new Date().toISOString(),
  };
  const json     = JSON.stringify(data, null, 2);
  const safeName = title.replace(/[\\/:*?"<>|]/g, '_') || 'document';

  // Try File System Access API → shows native OS Save dialog with folder chooser
  if ('showSaveFilePicker' in window) {
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: safeName + '.propdf',
        types: [{
          description: 'ProPDF Project File',
          accept: { 'application/json': ['.propdf'] },
        }],
      });
      const writable = await handle.createWritable();
      await writable.write(json);
      await writable.close();
      _afterSave(opts);
      return;
    } catch(e) {
      if (e.name === 'AbortError') return; // user cancelled — don't continue
      // API not fully supported: fall through to download
    }
  }

  // Fallback: trigger browser download (file goes to Downloads folder)
  const blob = new Blob([json], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = safeName + '.propdf';
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
  _afterSave(opts);
}

function _afterSave(opts) {
  const el = document.getElementById('sb-saved');
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 3000);
  if (typeof opts.afterSave === 'function') setTimeout(opts.afterSave, 80);
}

/* ══ OPEN PROJECT ══════════════════════════════════════════════ */
function openFile() { document.getElementById('file-inp').click(); }

function loadFile(e) {
  const file = e.target.files?.[0]; if (!file) return;
  const reader = new FileReader();
  reader.onload = evt => {
    let data;
    try { data = JSON.parse(evt.target.result); }
    catch {
      uiModal({ icon:'⚠️', title:'Invalid File', body:'This is not a valid .propdf file.',
        buttons:[{ label:'OK', cls:'mbtn-ok', action:null }] });
      e.target.value = ''; return;
    }
    const proceed = () => {
      document.getElementById('doc-title').value = data.title || '';
      ed.innerHTML = data.html || '<p></p>';
      setLang(data.lang || 'en');
      updateCounts(); syncTb(); phCleared = true;
      e.target.value = '';
    };
    if (isDirty()) {
      uiModal({
        icon:'📂', title:'Replace Current Document?',
        body:'Opening a file will replace what you are currently editing.',
        buttons:[
          { label:'Cancel',        cls:'mbtn-cancel', action:null },
          { label:'Discard & Open',cls:'mbtn-danger',  action:proceed },
          { label:'💾 Save First',  cls:'mbtn-ok',
            action:()=> saveProject({ afterSave: () => { proceed(); } }) },
        ]
      });
    } else { proceed(); }
  };
  reader.readAsText(file);
}

/* ══ EDITOR EVENTS ═════════════════════════════════════════════ */
ed.addEventListener('input', () => {
  updateCounts();
  clearTimeout(asTimer); asTimer = setTimeout(autoSave, 1800);
});
ed.addEventListener('keyup',   () => { saveSel(); syncTb(); });
ed.addEventListener('mouseup', () => { saveSel(); syncTb(); });
ed.addEventListener('touchend',() => { setTimeout(() => { saveSel(); syncTb(); }, 10); });

ed.addEventListener('paste', e => {
  e.preventDefault();
  const t = (e.clipboardData || window.clipboardData).getData('text/plain');
  if (t) document.execCommand('insertText', false, t);
});

ed.addEventListener('focus', () => {
  if (!phCleared && ed.children.length === 1 && ed.children[0].tagName === 'P' &&
      ed.innerText.trim() === 'Start writing your document here…') {
    ed.innerHTML = '<p></p>'; phCleared = true;
    const r = document.createRange();
    r.setStart(ed.querySelector('p'), 0); r.collapse(true);
    const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
  }
});

document.getElementById('doc-title').addEventListener('input', () => {
  clearTimeout(asTimer); asTimer = setTimeout(autoSave, 1800);
});

/* ══ KEYBOARD SHORTCUTS ════════════════════════════════════════ */
document.addEventListener('keydown', e => {
  const m = e.ctrlKey || e.metaKey;
  if (m && !e.shiftKey && e.key === 's')                    { e.preventDefault(); saveProject(); }
  if (m && !e.shiftKey && e.key === 'p')                    { e.preventDefault(); showPrintModal(); }
  if (m &&  e.shiftKey && e.key.toLowerCase() === 'e')      { e.preventDefault(); showPrintModal(); }
  if (m && !e.shiftKey && e.key.toLowerCase() === 'o')      { e.preventDefault(); openFile(); }
});

/* ══ TOAST ════════════════════════════════════════════════════ */
function showToast(msg) {
  const t = document.getElementById('toast');
  if (msg) t.querySelector('.t-msg').textContent = msg;
  t.classList.add('show'); setTimeout(hideToast, 12000);
}
function hideToast() { document.getElementById('toast').classList.remove('show'); }

/* ══ INIT ══════════════════════════════════════════════════════ */
syncTb(); updateCounts(); 

/* ══ SERVICE WORKER ════════════════════════════════════════════ */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' })
      .then(reg => {
        document.addEventListener('visibilitychange', () => {
          if (!document.hidden) reg.update().catch(() => {});
        });
        function onSt(sw) {
          if (sw.state === 'installed') showToast('App updated! Reload for latest.');
        }
        if (reg.waiting) onSt(reg.waiting);
        reg.addEventListener('updatefound', () => {
          const sw = reg.installing;
          sw.addEventListener('statechange', () => onSt(sw));
        });
      }).catch(e => console.warn('[ProPDF SW]', e));

    navigator.serviceWorker.addEventListener('message', e => {
      if (e.data?.type === 'SW_UPDATED')
        showToast(`Updated to ${e.data.version || 'new version'}!`);
    });
  });
}
