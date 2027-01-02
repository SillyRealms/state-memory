import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {useSRAgentAPI, useSRCommand, useSRLocale, useSRRunAPI, useSRSession,
  useSRSessionEvents, useSRStateAPI, useSRUI, useSRWorld} from '@sillyrealms/sdk';
import startSession from './session.js';
import usePanel from './usePanel';
import feedback from './feedback.js';

type Notice = {code: string, skipped?: number};

export default function Commands() {
  const {sessionId} = useSRSession();
  const world = useSRWorld({optional: true});
  const runs = useSRRunAPI(), state = useSRStateAPI(), agent = useSRAgentAPI();
  const events = useSRSessionEvents(), locale = useSRLocale();
  const controller = useRef<ReturnType<typeof startSession> | null>(null);
  const [notice, notify] = useState<Notice | null>(null);
  const ui = useSRUI(), panel = usePanel();
  // UI state setters and selection may change without restarting the controller.
  const view = useRef(panel);
  useLayoutEffect(() => { view.current = panel; });

  useLayoutEffect(() => {
    let unavailable = false;
    const session = startSession({
      sessionId, world, runs, state, events, agent,
      onTask(task: ReturnType<typeof usePanel>['task']) {
        if (task?.status === 'loading') {
          notify(null);
          unavailable = task.trigger === 'manual' && ui.reveal('world-state') !== 'accepted';
        }
        view.current.setTask(task);
      },
      notify(result: Notice) {
        if (unavailable || !view.current.active || result.code === 'BUSY' || result.code === 'OPENING_FAILED') {
          notify(result);
        }
      }
    });
    controller.current = session;
    return () => {
      controller.current = null;
      session.close();
    };
  }, [sessionId, world, runs, state, events, agent, ui]);

  useSRCommand({
    id: 'update-world-state',
    title: {default: '更新世界状态', translations: {en: 'Update world state', ja: 'ワールド状態を更新'}},
    description: {default: '重新计算最新一轮的全部世界状态，可附加修正指令', translations: {
      en: 'Recalculate the entire latest turn with an optional correction.',
      ja: '最新ターンの状態をすべて再計算します。修正指示を追加できます。'
    }},
    async execute(call) { await controller.current?.manual(call); }
  });

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => notify(null), 3600);
    return () => clearTimeout(timer);
  }, [notice]);
  if (!notice) return null;

  const success = notice.code === 'UPDATED' || notice.code === 'UNCHANGED';
  const accent = success ? 'var(--sr-story-accent, #467861)' : 'var(--sr-story-danger, #af5539)';
  return <div role="status" aria-live="polite" style={{
    position: 'absolute', pointerEvents: 'none', top: 'max(16px, env(safe-area-inset-top))',
    left: '50%', transform: 'translateX(-50%)', width: 'max-content', maxWidth: 'calc(100% - 32px)',
    display: 'flex', gap: 9, alignItems: 'center', boxSizing: 'border-box',
    padding: '9px 15px', borderRadius: 14, border: '1px solid var(--sr-story-line, #8884)',
    boxShadow: '0 3px 16px #0002', font: '500 14px/1.5 var(--font-ui, system-ui, sans-serif)',
    color: 'var(--sr-story-text, CanvasText)', background: 'var(--sr-story-surface, Canvas)'
  }}>
    <span aria-hidden="true" style={{width: 7, height: 7, borderRadius: '50%', background: accent, flexShrink: 0}}/>
    {feedback(notice, locale)}
  </div>;
}
