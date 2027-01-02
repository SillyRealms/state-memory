const messages = {
  TITLE: ['世界状态', 'World state', 'ワールド状態'],
  AUTO: ['正在更新世界状态…', 'Updating world state…', 'ワールド状態を更新中…'],
  MANUAL: ['正在重新计算世界状态…', 'Recalculating world state…', 'ワールド状態を再計算中…'],
  READING: ['正在读取世界状态…', 'Loading world state…', 'ワールド状態を読み込み中…'],
  SAVED: ['已保存的状态', 'Saved state', '保存済みの状態'],
  EARLIER: ['本轮尚未保存，显示上一份状态', 'Showing the previous state until this turn is saved', 'このターンは未保存です。前の状態を表示しています'],
  EMPTY: ['暂无已保存的世界状态', 'No world state saved yet', '保存済みのワールド状態はありません'],
  SAME: ['本轮状态无变化', 'No changes this turn', 'このターンの変更なし'],
  COUNT: ['已更新 · {n} 项变化', 'Changes: {n}', '更新済み · 変更 {n} 件'],
  SKIPPED: ['跳过 {n} 项操作', 'Skipped: {n}', 'スキップ {n} 件'],
  number: ['数值', 'Number', '数値'],
  string: ['字符串', 'String', '文字列'],
  boolean: ['布尔', 'Boolean', '真偽値'],
  json: ['JSON', 'JSON', 'JSON'],
  ARRAY: ['{n} 项', 'Items: {n}', '要素 {n} 件'],
  OBJECT: ['{n} 个属性', 'Keys: {n}', 'キー {n} 件'],
  CHANGED: ['已变化', 'Changed', '変更あり'],
  DESCRIPTION: ['字段说明', 'field description', 'フィールドの説明'],
  PREVIOUS: ['显示最近保存的状态', 'Showing the last saved state', '最後に保存した状態を表示中'],
  OPENING_FAILED: ['无法确认开局状态，请检查世界卡和存档', 'Could not verify opening state. Check the world and save.', '開始時の状態を確認できませんでした。ワールドとセーブデータをご確認ください。'],
  UPDATED: ['世界状态已更新', 'World state updated.', 'ワールドの状態を更新しました。'],
  UNCHANGED: ['已按上一份快照保存本轮状态', 'Saved this turn with the previous values.', '前回の値でこのターンを保存しました。'],
  PARTIAL: ['世界状态已更新，已跳过 {n} 项无效操作', 'World state updated. Skipped {n} invalid operations.', 'ワールドを更新しました。無効な操作を {n} 件スキップしました。'],
  NO_FIELDS: ['当前世界卡没有轮次状态', 'This world has no turn state.', 'このワールドにはターン状態がありません。'],
  NO_TURN: ['请先完成一轮主线叙事', 'Complete a story turn first.', 'メインストーリーを1ターン完了してください。'],
  BUSY: ['世界状态正在更新', 'An update is already running.', 'ワールドの状態を更新中です。'],
  INVALID_OUTPUT: ['世界状态更新失败，模型输出无法解析', 'The model returned no valid update.', 'モデルの出力から更新内容を読み取れませんでした。'],
  TRUNCATED: ['世界状态更新失败，模型输出被截断', 'The model output was cut short.', 'モデルの出力が途中で切れました。'],
  MODEL_FAILED: ['世界状态更新失败，请检查预设和模型配置', 'Update failed. Check the preset and model.', '更新に失敗しました。プリセットとモデルの設定をご確認ください。'],
  CLAIM_FAILED: ['未能启动本轮自动更新', 'Could not start the automatic update.', '自動更新を開始できませんでした。'],
  WRITE_FAILED: ['世界状态未通过保存校验', 'World state failed validation.', 'ワールドの状態を保存できませんでした。'],
  UNCONFIRMED: ['无法确认本轮状态是否已保存', 'Could not confirm that this turn was saved.', 'このターンの保存を確認できませんでした。'],
  READ_FAILED: ['无法读取本轮叙事或世界状态', 'Could not read the turn or world state.', 'ターンまたはワールドの状態を読み取れませんでした。']
};

/** @param {{code: string, count?: number | undefined, skipped?: number}} message */
export default function feedback({code, skipped, count}, locale) {
  const index = locale === 'en' ? 1 : locale === 'ja' ? 2 : 0;
  const row = Object.hasOwn(messages, code) ? messages[code] : messages.READ_FAILED;
  return row[index].replace('{n}', String(count ?? skipped));
}
