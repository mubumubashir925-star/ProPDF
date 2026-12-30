'use strict';
const DD = [];
function closeDD() { document.querySelector('.dd')?.remove(); }
document.querySelectorAll('select').forEach(sel => {
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'tb-sel';
  if (sel.id.startsWith('sel-')) btn.id = sel.id + '-btn';
  const label = () => btn.textContent = sel.selectedOptions[0]?.textContent || '';
  sel.hidden = true; sel.after(btn); label(); DD.push(label);
  btn.onmousedown = e => e.preventDefault();   // keeps the text selection
  btn.onclick = () => {
    closeDD();
    const menu = document.createElement('div'); menu.className = 'dd';
    [...sel.options].forEach(o => {
      const b = document.createElement('button');
      b.textContent = o.textContent;
      if (o.selected) b.className = 'on';
      if (sel.id === 'sel-font') b.style.fontFamily = FONTS[o.value];
      if (sel.id === 'sel-block') b.style.fontSize = ({h1:'21px',h2:'18px',h3:'16px',h4:'14px'})[o.value] || '';
      b.onmousedown = e => e.preventDefault();
      b.onclick = () => { closeDD(); sel.value = o.value; label(); sel.dispatchEvent(new Event('change')); };
      menu.appendChild(b);
    });
    document.body.appendChild(menu);
    const r = btn.getBoundingClientRect();
    menu.style.top = r.bottom + 4 + 'px';
    menu.style.left = Math.max(4, Math.min(r.left, innerWidth - menu.offsetWidth - 8)) + 'px';
  };
});
document.addEventListener('pointerdown', e => { if (!e.target.closest('.dd')) closeDD(); });

/* dropdowns show the style of the current selection */
const baseSync = syncTb;
syncTb = function () {
  baseSync();
  let n = window.getSelection().anchorNode;
  if (n && ed.contains(n)) {
    if (n.nodeType === 3) n = n.parentElement;
    const st = getComputedStyle(n), pt = parseFloat(st.fontSize) * .75;
    const sizes = [8,10,12,14,18,24,36];
    const near = sizes.reduce((a, b) => Math.abs(b - pt) < Math.abs(a - pt) ? b : a);
    document.getElementById('sel-size').value = sizes.indexOf(near) + 1;
    const f = st.fontFamily.split(',')[0];
    document.getElementById('sel-font').value = /Lora/.test(f) ? 'serif' : /Segoe/.test(f) ? 'sans' : /Courier/.test(f) ? 'mono' : /Malayalam/.test(f) ? 'ml' : /Naskh/.test(f) ? 'ar' : 'serif';
  }
  DD.forEach(f => f());
};
document.addEventListener('selectionchange', () => {
  const s = window.getSelection();
  if (s.rangeCount && ed.contains(s.anchorNode)) { saveSel(); syncTb(); }
});

applyBlock = function (tag) {
  restoreSel();
  document.execCommand('formatBlock', false, tag);
  let n = window.getSelection().anchorNode;
  while (n && n.parentNode !== ed) n = n.parentNode;
  n?.querySelectorAll?.('font[size]').forEach(f => f.removeAttribute('size'));
  ed.dispatchEvent(new Event('input')); syncTb();
};
