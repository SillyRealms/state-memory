import resolveValues from './baseline.js';
import save from './save.js';
import settle from './settle.js';

async function initializeOpening({world, runs, state}, signal) {
  const fields = world?.state?.run;
  if (!fields?.length) return;
  const main = {threadId: 'main'};
  const {items: [opening], hasMore} = await runs.query({...main, limit: 1}, {signal});
  if (hasMore || opening?.status !== 'completed' || opening.messages.length !== 1 ||
      opening.messages[0].role !== 'assistant') return;
  signal.throwIfAborted();
  if (await state.latestRunSnapshot(main) !== null) return;
  await save(state, fields, opening.id, resolveValues(null, world), signal);
}

export default function startSession({sessionId, world, runs, state, events, agent, notify}) {
  const services = {world, runs, state, agent};
  const opening = new AbortController();
  let closed = false;
  let active;
  function cancel() {
    active?.abort();
    active = undefined;
  }

  async function run(automatic, correction, commandSignal) {
    if (closed || commandSignal?.aborted) return;
    if (active) {
      if (!automatic) notify({code: 'BUSY'});
      return;
    }
    const task = active = new AbortController();
    const signal = commandSignal ? AbortSignal.any([task.signal, commandSignal]) : task.signal;
    try {
      const notice = await settle(services, {automatic, correction, signal});
      if (notice && !signal.aborted) notify(notice);
    } catch (error) {
      if (!signal.aborted) notify({code: error?.message || 'READ_FAILED'});
    } finally {
      if (active === task) active = undefined;
    }
  }

  const off = events.subscribe(['agent.finished', 'run.created', 'run.deleted'], ({provider, event, data}) => {
    if (provider !== null || data.sessionId !== sessionId || data.threadId !== 'main') return;
    if (event === 'run.created' || event === 'run.deleted') {
      opening.abort();
      cancel();
      return;
    }
    if (event === 'agent.finished' && data.mode === 'run' && data.status === 'completed' && world?.state?.run?.length)
      void run(data);
  });
  void initializeOpening(services, opening.signal).catch(() => {
    if (!opening.signal.aborted) notify({code: 'OPENING_FAILED'});
  });

  return {
    manual: ({rawArgs, signal}) => run(null, rawArgs, signal),
    close() {
      closed = true;
      opening.abort();
      cancel();
      off();
    }
  };
}
