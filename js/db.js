let dbPromise = null;

function resolveDb() {
  if (!window.claude?.use) return Promise.resolve(null);
  return window.claude.use('db').catch(() => null);
}

export function getDb() {
  if (!dbPromise) dbPromise = resolveDb();
  return dbPromise;
}

function buildQuery(db, path, { where = [], orderByField, orderDir = 'asc', limitN } = {}) {
  let q = db.collection(path);
  for (const [field, op, value] of where) q = q.where(field, op, value);
  if (orderByField) q = q.orderBy(orderByField, orderDir);
  if (limitN) q = q.limit(limitN);
  return q;
}

export async function listOnce(path, opts = {}) {
  const db = await getDb();
  if (!db) return [];
  const snap = await buildQuery(db, path, opts).get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/** Returns an unsubscribe function; safe to call immediately even before db resolves. */
export function subscribe(path, cb, opts = {}) {
  let unsub = () => {};
  let cancelled = false;
  getDb().then((db) => {
    if (cancelled) return;
    if (!db) { cb([]); return; }
    unsub = buildQuery(db, path, opts).onSnapshot(
      (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      () => cb([]),
    );
  });
  return () => { cancelled = true; unsub(); };
}

export async function updateDoc(path, id, data) {
  const db = await getDb();
  if (!db) return false;
  await db.collection(path).doc(id).update(data);
  return true;
}

export async function deleteDoc(path, id) {
  const db = await getDb();
  if (!db) return false;
  await db.collection(path).doc(id).delete();
  return true;
}

export async function addDoc(path, data) {
  const db = await getDb();
  if (!db) return null;
  const ref = await db.collection(path).add(data);
  return ref.id;
}
