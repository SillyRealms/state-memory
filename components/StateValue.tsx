import React from 'react';
import type {Json} from '@sillyrealms/sdk';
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
  // the width of a phone. No second scroll area or disclosure controls.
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

export default function StateValue({row, text}: {row: Row, text: Text}) {
  const {id, type, value, before, changed, description} = row;
  const group = collection(value);
  const long = [value, before].some(v => typeof v === 'string' && (v.length > 32 || v.includes('\n')));
  return <li className="sm-field" data-changed={changed || undefined}>
    <div className="sm-heading">
      <h3>{id}<small>{text(type)}</small>
        {changed && (group || collection(before)) && <small className="sm-changed">{text('CHANGED')}</small>}
      </h3>
      {group ? <span className="sm-count">
        {Array.isArray(value) ? text('ARRAY', value.length) : text('OBJECT', Object.keys(value).length)}
      </span> : !long && <Value value={value} before={before}/>}
    </div>
    {description && <p>{description}</p>}
    {(group || long) && <Contents value={value} before={before}/>}
  </li>;
}
