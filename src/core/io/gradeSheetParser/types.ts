import type { SheetStudentRow } from '../../types'

/** Header của bảng điểm sau khi dò theo tên cột. */
export interface GradeSheetHeaderInfo {
  /** Số dòng Excel (1-based) của hàng tiêu đề */
  rowNumber: number
  /** Tiêu đề thực tế của file, đúng thứ tự cột */
  headers: string[]
  /** Tên cột chuẩn -> chỉ số cột (0-based) */
  mapping: Record<string, number>
  /** Tên cột thiếu -> tên gần giống trong file */
  suggestions: Record<string, string>
}

/** Cột điểm danh đã phát hiện trong header. */
export interface AttendanceColumn {
  /** Chỉ số cột (0-based), khác số cột Excel (1-based) */
  index: number
  /** Nguyên văn tiêu đề, vd "Buổi 1 (28/10)"; dùng làm khoá tra ký hiệu */
  tenBuoi: string
}

/** Kết quả đọc phần dữ liệu sinh viên. */
export interface ParsedStudentRows {
  sinhVien: SheetStudentRow[]
  /** Số dòng Excel (1-based) của từng SV, cùng thứ tự với `sinhVien` */
  dongExcelSinhVien: number[]
}

/** Kết quả đọc hàng "Điểm tối đa". */
export interface DeclaredMaxScoreResult {
  /** Chỉ chứa các cột khai báo trong Course và đọc được số */
  diemToiDa: Record<string, number>
  /** Dòng dữ liệu SV đầu tiên (1-based), đã nhảy qua hàng max nếu có */
  dongSinhVienDau: number
}
