import type ExcelJS from 'exceljs'
import type { Course, GradeSheetMeta } from '../../types'
import { cellText, normalizeHeader } from '../../utils'
import { scoreColumns } from '../../utils/courseModel'

/** Cột bắt buộc của mọi file điểm thô; cột họ tên gộp ("Họ và tên") không được thay cho Ho/Ten. */
export const BASE_COLUMNS = ['TT', 'Ma_SV', 'Ho', 'Ten', 'Ngay_Sinh', 'Ghi_Chu']

/** Nhãn thông tin lớp ở phía trên bảng điểm (đã chuẩn hoá) → field trong `GradeSheetMeta`. */
export const META_LABELS: { key: keyof GradeSheetMeta; patterns: string[] }[] = [
  { key: 'tenHocPhan', patterns: ['hocphan', 'tenhocphan'] },
  { key: 'maHp', patterns: ['mahocphan', 'mahp'] },
  { key: 'lop', patterns: ['lop'] },
  { key: 'giangVien', patterns: ['giangvien', 'gv'] },
  { key: 'hocKy', patterns: ['hocky', 'ky', 'hocki'] },
  { key: 'namHoc', patterns: ['namhoc'] }
]

/** Cột điểm cần có trong file, suy ra từ cấu hình Course (thứ tự khai báo). */
export const scoreColumnsFromConfig = (course: Course): string[] => {
  return scoreColumns(course)
}

/**
 * 3 format cột điểm danh hợp lệ:
 * 1. "Buổi 1", "Buổi 2"...
 * 2. "Buổi 1 (28/10)"...
 * 3. "28/10"...
 */
export const VALID_ATTENDANCE_HEADER =
  /^(buổi\s+\d+(\s*\(\d{1,2}\/\d{1,2}\))?|buoi\s+\d+(\s*\(\d{1,2}\/\d{1,2}\))?|\d{1,2}\/\d{1,2})$/i

/** Cột buổi điểm danh đúng quy cách (3 định dạng ở `VALID_ATTENDANCE_HEADER`). */
export const isAttendanceHeader = (header: string): boolean => {
  return VALID_ATTENDANCE_HEADER.test(header.trim())
}

/**
 * Nhận diện cột "trông như điểm danh nhưng sai quy cách" để báo lỗi rõ thay vì bỏ qua:
 * "Buổi1" (thiếu khoảng trắng), "Tiết 3", "Tuần 5", "28-10", "28/10/2026".
 */
export const isInvalidAttendanceHeader = (header: string): boolean => {
  const trimmed = header.trim()
  if (isAttendanceHeader(trimmed)) return false
  const norm = normalizeHeader(trimmed)
  if (/^(tiet|session|tuan)\d+/i.test(norm)) return true
  if (/^buoi\d+/i.test(norm)) return true
  if (/^\d{1,2}[-.]\d{1,2}/.test(norm)) return true
  if (/^\d{1,2}\/\d{1,2}\/\d{2,4}/.test(norm)) return true
  return false
}

/** Đọc ô theo tên cột đã map (chỉ số 0-based) → ô Excel (1-based); undefined nếu file không có cột. */
export const columnCell = (
  row: ExcelJS.Row,
  mapping: Record<string, number>,
  column: string
): ExcelJS.Cell | undefined => {
  const index = mapping[column]
  return index === undefined ? undefined : row.getCell(index + 1)
}

/** Mã SV giả cho dòng thiếu mã; kèm số dòng để không trùng giữa các SV. */
export const missingMaSv = (row: number): string => {
  return `__MISSING_${row}`
}

/**
 * Ghép họ/tên từ cột Ho, Ten riêng.
 * Nếu mapping có cột gộp `Ho_Ten` thì tách từ cuối làm tên và phần đầu làm họ.
 */
export const parseStudentName = (
  row: ExcelJS.Row,
  mapping: Record<string, number>
): { ho: string; ten: string; hoTen: string } => {
  const ho = cellText(columnCell(row, mapping, 'Ho')).trim()
  const ten = cellText(columnCell(row, mapping, 'Ten')).trim()
  const hoTenFull = cellText(columnCell(row, mapping, 'Ho_Ten')).trim()
  let finalHo = ho
  let finalTen = ten
  let finalHoTen = hoTenFull
  if (!finalHoTen) {
    finalHoTen = [ho, ten].filter(Boolean).join(' ')
  } else if (!finalTen) {
    const parts = finalHoTen.split(/\s+/)
    finalTen = parts.length > 1 ? parts.pop()! : finalHoTen
    finalHo = parts.join(' ')
  }
  return { ho: finalHo, ten: finalTen, hoTen: finalHoTen }
}
