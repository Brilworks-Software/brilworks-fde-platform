// Runs one piece of learner code in a worker, so a loop that never ends can be stopped.
const CDN = 'https://cdn.jsdelivr.net/npm/';
const say = (text) => postMessage({ out: text });
const show = (v) => {
  if (typeof v === 'string') return v;
  if (v instanceof Error) return `${v.name}: ${v.message}`;
  if (v instanceof Map) v = Object.fromEntries(v);
  if (v instanceof Set) v = [...v];
  try { return JSON.stringify(v, null, 2) ?? String(v); } catch { return String(v); }
};

async function js(code, ts) {
  if (ts) {
    importScripts(CDN + 'typescript@5.4.5/lib/typescript.js');
    const r = self.ts.transpileModule(code, { reportDiagnostics: true, compilerOptions: { target: 'ES2022', module: 'ESNext' } });
    if (r.diagnostics.length) throw new SyntaxError(r.diagnostics.map((d) => self.ts.flattenDiagnosticMessageText(d.messageText, '\n')).join('\n'));
    code = r.outputText.replace(/^export\s*\{\s*\};?\s*$/m, '');
  }
  for (const k of ['log', 'info', 'warn', 'error']) console[k] = (...a) => say(a.map(show).join(' ') + '\n');
  postMessage({ ready: 1 });
  await new (async () => {}).constructor(code)();
}

async function sql(code) {
  importScripts(CDN + 'sql.js@1.10.3/dist/sql-asm.js');
  const db = new (await initSqlJs()).Database();
  postMessage({ ready: 1 });
  for (const st of db.iterateStatements(code)) {
    const rows = [], cols = st.getColumnNames();
    while (st.step()) if (rows.length < 200) rows.push(st.get().map((x) => (x === null ? 'NULL' : String(x))));
    if (!cols.length) continue;
    const w = cols.map((c, i) => Math.min(40, Math.max(c.length, ...rows.map((r) => r[i].length))));
    const line = (r) => r.map((x, i) => x.padEnd(w[i])).join('  ').trimEnd() + '\n';
    say(line(cols) + w.map((n) => '-'.repeat(n)).join('  ') + '\n' + rows.map(line).join('') + `(${rows.length} row${rows.length === 1 ? '' : 's'})\n\n`);
  }
}

function python(code) {
  return new Promise((finish) => {
  importScripts(CDN + 'brython@3.12.5/brython.js', CDN + 'brython@3.12.5/brython_stdlib.js');
  self.pyOut = say;
  self.pyCode = code;
  self.pyDone = finish;
  postMessage({ ready: 1 });
  // sets the start-up options that runPythonSource expects
  brython({ debug: 1, indexeddb: false });
  __BRYTHON__.runPythonSource(`
import sys, traceback
from browser import self as page
class Out:
    def write(self, text):
        page.pyOut(str(text))
    def flush(self):
        pass
sys.stdout = sys.stderr = Out()
if "json" in page.pyCode:
    # make bad JSON raise the same error type as standard Python
    import json
    plain_loads = json.loads
    def loads(text, *args, **kwargs):
        try:
            return plain_loads(text, *args, **kwargs)
        except TypeError:
            raise
        except Exception as error:
            raise json.JSONDecodeError(str(error).split(": line")[0], text, 0) from None
    json.loads = loads
try:
    exec(compile(page.pyCode, "main.py", "exec"), {"__name__": "__main__"})
except SystemExit:
    pass
except BaseException as e:
    lines = [n for n in traceback.format_exc().splitlines() if "main.py" in n]
    page.pyOut((lines[-1].strip() + "\\n" if lines else "") + type(e).__name__ + ": " + str(e) + "\\n")
finally:
    page.pyDone()
`, 'runner');
  });
}

onmessage = async ({ data }) => {
  try {
    if (data.lang === 'sql') await sql(data.code);
    else if (data.lang === 'python') await python(data.code);
    else await js(data.code, data.lang === 'typescript');
  } catch (e) {
    postMessage({ out: show(e instanceof Error ? e : new Error(String(e))) + '\n', bad: 1 });
  }
  postMessage({ done: 1 });
};
