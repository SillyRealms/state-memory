// The status and changed values come first. The only main action expands the
// full list. Use the story palette, reading gutter and 8/12/16px spacing.
export default `
.sr-state-memory {
  --sm-gutter: clamp(16px, 4%, 32px);
  --sm-ink: var(--sr-story-text, var(--reading-text, var(--text)));
  --sm-muted: var(--sr-story-muted, var(--reading-muted, var(--text-muted)));
  --sm-accent: var(--sr-story-accent, var(--accent));
  --sm-line: color-mix(in srgb, var(--sm-ink) 11%, transparent);
  container-type: inline-size;
  width: min(680px, calc(100% - 2 * var(--sm-gutter)));
  margin: 16px auto;
  color: var(--sm-ink);
  font: 400 14px/1.5 var(--font-ui, system-ui, sans-serif);
  font-variant-numeric: tabular-nums;
}
.sr-state-memory .sm-card {
  background: var(--sr-story-surface, var(--reading-surface, var(--surface)));
  border: 1px solid var(--sm-line);
  border-radius: 16px;
  padding: 0 16px;
  max-height: min(220px, 35dvh);
  display: flex;
  flex-direction: column;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}
.sr-state-memory :is(.sm-header,.sm-status,.sm-label,.sm-data,button,summary) {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.sr-state-memory :is(.sm-header,.sm-status) { min-height: 48px; }
.sr-state-memory .sm-header { justify-content: space-between; flex-shrink: 0; }
.sr-state-memory .sm-status { padding: 8px 0; box-sizing: border-box; }
.sr-state-memory .sm-label { flex-wrap: wrap; row-gap: 0; overflow-wrap: anywhere; }
.sr-state-memory :is(.sm-label span,.sm-before,.sm-key,small) {
  color: var(--sm-muted);
  font-size: 13px;
  font-weight: 400;
}
.sr-state-memory :is(strong,b) { font-weight: 600; }
.sr-state-memory svg {
  width: 16px;
  height: 16px;
  flex: none;
  stroke: currentColor;
  stroke-width: 1.7;
  stroke-linejoin: round;
  stroke-linecap: round;
  fill: none;
}
.sr-state-memory .sm-status > svg {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  color: var(--sm-accent);
  background: color-mix(in srgb, currentColor 10%, transparent);
}
.sr-state-memory .sm-status[data-warning=true] > svg { color: var(--sr-story-danger, var(--danger, var(--sm-ink))); }
.sr-state-memory .sm-spinner {
  width: 17px;
  height: 17px;
  box-sizing: border-box;
  flex: none;
  border: 2px solid color-mix(in srgb, var(--sm-accent) 20%, transparent);
  border-top-color: var(--sm-accent);
  border-right-color: var(--sm-accent);
  border-radius: 50%;
  animation: sr-state-memory-spin .85s linear infinite;
}
@keyframes sr-state-memory-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) {
  .sr-state-memory .sm-spinner { animation: none; }
}
.sr-state-memory button {
  gap: 3px;
  min-height: 44px;
  padding: 0;
  flex: none;
  background: none;
  border: none;
  font: 500 13px/1.5 var(--font-ui, system-ui, sans-serif);
  color: var(--sm-accent);
  white-space: nowrap;
}
.sr-state-memory :is(button,summary) { cursor: pointer; border-radius: 4px; }
.sr-state-memory :is(button,summary):focus-visible {
  outline: 2px solid var(--sr-story-focus, var(--sm-accent));
  outline-offset: -2px;
}
.sr-state-memory button[aria-expanded=true] svg { transform: rotate(180deg); }
.sr-state-memory .sm-grid {
  display: grid;
  grid-template-columns: repeat(2,minmax(0,1fr));
  gap: 0 24px;
  overflow-y: auto;
  scrollbar-width: thin;
  overscroll-behavior: contain;
  padding-bottom: 4px;
}
.sr-state-memory .sm-field { min-width: 0; border-top: 1px solid var(--sm-line); }
.sr-state-memory summary { min-height: 42px; list-style: none; gap: 4px; }
.sr-state-memory summary::-webkit-details-marker { display: none; }
.sr-state-memory summary svg { color: var(--sm-muted); width: 14px; }
.sr-state-memory summary:hover :is(.sm-key,svg) { color: var(--sm-accent); }
.sr-state-memory .sm-field[open] { grid-column: 1/-1; }
.sr-state-memory .sm-field[open] svg { transform: rotate(90deg); }
.sr-state-memory .sm-key { margin-right: auto; min-width: 30%; }
.sr-state-memory .sm-data { gap: 5px; max-width: 62%; }
.sr-state-memory .sm-before { flex: 0 0 auto; max-width: max(42%, 4em); }
.sr-state-memory .sm-before + span { flex: none; }
.sr-state-memory :is(.sm-key,.sm-data b,.sm-before) {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.sr-state-memory .sm-data[data-changed=true] b { color: var(--sm-accent); }
.sr-state-memory .sm-data small { flex: none; }
.sr-state-memory .sm-detail { font-size: 13px; overflow-wrap: anywhere; padding-bottom: 8px; }
.sr-state-memory .sm-detail p { margin: 0 0 8px; color: var(--sm-muted); }
.sr-state-memory .sm-detail pre {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font: 13px/1.55 ui-monospace, monospace;
  margin: 2px 0 8px;
  padding: 8px 12px;
  background: color-mix(in srgb, var(--sm-ink) 4%, transparent);
  border-radius: 8px;
}
@container (max-width: 525px) {
  .sr-state-memory .sm-grid { grid-template-columns: minmax(0,1fr); }
  .sr-state-memory .sm-card { padding: 0 12px; }
  .sr-state-memory :is(.sm-header,.sm-label,.sm-status) { column-gap: 6px; }
}
`;
