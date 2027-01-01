import React, {useEffect, useLayoutEffect, useState} from 'react';
import {useSRLocale, useSRRunAPI, useSRSessionEvents, useSRStateAPI, useSRWorld,
  type StoryAfterProps, type WorldView} from '@sillyrealms/sdk';
import usePanel from './usePanel';
import changes from './changes.js';
import resolveValues from './baseline.js';
import feedback from './feedback.js';
import StateValue from './StateValue';
import styles from './panelStyles.js';

type Task = ReturnType<typeof usePanel>['task'];
type Text = (code: string, count?: number) => string;
type Snapshot = {
  summary: ReturnType<typeof changes.summarize>, compared: boolean, earlier: boolean
};

function Status({children, busy = false}: {children: React.ReactNode, busy?: boolean}) {
  return <div className="sm-status" role="status" aria-busy={busy}>
    {busy && <span aria-hidden="true" className="sm-spinner"/>}
    {children}
  </div>;
}

function SavedState({snapshot, task, text}: {snapshot: Snapshot, task: Task, text: Text}) {
  const {summary: {count, rows}, compared, earlier} = snapshot;
  const error = task?.status === 'error';
  const partial = task?.status === 'partial';
  const message = error ? text('PREVIOUS') : earlier ? text('EARLIER') :
    !compared ? text('SAVED') : count ? text('COUNT', count) : text('SAME');
  return <>
    <div className="sm-header">
      <h2>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 7 12 2l10 5-10 5L2 7Zm0 5 10 5 10-5M2 17l10 5 10-5"/>
        </svg>
        {text('TITLE')}
      </h2>
      <span role="status">{message}</span>
    </div>
    {error && <p role="alert">{text(task.code ?? 'READ_FAILED')}</p>}
    {partial && <p role="alert">{text('SKIPPED', task.skipped)}</p>}
    <ul className="sm-list" tabIndex={0} aria-label={text('TITLE')}>
      {rows.map(row => <StateValue key={row.id} row={row} text={text}/>)}
    </ul>
  </>;
}

// This reader is mounted only for the selected, expanded panel. Task ownership
// stays in Commands even when the user leaves this tab during inference.
function Reader({runId, task, text, world}: {
  runId: string, task: Task, text: Text, world: WorldView
}) {
  const state = useSRStateAPI(), runs = useSRRunAPI(), events = useSRSessionEvents();
  const [result, show] = useState<Snapshot | 'EMPTY' | 'READ_FAILED' | null>(null);
  useEffect(() => {
    const main = {threadId: 'main'};
    let revision = 0;
    const controller = new AbortController();
    async function read() {
      const current = await state.latestRunSnapshot(main);
      if (!current) return 'EMPTY' as const;
      let previous = null;
      if (current.runId === runId) {
        const prior = await state.previousRunSnapshot({...main, runId});
        if (prior) previous = prior.values;
        else {
          // A late first save uses opening values. The opening itself has no predecessor.
          const page = await runs.query({...main, limit: 1}, {signal: controller.signal});
          if (page.hasMore && page.items[0]?.id === runId) previous = resolveValues(null, world);
        }
      }
      return {compared: previous !== null, earlier: current.runId !== runId,
        summary: changes.summarize(world.state!.run!, current.values, previous)};
    }
    async function refresh() {
      const request = ++revision;
      try {
        const data = await read();
        if (request === revision) show(data);
      } catch {
        if (request === revision) show('READ_FAILED');
      }
    }
    let pending: ReturnType<typeof setTimeout> | undefined;
    const off = events.subscribe(['state.changed'], ({data}) => {
      if (data.scope !== 'run' || data.threadId !== 'main') return;
      // state.update can notify for several roots in the same transaction.
      revision++;
      clearTimeout(pending);
      pending = setTimeout(refresh, 40);
    });
    void refresh();
    return () => { revision++; controller.abort(); clearTimeout(pending); off(); };
  }, [runId, state, runs, world, events]);
  if (result === null) return <Status busy>{text('READING')}</Status>;
  if (typeof result === 'string') return <Status>{text(task?.code && task.status === 'error' ? task.code : result)}</Status>;
  return <SavedState snapshot={result} task={task} text={text}/>;
}

export default function WorldState({active, runId}: StoryAfterProps) {
  const world = useSRWorld({optional: true});
  const locale = useSRLocale();
  const {task, setActive} = usePanel();
  useLayoutEffect(() => {
    setActive(active);
    return () => setActive(false);
  }, [active]);

  if (!active || !runId) return null;
  const text: Text = (code, count) => feedback({code, count}, locale);
  const current = task?.runId && task.runId !== runId ? null : task;
  const busy = current?.status === 'loading';
  return <section className="sr-state-memory" aria-label={text('TITLE')}>
    <style>{styles}</style>
    <div className="sm-card">
      {busy ? <Status busy>{text(current.trigger === 'auto' ? 'AUTO' : 'MANUAL')}</Status> :
        !world?.state?.run?.length ? <Status>{text('NO_FIELDS')}</Status> :
          <Reader key={runId} runId={runId} world={world} text={text} task={current}/>}
    </div>
  </section>;
}
