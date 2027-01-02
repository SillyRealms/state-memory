import React, {useId, useState} from 'react';
import {SR, type Json} from '@sillyrealms/sdk';
import changes from './changes.js';

type Text = (code: string, count?: number) => string;
type Row = {
  id: string, type: string, description: string, value: Json, before: Json | undefined, changed: boolean
};
type Values = {value: Json, before?: Json | undefined};
type Collection = Exclude<Json, string | number | boolean | null>;

function collection(value: Json | undefined): value is Collection {
  return value !== null && typeof value === 'object';
}

function scalar(value: Json) {
  if (typeof value === 'string') return value.trim() ? value : JSON.stringify(value);
  return String(value);
}

function Value({value, before}: Values) {
  const changed = before !== undefined && !collection(before) && before !== value;
  return <span className="sm-value" data-changed={changed || undefined}>
    {changed && <><span className="sm-before">{scalar(before)}</span><span>→</span></>}
    <span>{scalar(value)}</span>
  </span>;
}

function Contents({value, before, depth = 0}: Values & {depth?: number}): React.ReactNode {
  if (!collection(value)) return <Value value={value} before={before}/>;
  const array = Array.isArray(value);
  if ((array ? value.length : Object.keys(value).length) === 0) return <span className="sm-value">{array ? '[]' : '{}'}</span>;

  const table = changes.table(value);
  if (table) {
    const {columns, records} = table;
    return <table className="sm-table">
      <thead><tr>{columns.map(key => <th scope="col" key={key}>{key}</th>)}</tr></thead>
      <tbody>{records.map((record, index) => {
        const old = changes.previousMember(value, before, index);
        return <tr key={index}>{columns.map(key =>
          <td key={key}><Value value={record[key]} before={changes.previousMember(record, old, key)}/></td>)}</tr>;
      })}</tbody>
    </table>;
  }

  // Keep all data readable even when a deeply nested branch would exhaust
  // the width of a phone. Only the root field needs a disclosure control.
  if (depth >= 4) return <pre className="sm-json">{JSON.stringify(value, null, 2)}</pre>;
  return <dl className="sm-children">
    {Object.entries(value).map(([key, child]) =>
      <div key={key} data-branch={collection(child) || undefined}>
        <dt>{array ? '[' + key + ']' : key}</dt>
        <dd><Contents value={child} depth={depth+1}
          before={changes.previousMember(value, before, key)}/></dd>
      </div>)}
  </dl>;
}

function FieldInfo({label, description}: {label: string, description: string}) {
  const id = useId();
  return <>
    <button className="sm-info" type="button" popoverTarget={id}
      aria-label={label} aria-describedby={id}>
      <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <circle cx="12" cy="12" r="9.5"/>
        <path d="M12 11v5m0-9v.2"/>
      </svg>
    </button>
    <span className="sm-description" id={id} popover="auto" role="note">{description}</span>
  </>;
}

export default function StateValue({row, text}: {row: Row, text: Text}) {
  const {id, type, value, before, changed, description} = row;
  const [expanded, setExpanded] = useState(false);
  const contentsId = useId();
  const json = type === 'json';
  const long = [value, before].some(v => typeof v === 'string' && (v.length > 32 || v.includes('\n')));
  return <li className="sm-field" data-changed={changed || undefined}>
    <div className="sm-heading" data-json={json || undefined}>
      <h3>
        {json ? <SR.RowButton className="sm-toggle" aria-expanded={expanded} aria-controls={contentsId}
          onClick={() => setExpanded(open => !open)}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m9 6 6 6-6 6"/>
          </svg>
          {id}
        </SR.RowButton> : id}
        <small className="sm-type">{text(type)}
          {description?.trim() && <FieldInfo label={id + ' ' + text('DESCRIPTION')} description={description}/>}
        </small>
        {changed && json && <small className="sm-changed">{text('CHANGED')}</small>}
      </h3>
      {collection(value) ? <span className="sm-count">
        {Array.isArray(value) ? text('ARRAY', value.length) : text('OBJECT', Object.keys(value).length)}
      </span> : !json && !long && <Value value={value} before={before}/>}
    </div>
    {json ? <div id={contentsId} hidden={!expanded}>
      {expanded && <Contents value={value} before={before}/>}
    </div> : long && <Value value={value} before={before}/>}
  </li>;
}
