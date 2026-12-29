export function day(offset = 0, date = new Date()) {
  const local = new Date(date)
  local.setDate(local.getDate() + offset)
  return [
    local.getFullYear(),
    String(local.getMonth() + 1).padStart(2, '0'),
    String(local.getDate()).padStart(2, '0'),
  ].join('-')
}
export function dateLabel(value: string, year = false) {
  return new Date(value.length === 10 ? value + 'T12:00:00' : value).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(year ? { year: 'numeric' } : {}),
  })
}
