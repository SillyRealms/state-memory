function equal(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' ||
      Array.isArray(a) !== Array.isArray(b) || Object.keys(a).length !== Object.keys(b).length) return false;
  return Object.keys(a).every(key => Object.hasOwn(b, key) && equal(a[key], b[key]));
}

// Only a saved snapshot for this run can be compared with its baseline.
/**
 * @param {readonly {id: string, type: string, description: string}[]} fields
 * @param {Readonly<Record<string, import('@sillyrealms/sdk').Json>>} current
 * @param {Readonly<Record<string, import('@sillyrealms/sdk').Json>> | null} previous
 */
function summarize(fields, current, previous) {
  const rows = fields.map(({id, type, description}) => {
    if (!Object.hasOwn(current, id) || (previous && !Object.hasOwn(previous, id))) throw Error('READ_FAILED');
    const value = current[id], before = previous?.[id];
    return {id, type, description, value, before, changed: Boolean(previous) && !equal(before, value)};
  });
  // Show this turn’s changes first, in the order defined by the world.
  const changed = rows.filter(row => row.changed);
  return {rows: changed.concat(rows.filter(row => !row.changed)), count: changed.length};
}

// A small rectangular array can share one set of column labels. Never drop
// extra keys or flatten nested values to force an irregular array into a table.
/**
 * @returns {{columns: string[], records: readonly Record<string, import('@sillyrealms/sdk').Json>[]} | null}
 */
function table(value) {
  if (!Array.isArray(value) || !value.length) return null;
  const record = item => item !== null && typeof item === 'object' && !Array.isArray(item);
  if (!record(value[0])) return null;
  const keys = Object.keys(value[0]);
  if (keys.length === 0 || keys.length > 4) return null;
  return value.every(item => record(item) && Object.keys(item).length === keys.length &&
    keys.every(key => Object.hasOwn(item, key) && (item[key] === null || typeof item[key] !== 'object')))
    ? {columns: keys, records: value} : null;
}

// Array items have positions, not stable IDs. When the length changes,
// avoid presenting shifted entries as individual edits.
/** @returns {import('@sillyrealms/sdk').Json | undefined} */
function previousMember(value, before, key) {
  if (!before || typeof before !== 'object' || !Object.hasOwn(before, key) ||
      Array.isArray(value) !== Array.isArray(before) ||
      (Array.isArray(value) && value.length !== before.length)) return;
  return before[key];
}

export default {equal, summarize, table, previousMember};
