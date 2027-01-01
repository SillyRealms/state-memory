// Keep the same key, depth and numeric constraints as SR world state.
const maxDepth = 32;
const unsafe = new Set(['__proto__', 'prototype', 'constructor']);
const safeKey = key => key.trim() !== '' && !/[.\[\]]/u.test(key) && !unsafe.has(key);
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);

function validJson(value, depth) {
  if (depth > maxDepth) return false;
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return true;
  if (Array.isArray(value)) return value.every(item => validJson(item, depth + 1));
  if (record(value)) return Object.keys(value).every(key => safeKey(key) && validJson(value[key], depth + 1));
  return Number.isFinite(value);
}

function validRoot(field, value) {
  if (field.type === 'json') return validJson(value, 0);
  if (field.type === 'number') {
    return Number.isFinite(value) && (field.min === undefined || value >= field.min)
      && (field.max === undefined || value <= field.max);
  }
  return (field.type === 'boolean' || field.type === 'string') && typeof value === field.type;
}

function parsePath(path) {
  if (typeof path !== 'string') return;
  const token = /(?:^|\.)([^.[\]]+)|\[(0|[1-9]\d*)\]/yu;
  const parts = [];
  if (!path || path.startsWith('.') || path.startsWith('[')) return;
  while (token.lastIndex < path.length) {
    const match = token.exec(path);
    if (!match || parts.length === maxDepth) return;
    const key = match[1] ?? Number(match[2]);
    if (typeof key === 'number' ? !Number.isSafeInteger(key) : !safeKey(key) || key === '*') return;
    parts.push(key);
  }
  return parts;
}

function validate(change, fields, baseline) {
  if (!record(change)) return;
  const {op, path, value} = change;
  if (!['set', 'add', 'remove'].includes(op)) return;
  if (Object.keys(change).some(key => !['op', 'path', 'value', 'reason'].includes(key))) return;
  if (Object.hasOwn(change, 'reason') && typeof change.reason !== 'string') return;
  if (Object.hasOwn(change, 'value') !== (op !== 'remove')) return;

  const parts = parsePath(path);
  if (!parts) return;
  const field = fields.get(parts[0]);
  if (!field) return;
  if (parts.length === 1 && op === 'set') {
    return validRoot(field, value) ? {parts, op, value} : undefined;
  }
  if (field.type !== 'json') return;

  let parent = baseline;
  for (const part of parts.slice(0, -1)) {
    if (parent === null || typeof parent !== 'object' || !Object.hasOwn(parent, part)) return;
    if (Array.isArray(parent) !== (typeof part === 'number')) return;
    parent = parent[part];
  }
  const key = parts.at(-1);
  if (parent === null || typeof parent !== 'object' || Array.isArray(parent) !== (typeof key === 'number')) return;
  const exists = Object.hasOwn(parent, key);
  if (op === 'add' && exists && Array.isArray(parent[key])) {
    return validJson(value, parts.length) ? {parts, op: 'append', value} : undefined;
  }
  if (op === 'add' ? exists || Array.isArray(parent) : !exists) return;
  if (op === 'remove') return parts.length > 1 ? {parts, op} : undefined;
  if (validJson(value, parts.length - 1)) return {parts, op, value};
}

function branch() {
  return {children: new Map(), writes: [], appends: []};
}

// Only validated operations enter the tree. A conflicting write excludes its
// entire subtree, while independent siblings and array appends still apply.
function applyBranch(parent, key, node) {
  const {children, writes, appends} = node;
  if (writes.length) {
    if (writes.length > 1 || children.size || appends.length) return 0;
    if (writes[0].op !== 'remove') parent[key] = writes[0].value;
    else if (Array.isArray(parent)) parent.splice(key, 1);
    else delete parent[key];
    return 1;
  }
  const target = parent[key];
  const entries = [...children];
  // Descending traversal keeps the original index of every remaining child.
  if (Array.isArray(target)) entries.sort(([a], [b]) => b - a);
  let count = 0;
  for (const [part, child] of entries) count += applyBranch(target, part, child);
  for (const value of appends) target.push(value);
  return count + appends.length;
}

export default function applyOperations(text, fields, previousValues) {
  let changes;
  try {
    changes = JSON.parse(text);
  } catch {
    throw Error('INVALID_OUTPUT');
  }
  if (typeof text !== 'string' || !Array.isArray(changes)) throw Error('INVALID_OUTPUT');

  const definitions = new Map(fields.map(field => [field.id, field]));
  if (!record(previousValues) || Object.keys(previousValues).length !== fields.length
    || fields.some(field => !safeKey(field.id) || !Object.hasOwn(previousValues, field.id)
      || !validRoot(field, previousValues[field.id]))) throw Error('INVALID_BASELINE');

  const root = branch();
  for (const change of changes) {
    const action = validate(change, definitions, previousValues);
    if (!action) continue;
    let node = root;
    for (const part of action.parts) {
      if (!node.children.has(part)) node.children.set(part, branch());
      node = node.children.get(part);
    }
    if (action.op === 'append') node.appends.push(action.value);
    else node.writes.push(action);
  }

  const values = structuredClone(previousValues);
  let applied = 0;
  for (const [id, node] of root.children) {
    const count = applyBranch(values, id, node);
    if (validRoot(definitions.get(id), values[id])) applied += count;
    else values[id] = structuredClone(previousValues[id]);
  }
  if (changes.length && !applied) throw Error('INVALID_OUTPUT');
  return {values, skipped: changes.length - applied, applied};
}
