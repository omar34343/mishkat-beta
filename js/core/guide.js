// عارض موحّد لأقسام الأدلة الإرشادية (الصلاة، العمرة والحج)
import { $, $$, esc, store, copy } from './util.js';

export function renderGuide(view, { title, sub, data, key, simLink, arg }) {
  let cur = data.some(d => d.id === arg) ? arg : store.get(key, data[0].id);
  view.innerHTML = `
  <div class="page-head"><h1>${esc(title)}</h1><p>${esc(sub)}</p></div>
  <div class="tabs" role="tablist">${data.map(d => `<button role="tab" data-id="${d.id}">${esc(d.title)}</button>`).join('')}</div>
  <div id="gBody"></div>`;
  const show = (id) => {
    cur = id; store.set(key, id);
    $$('.tabs button', view).forEach(b => b.classList.toggle('on', b.dataset.id === id));
    const d = data.find(x => x.id === id);
    $('#gBody', view).innerHTML = `
      <p class="note">${esc(d.intro)}</p>
      ${d.table ? `<div class="scroll card" style="margin:12px 0"><table><thead><tr>${d.table.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${d.table.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}
      ${d.steps ? `<div class="steps" style="margin:12px 0">${d.steps.map(s => `<div class="step"><div><h4>${esc(s.t)}</h4><p>${esc(s.d)}</p>${s.say ? `<p class="say">${esc(s.say)} <button class="btn sm ghost" data-say="${esc(s.say)}">نسخ</button></p>` : ''}</div></div>`).join('')}</div>` : ''}
      ${(d.lists || []).map(l => `<div class="card" style="margin:12px 0"><h3>${esc(l.t)}</h3><ul class="list">${l.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>`).join('')}
      ${d.notes ? `<div class="note">${esc(d.notes)}</div>` : ''}
      ${simLink ? `<div class="row" style="margin-top:14px">${simLink(d.id)}</div>` : ''}`;
  };
  $$('.tabs button', view).forEach(b => b.onclick = () => show(b.dataset.id));
  view.addEventListener('click', e => { const b = e.target.closest('[data-say]'); if (b) copy(b.dataset.say); });
  show(cur);
}
