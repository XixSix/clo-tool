/** dd/mm/yyyy; trả '' nếu ngày không hợp lệ. */
export const formatDate = (date: Date): string => {
  if (isNaN(date.getTime())) return ''
  const d = String(date.getDate()).padStart(2, '0')
  const m = String(date.getMonth() + 1).padStart(2, '0')
  return `${d}/${m}/${date.getFullYear()}`
}
