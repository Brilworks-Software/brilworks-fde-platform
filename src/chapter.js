// Turns a chapter written in a small Markdown (src/chapters/NN.md) into HTML. Everything is escaped first.
// "# " starts a topic, "## " a part. Also: lists, tables, ``` code, > notes, :::flow diagrams and ?? quick checks.
const files = import.meta.glob('./chapters/*.md', { query: '?raw', import: 'default' });
const loaded = {};
export const hasChapters = n => `./chapters/${String(n).padStart(2, '0')}.md` in files;
export async function loadChapters(n) {
  if (loaded[n]) return loaded[n];
  const text = await files[`./chapters/${String(n).padStart(2, '0')}.md`]();
  return loaded[n] = text.split(/^# .*\n/m).slice(1);
}
export const chapters = n => loaded[n];

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const inline = s => s.split(/(`[^`]+`)/).map(p => p.length > 2 && p[0] === '`' && p.at(-1) === '`' ? `<code>${esc(p.slice(1, -1))}</code>` : esc(p).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')).join('');
const KEYS = 'def|class|return|if|elif|else|for|while|in|not|and|or|is|None|True|False|try|except|raise|import|from|as|with|assert|lambda|const|let|function|async|await|new|type|interface|export|SELECT|FROM|WHERE|JOIN|ON|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE';
const colour = (code, lang) => {
  if (lang === 'text' || lang === 'output') return esc(code);
  const re = new RegExp(`("(?:[^"\\\\\\n]|\\\\.)*"|'(?:[^'\\\\\\n]|\\\\.)*')|(${lang === 'sql' ? '--' : /^(ts|js|typescript|json)$/.test(lang) ? '//' : '#'}[^\\n]*)|\\b(${KEYS})\\b`, 'g');
  let out = '', at = 0;
  for (const m of code.matchAll(re)) { out += esc(code.slice(at, m.index)) + `<span class="${m[1] ? 's' : m[2] ? 'c' : 'k'}">${esc(m[0])}</span>`; at = m.index + m[0].length; }
  return out + esc(code.slice(at));
};
const flow = (caption, rows) => `<figure class="flow">${rows.map(r => `<div class="fr">${r.split(/\s*(-\[[^\]]*\]->|->)\s*/).map((p, i) => i % 2 ? `<span class="fa">${p === '->' ? '' : `<small>${esc(p.slice(2, -3))}</small>`}</span>` : `<span class="fn ${p[0] === '!' ? 'bad' : p[0] === '+' ? 'good' : ''}">${esc(p.replace(/^[!+]/, ''))}</span>`).join('')}</div>`).join('')}<figcaption>${esc(caption)}</figcaption></figure>`;

// returns { html, parts: [heading, ...] }
export function chapterHtml(text) {
  const L = text.split('\n'), out = [], parts = []; let i = 0, quiz = 0;
  const take = test => { const a = []; while (i < L.length && test(L[i])) a.push(L[i++]); return a; };
  while (i < L.length) {
    const l = L[i];
    if (!l.trim()) { i++; continue; }
    if (l.startsWith('```')) {
      const [, lang, title] = /^```(\w*)\s*(.*)$/.exec(l); i++; const code = take(x => x !== '```').join('\n'); i++;
      out.push(lang === 'output' ? `<div class="out"><span>Output</span><pre>${esc(code)}</pre></div>` : `<div class="code"><span class="ct">${esc(title || lang)}</span><button data-copy>Copy</button><pre>${colour(code, lang)}</pre></div>`);
    } else if (l.startsWith(':::flow')) { i++; const rows = take(x => x !== ':::'); i++; out.push(flow(l.slice(8), rows)); }
    else if (l.startsWith('### ')) { out.push(`<h3>${inline(l.slice(4))}</h3>`); i++; }
    else if (l.startsWith('## ')) { out.push(`<h2 id="part-${parts.length}" tabindex="-1">${inline(l.slice(3))}</h2>`); parts.push(l.slice(3)); i++; }
    else if (l.startsWith('?? ')) {
      if (!quiz++) { out.push(`<h2 id="part-${parts.length}" tabindex="-1">Quick check</h2>`); parts.push('Quick check'); }
      i++; const opts = take(x => /^[-+] /.test(x));
      out.push(`<div class="quiz" role="group" aria-label="${esc(l.slice(3))}"><p><b>${inline(l.slice(3))}</b></p>${opts.map(o => { const [a, why] = o.slice(2).split(' | '); return `<button type="button" data-right="${o[0] === '+' ? 1 : ''}" data-why="${esc(why)}">${inline(a)}</button>`; }).join('')}<p class="why" role="status"></p></div>`);
    } else if (l.startsWith('|')) {
      const r = take(x => x.startsWith('|')).filter(x => !/^[|\s:-]+$/.test(x)).map(x => x.slice(1, -1).split('|').map(c => inline(c.trim())));
      out.push(`<div class="scroll"><table><thead><tr>${r[0].map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${r.slice(1).map(x => `<tr>${x.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
    } else if (/^- /.test(l)) out.push(`<ul>${take(x => /^- /.test(x)).map(x => `<li>${inline(x.slice(2))}</li>`).join('')}</ul>`);
    else if (/^\d+\. /.test(l)) out.push(`<ol>${take(x => /^\d+\. /.test(x)).map(x => `<li>${inline(x.replace(/^\d+\. /, ''))}</li>`).join('')}</ol>`);
    else if (l.startsWith('> ')) out.push(`<p class="tip">${inline(take(x => x.startsWith('> ')).map(x => x.slice(2)).join(' '))}</p>`);
    else out.push(`<p>${inline(take(x => x.trim() && !/^(```|:::|#|\?\? |\||> |- |\d+\. )/.test(x)).join(' '))}</p>`);
  }
  return { html: out.join('\n'), parts };
}
export function wireQuiz(box) {
  box.querySelectorAll('.quiz button').forEach(b => b.onclick = () => { const q = b.parentElement, right = !!b.dataset.right; b.classList.add(right ? 'right' : 'wrong'); b.setAttribute('aria-pressed', 'true'); const w = q.querySelector('.why'); w.textContent = b.dataset.why; w.className = 'why ' + (right ? 'right' : 'wrong'); if (right) q.querySelectorAll('button').forEach(x => x.disabled = true); });
}
