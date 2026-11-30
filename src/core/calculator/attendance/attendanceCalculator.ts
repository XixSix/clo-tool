import Decimal from 'decimal.js'
import { DEFAULT_ATTENDANCE_RULES } from '../../rules/defaults'
import type { AttendanceRule, StudentAttendanceMark } from '../../types'

export interface AttendanceFactorResult {
  /** Điểm 0..10 chưa làm tròn (tính bằng Decimal). */
  rawScore: number
  soVangKhongPhep: number
  soVangCoPhep: number
  /** Ký hiệu không có trong bảng quy đổi (tính hệ số 0). */
  symbolsLa: string[]
}

/**
 * Tính chuyên cần của MỘT sinh viên từ ký hiệu điểm danh.
 *
 * CC = (Σ hệ số các buổi ĐÃ DIỄN RA / số buổi ĐÃ DIỄN RA) × 10
 * - Buổi có ký hiệu rỗng (sau trim) = chưa diễn ra → không vào mẫu số.
 * - Ký hiệu lạ (không có trong `rules`) → hệ số 0, ghi vào `symbolsLa`,
 *   nhưng buổi đó vẫn tính vào mẫu số.
 * - Không làm tròn: trả `rawScore` thô để caller tự áp `cheDoLamTron`.
 *
 * Giả định `heSo` là tỷ lệ đạt trong [0, 1]; heSo > 1 làm CC vượt thang 10.
 *
 * @param marks - ký hiệu từng buổi của SV; '' = buổi chưa diễn ra
 * @param rules - bảng quy đổi ký hiệu → hệ số; mặc định `DEFAULT_ATTENDANCE_RULES`
 * @returns `rawScore` (0..10, chưa làm tròn), số vắng không phép / có phép
 *   và `symbolsLa` để tầng trên sinh cảnh báo
 */
export const attendanceFactor = (
  marks: readonly StudentAttendanceMark[],
  rules: AttendanceRule[] = DEFAULT_ATTENDANCE_RULES
): AttendanceFactorResult => {
  const ruleMap = new Map(rules.map((r) => [r.kyHieu.trim().toUpperCase(), r.heSo]))
  let heSoSum = new Decimal(0)
  let soBuoi = 0
  let soVangKhongPhep = 0
  let soVangCoPhep = 0
  const symbolsLa: string[] = []

  for (const mark of marks) {
    const symbol = (mark.kyHieu ?? '').trim()
    if (symbol === '') continue // chưa diễn ra
    soBuoi++
    const key = symbol.toUpperCase()
    const heSo = ruleMap.get(key)
    if (heSo === undefined) symbolsLa.push(symbol)
    else heSoSum = heSoSum.add(heSo)
    if (key === 'V') soVangKhongPhep++
    if (key === 'V-CP' || key === 'VCP') soVangCoPhep++
  }

  const rawScore = soBuoi > 0 ? heSoSum.div(soBuoi).mul(10).toNumber() : 0
  return { rawScore, soVangKhongPhep, soVangCoPhep, symbolsLa }
}
