import type { Course, ValidationIssue } from '../../types'

/**
 * Chặn đợt có nhiều mã đề khi file chưa gắn được mã đề cho từng SV.
 *
 * Parser chưa đọc cột "Mã đề" (A1), nên `maDeTheoDauDiem` luôn rỗng; chấm tiếp
 * sẽ rơi về đề đầu tiên. Một lỗi cấp đợt thay vì lặp cho từng SV.
 */
export const validateExamVariants = (course: Course): ValidationIssue[] => {
  const issues: ValidationIssue[] = []

  for (const dot of course.dotDanhGia) {
    if (dot.cachNhapDiem !== 'QUESTION_SCORE' || dot.maDeList.length <= 1) continue
    issues.push({
      level: 'error',
      code: 'EXAM_VARIANT_CODE_MISSING',
      scope: 'grade_sheet',
      targetId: dot.id,
      message: `Đợt "${dot.tenDotDanhGia}" có ${dot.maDeList.length} mã đề nhưng file chưa gắn được mã đề cho từng sinh viên (chưa hỗ trợ cột "Mã đề"). Hãy tách file theo đề hoặc khai đợt chỉ một đề.`
    })
  }

  return issues
}
