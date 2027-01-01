// The host evaluates a PluginEntry expression. All inputs are provided per call.
export default function runtime(yaml, resolveValues) {
  const {text, fieldValue} = yaml();
  return {
    async dynamicContext(scope, ctx) {
      if (scope.mode !== 'run' || scope.target?.threadId !== 'main') return [];
      const fields = ctx.world?.state?.run;
      if (!fields?.length) return [];
      if (!ctx.state) throw Error('STATE_UNAVAILABLE');
      const snapshot = await ctx.state.latestRunSnapshot();
      const values = resolveValues(snapshot, ctx.world);
      if (!values) return [];
      const content = ['当前世界状态:'];
      for (const field of fields) {
        content.push('  ' + text(field.id) + ': ' + fieldValue(field, values));
      }
      return [{key: 'world-state', title: '当前世界状态', retention: 'temporary', content: content.join('\n')}];
    }
  };
}
