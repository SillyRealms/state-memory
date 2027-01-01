// Only emit YAML block mappings with scalar keys and inline JSON values.
// The same encoder runs in the browser and in the QuickJS provider.
export default function yaml() {
  function json(value) {
    const encoded = JSON.stringify(value);
    if (encoded === undefined) throw Error('INVALID_BASELINE');
    return encoded.replace(/[\u007f-\u009f\u2028\u2029\ufeff]/g,
      c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
  }

  function text(value) {
    // Keep ordinary names readable. Quote ambiguous YAML scalars and syntax.
    if (typeof value === 'string' && /^[a-zA-Z_\u3400-\u9fff][\w.\[\]\u3400-\u9fff，、。！；（）]*$/u.test(value)
      && !/^(?:null|true|false|yes|no|on|off|y|n)$/i.test(value)) return value;
    return json(value);
  }

  function fieldValue(field, values) {
    if (!Object.hasOwn(values, field.id)) throw Error('INVALID_BASELINE');
    const value = values[field.id];
    return field.type === 'string' ? text(value) : json(value);
  }
  return {text, json, fieldValue};
}
