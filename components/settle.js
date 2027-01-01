import resolveValues from './baseline.js';
import save from './save.js';
import applyOperations from './operations.js';
import buildInstruction from './prompt.js';

const main = {threadId: 'main'};
const ready = run => {
  const last = run?.messages.at(-1);
  return run?.status === 'completed' && run.messages.some(m => m.role === 'user')
    && last?.role === 'assistant' && last.status === 'complete' && last.content.trim().length > 0;
};

async function claim(runs, runId, signal) {
  const address = {...main, runId, key: 'auto-update'};
  try {
    await runs.setData({...address, version: 0, value: {status: 'requested'}}, {signal});
    return true;
  } catch {
    signal.throwIfAborted();
    // A competing owner or an uncertain response must never start a second paid call.
    if (await runs.getData(address, {signal})) return false;
    throw Error('CLAIM_FAILED');
  }
}

export default async function settle({world, runs, state, agent}, {automatic, correction = '', signal, onTarget, onClaimed}) {
  const fields = world?.state?.run;
  if (!fields?.length) return automatic ? null : {code: 'NO_FIELDS'};

  async function tail() {
    const page = await runs.query({...main, limit: 1}, {signal});
    signal.throwIfAborted();
    return page.items[0];
  }

  const run = await tail();
  if (automatic && (!run || automatic.runId !== run.id || automatic.agentId !== run.agentId)) return null;
  onTarget(run?.id ?? null);
  if (!ready(run)) return automatic ? null : {code: 'NO_TURN'};
  const runId = run.id;
  const previous = await state.previousRunSnapshot({...main, runId});
  signal.throwIfAborted();
  const values = resolveValues(previous, world);
  const input = buildInstruction(fields, values, correction);
  if (automatic && !await claim(runs, runId, signal)) return null;
  signal.throwIfAborted();
  if (automatic) onClaimed();

  let result;
  try {
    result = await agent.execute({...main, agentId: run.agentId, tag: 'update-world-state', input}, {signal});
  } catch {
    throw Error('MODEL_FAILED');
  }
  signal.throwIfAborted();
  if (result.finishReason !== 'stop') throw Error('TRUNCATED');
  const next = applyOperations(result.text, fields, values);

  const current = await tail();
  if (current?.id !== runId || !ready(current)) return null;
  await save(state, fields, runId, next.values, signal);
  return next.skipped ? {code: 'PARTIAL', skipped: next.skipped} :
    {code: next.applied ? 'UPDATED' : 'UNCHANGED'};
}
