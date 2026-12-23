// Talks to the Neon Function and gives the app live-updating documents.
const API = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");
const KEY = "brilworks-session";

export type User = { id: string; email: string; role: "learner" | "mentor" };
export type Session = { token: string; user: User };

export const session = {
  get(): Session | null { try { return JSON.parse(localStorage.getItem(KEY) ?? "null"); } catch { return null; } },
  set(value: Session | null) { value ? localStorage.setItem(KEY, JSON.stringify(value)) : localStorage.removeItem(KEY); },
};

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
  // the codes the app checks for
  get code() { return this.status >= 400 && this.status < 429 ? "invalid_argument" : "unavailable"; }
}

export async function call<T>(method: string, path: string, data?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(API + path, {
      method,
      body: data === undefined ? undefined : JSON.stringify(data),
      headers: { "Content-Type": "application/json", ...(session.get() && { Authorization: `Bearer ${session.get()!.token}` }) },
      // lets a last save finish while the page closes
      keepalive: method !== "GET" && JSON.stringify(data ?? "").length < 60_000,
    });
  } catch {
    throw new ApiError(0, "The server cannot be reached. Check your connection and try again.");
  }
  const body = await res.json().catch(() => null);
  if (res.status === 401 && path !== "/login") { session.set(null); location.reload(); }
  if (!res.ok) throw new ApiError(res.status, body?.error ?? "The server did not answer correctly. Try again.");
  return body as T;
}

type Data = Record<string, unknown>;
type Row = { id: string; data: Data };
const snap = (id: string, data: Data | null) => ({ id, exists: !!data, data: () => data ?? undefined, metadata: { fromCache: false } });

const docUrl = (path: string) => {
  const [root, owner, , item] = path.split("/");
  return item ? `/doc/${owner}/code/${item}` : `/doc/${owner}/${root === "reviews" ? "review" : "work"}`;
};
const listUrl = (path: string) => {
  const [root, owner] = path.split("/");
  return owner ? `/code/${owner}` : `/all/${root === "reviews" ? "review" : "work"}`;
};

const watchers = new Set<() => void>();
let writes = 0;
async function write(method: string, path: string, data?: unknown) {
  writes++;
  try { await call(method, docUrl(path), data); } finally { writes++; }
  watchers.forEach((refresh) => refresh());
}

function watch<T>(load: () => Promise<T>, next: (value: T) => void, seconds: number) {
  let last = "", busy = false, again = false;
  const refresh = async () => {
    if (busy) { again = true; return; }
    busy = true;
    const before = writes;
    try {
      const value = await load(), text = JSON.stringify(value);
      // an answer that started before a save is old: ask again
      if (before !== writes) again = true;
      else if (text !== last) { last = text; next(value); }
    } catch { /* the next refresh tries again */ }
    busy = false;
    if (again) { again = false; setTimeout(refresh, 300); }
  };
  watchers.add(refresh);
  // only while the page is visible, so an idle database can go to sleep
  setInterval(() => document.hidden || refresh(), seconds * 1000);
  addEventListener("online", refresh);
  refresh();
}

export const db = {
  doc: (path: string) => ({
    get: async () => snap(path, (await call<{ data: Data | null }>("GET", docUrl(path))).data),
    set: (data: Data) => write("PUT", path, data),
    update: (data: Data) => write("PATCH", path, data),
    delete: () => write("DELETE", path),
    onSnapshot: (next: (s: ReturnType<typeof snap>) => void) =>
      watch(() => call<{ data: Data | null }>("GET", docUrl(path)), (r) => next(snap(path, r.data)), 45),
  }),
  collection: (path: string) => ({
    get: async () => ({ docs: (await call<Row[]>("GET", listUrl(path))).map((r) => snap(r.id, r.data)) }),
    onSnapshot: (next: (s: { docs: ReturnType<typeof snap>[]; metadata: { fromCache: boolean } }) => void) =>
      watch(() => call<Row[]>("GET", listUrl(path)), (rows) => next({ docs: rows.map((r) => snap(r.id, r.data)), metadata: { fromCache: false } }), 20),
  }),
};

export const userService = (me: User) => ({
  id: async () => me.id,
  canEdit: async () => me.role === "mentor",
  can: async () => true,
  profiles: async (ids: string[]) => {
    const people = me.role === "mentor" ? await call<{ id: string; email: string }[]>("GET", "/people").catch(() => []) : [me];
    return Object.fromEntries(ids.map((id) => [id, { name: people.find((p) => p.id === id)?.email ?? "" }]));
  },
});
