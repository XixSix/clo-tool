/** Mức độ của một phát hiện. */
export type IssueLevel = 'error' | 'warning'

/** Khối nghiệp vụ phát sinh vấn đề. */
export type IssueScope =
  'course_info' | 'clo' | 'assessment' | 'exam' | 'plo' | 'integrity' | 'student' | 'grade_sheet'

/**
 * Mã máy đọc của vấn đề. Validators chưa gán mã nên `Issue.code` để tùy chọn;
 * calculator và parser phải gán để suy ra cờ trạng thái.
 */
export type IssueCode =
  | 'MISSING_ASSESSMENT'
  | 'MISSING_FINAL_ENTRY'
  | 'ENTRY_MODE_MISMATCH'
  | 'MISSING_EXAM_VARIANT'
  | 'UNKNOWN_EXAM_VARIANT'
  | 'EXAM_VARIANT_CODE_MISSING'
  | 'EXAM_VARIANT_CODE_INVALID'
  | 'ABSENT_FINAL_EXAM'
  | 'ABSENT_ASSESSMENT'
  | 'MISSING_QUESTION_SCORE'
  | 'MISSING_CLO_SCORE'
  | 'UNKNOWN_ATTENDANCE_SYMBOL'
  | 'SCORE_DIFFERENCE'
  | 'CLASS_SMALL_SAMPLE'
  | 'CLASS_MISSING_DATA'
  | 'CLASS_ABSENT_FINAL'
  | 'PARSE_ERROR'

/**
 * Một lỗi / cảnh báo dữ liệu, dùng chung cho validator, calculator và parser.
 *
 * - `scope` cho biết vấn đề thuộc khối nào của model.
 * - Locator: `targetId` (đối tượng chung), `dotDanhGiaId`/`cauHoiId`/`cloId`
 *   (vị trí trong kết quả tính), `row`/`column` (ô bảng tính điểm thô).
 */
export interface Issue {
  level: IssueLevel
  /** Mã máy đọc; bỏ trống nếu nơi phát sinh chưa gán */
  code?: IssueCode
  scope: IssueScope
  message: string
  suggestion?: string
  targetId?: string
  row?: number
  column?: string
  dotDanhGiaId?: string
  cauHoiId?: string
  cloId?: string
}
