import { normalizeHeader } from './normalizeVi'

/** true/1/yes/có/bật → true; false/0/no/không/tắt → false; còn lại trả `fallback`. */
export const parseBoolean = (raw: string | undefined, fallback: boolean): boolean => {
  if (raw === undefined) return fallback
  const text = normalizeHeader(raw)
  if (['true', '1', 'yes', 'co', 'bat'].includes(text)) return true
  if (['false', '0', 'no', 'khong', 'tat'].includes(text)) return false
  return fallback
}
