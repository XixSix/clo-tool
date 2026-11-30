import { isAttendanceHeader, isInvalidAttendanceHeader } from './helpers'
import { GradeSheetParseError } from './errors'
import type { AttendanceColumn } from './types'

export interface AttendanceColumnsResult {
  /** Nguyên văn tiêu đề các buổi, đúng thứ tự cột */
  sessions: string[]
  /** Vị trí cột (0-based) + tên buổi để đọc ký hiệu */
  columns: AttendanceColumn[]
}

/**
 * Tìm các cột buổi điểm danh trong hàng tiêu đề (3 định dạng hợp lệ xem `VALID_ATTENDANCE_HEADER`).
 *
 * @throws GradeSheetParseError khi gặp cột giống điểm danh nhưng sai quy cách
 *   ("Buổi1", "Tiết 3", "28/10/2026") — báo sớm thay vì âm thầm bỏ qua.
 */
export const parseAttendanceColumns = (headers: string[]): AttendanceColumnsResult => {
  const sessions: string[] = []
  const columns: AttendanceColumn[] = []

  headers.forEach((header, index) => {
    const trimmed = header.trim()
    if (!trimmed) return

    if (isAttendanceHeader(trimmed)) {
      sessions.push(trimmed)
      columns.push({ index, tenBuoi: trimmed })
    } else if (isInvalidAttendanceHeader(trimmed)) {
      throw new GradeSheetParseError(
        `Cột điểm danh "${trimmed}" không đúng định dạng. Chỉ chấp nhận 3 định dạng: "Buổi <số>" (ví dụ Buổi 1), "Buổi <số> (<ngày>/<tháng>)" (ví dụ Buổi 1 (28/10)), hoặc "<ngày>/<tháng>" (ví dụ 28/10).`
      )
    }
  })

  return { sessions, columns }
}
