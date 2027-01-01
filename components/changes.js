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
  const changed = rows.filter(row => row.changed);
  return {rows, count: changed.length, preview: changed.slice(0, 2)};
}

export default {equal, summarize};
