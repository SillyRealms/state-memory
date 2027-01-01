import changes from './changes.js';

const main = {threadId: 'main'};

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
    if (latest?.runId === runId && changes.equal(values, latest.values)) return;
    throw Error('UNCONFIRMED');
  }
  if (results.length !== updates.length || !results.every(row => row.success)) throw Error('WRITE_FAILED');
}
