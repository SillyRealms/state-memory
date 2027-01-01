const main = {threadId: 'main'};

function equal(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' ||
      Array.isArray(a) !== Array.isArray(b) || Object.keys(a).length !== Object.keys(b).length) return false;
  return Object.keys(a).every(key => Object.hasOwn(b, key) && equal(a[key], b[key]));
}

// The host commits all roots in one transaction. A lost response is not permission to retry.
export default async function save(state, fields, runId, values, signal) {
  signal.throwIfAborted();
  const updates = fields.map(({id}) => ({path: id, value: values[id]}));
  let results;
  try {
    results = await state.update({scope: 'run', ...main, runId}, updates);
  } catch {
    signal.throwIfAborted();
    const latest = await state.latestRunSnapshot(main).catch(() => null);
    if (latest?.runId === runId && equal(values, latest.values)) return;
    throw Error('UNCONFIRMED');
  }
  if (results.length !== updates.length || !results.every(row => row.success)) throw Error('WRITE_FAILED');
}
