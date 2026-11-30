/** Chấp nhận "2,5" và "2.5"; trả null nếu không phải số. */
export const parseNumber = (raw: string | number | undefined | null): number | null => {
  if (raw === null || raw === undefined) return null
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null
  const text = raw.toString().trim().replace(/\s/g, '')
  if (text === '') return null
  const normalized = text.replace(',', '.')
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return null
  const value = Number(normalized)
  return Number.isFinite(value) ? value : null
}
