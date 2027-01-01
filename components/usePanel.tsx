import {useSRUIState} from '@sillyrealms/sdk';

type Task = {
  status: 'loading' | 'success' | 'partial' | 'error'
  trigger: 'manual' | 'auto'
  runId: string | null
  code?: string
  skipped?: number
};

// Only transient UI metadata crosses slots. A snapshot always comes from State API.
export default function usePanel() {
  const [task, setTask] = useSRUIState<Task | null>('world-state.task', null);
  const [active, setActive] = useSRUIState('world-state.active', false);
  return {task, setTask, active, setActive};
}
