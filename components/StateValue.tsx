import React, {useLayoutEffect, useRef, useState} from 'react';
import type {Json} from '@sillyrealms/sdk';

type Row = {
  id: string, description: string, value: Json, before?: Json, changed: boolean
};

function scalar(value: Json) {
  if (typeof value === 'string') return value.trim() ? value : JSON.stringify(value);
  return String(value);
}

export default function StateValue({row, text}: {
  row: Row, text: (code: string, count?: number) => string
}) {
  const {id, value, before, changed, description} = row;
  const collection = value !== null && typeof value === 'object';
  const simpleChange = changed && before !== undefined && !collection &&
    (before === null || typeof before !== 'object');
  const label = Array.isArray(value) ? text('ARRAY', value.length) :
    collection ? text('OBJECT', Object.keys(value).length) : scalar(value);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDetailsElement>(null);
  useLayoutEffect(() => {
    const item = ref.current, list = item?.parentElement;
    if (!open || !item || !list) return;
    // Keep the reading position outside the card untouched.
    list.scrollTop += item.getBoundingClientRect().top - list.getBoundingClientRect().top;
  }, [open]);

  return <details className="sm-field" ref={ref} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary title={description}>
      <span className="sm-key">{id}</span>
      <span className="sm-data" data-changed={changed}>
        {simpleChange && <><span className="sm-before">{scalar(before)}</span><span aria-hidden="true">→</span></>}
        <b>{label}</b>
        {changed && !simpleChange && <small>{text('CHANGED')}</small>}
      </span>
      <svg aria-hidden="true" viewBox="0 0 16 16"><path d="m6 4 4 4-4 4"/></svg>
    </summary>
    {open && <div className="sm-detail">
      <p>{description}</p>
      {simpleChange && <><small>{text('BEFORE')}</small><pre>{scalar(before)}</pre></>}
      <small>{text('AFTER')}</small>
      <pre>{collection ? JSON.stringify(value, null, 2) : scalar(value)}</pre>
    </div>}
  </details>;
}
