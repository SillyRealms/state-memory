// Opening overrides replace whole roots. A stored snapshot is always authoritative.
export default function resolveValues(snapshot, world) {
  if (snapshot !== null) return snapshot.values;
  const opening = world.openings.find(item => item.id === world.openingId);
  if (!opening) throw Error('INVALID_BASELINE');
  const overrides = opening.state?.run ?? {};
  return Object.fromEntries(world.state.run.map(({id, value}) =>
    [id, Object.hasOwn(overrides, id) ? overrides[id] : value]));
}
