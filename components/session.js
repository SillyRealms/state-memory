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

const executionErrors = new Set(['CLAIM_FAILED', 'MODEL_FAILED', 'TRUNCATED', 'INVALID_OUTPUT', 'WRITE_FAILED', 'UNCONFIRMED']);

export default function startSession({sessionId, world, runs, state, events, agent, notify, onTask}) {
  const services = {world, runs, state, agent};
  const opening = new AbortController();
  let closed = false;
  let active;
  function cancel() {
    if (active) active.abort();
    else onTask?.(null);
  }

  async function run(automatic, correction, commandSignal) {
    if (closed || commandSignal?.aborted) return;
    if (active) {
      if (!automatic) notify({code: 'BUSY'});
      return;
    }
    const task = active = new AbortController();
    const signal = commandSignal ? AbortSignal.any([task.signal, commandSignal]) : task.signal;
    const trigger = automatic ? 'auto' : 'manual';
    let runId = automatic?.runId ?? null;
    let started = false;
    function loading() {
      started = true;
      onTask?.({status: 'loading', trigger, runId});
    }
    function reset() {
      if (active !== task) return;
      active = undefined;
      onTask?.(null);
    }
    signal.addEventListener('abort', reset, {once: true});
    let notice;
    try {
      if (!automatic) loading();
      notice = await settle(services, {
        automatic, correction, signal,
        onTarget(id) { runId = id; },
        onClaimed: loading
      });
    } catch (error) {
      notice = {code: executionErrors.has(error?.message) ? error.message : 'READ_FAILED'};
    } finally {
      signal.removeEventListener('abort', reset);
      if (active === task) active = undefined;
    }
    if (signal.aborted) return;
    if (!notice) {
      // Ignore duplicates. Only reset a task that actually entered loading.
      if (started) onTask?.(null);
      return;
    }
    const status = notice.code === 'PARTIAL' ? 'partial' :
      notice.code === 'UPDATED' || notice.code === 'UNCHANGED' ? 'success' : 'error';
    onTask?.({status, trigger, runId, ...notice});
    notify(notice);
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
