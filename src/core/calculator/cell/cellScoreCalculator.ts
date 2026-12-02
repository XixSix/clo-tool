import { roundStep, weightedMeanOf } from '../../rules'
import { DEFAULT_ATTENDANCE_RULES } from '../../rules/defaults'
import { attendanceScoreFromMarks } from '../attendance'
import { cellScoreFromQuestions } from './cellScoreFromQuestions'
import { cellScoreFromDirectCLO } from './cellScoreFromDirectCLO'
import type {
  AssessmentCLOScore,
  AssessmentResult,
  AttendanceRule,
  Course,
  Issue,
  IssueLevel,
  IssueScope,
  StudentCourseScoreRecord
} from '../../types'

export interface CellCalculationContext {
  dotResults: AssessmentResult[]
  issues: Issue[]
  hasMissingData: boolean
  isAbsentFinal: boolean
  /** Số buổi vắng cộng dồn các đợt điểm danh (dùng cho báo cáo). */
  attendance: { soVangKhongPhep: number; soVangCoPhep: number }
}

const WARNING: IssueLevel = 'warning'
const SCOPE_STUDENT: IssueScope = 'student'

/**
 * Tính điểm các ô (đợt, CLO) và điểm từng đợt cho một sinh viên.
 *
 * @param attendanceRules - bảng quy đổi ký hiệu điểm danh; mặc định `DEFAULT_ATTENDANCE_RULES`
 */
export const calculateCellScores = (
  course: Course,
  record: StudentCourseScoreRecord,
  attendanceRules: AttendanceRule[] = DEFAULT_ATTENDANCE_RULES
): CellCalculationContext => {
  const dotResults: AssessmentResult[] = []
  const issues: Issue[] = []
  let hasMissingData = false
  let isAbsentFinal = false
  let soVangKhongPhep = 0
  let soVangCoPhep = 0

  for (const dot of course.dotDanhGia) {
    const entry = record.diemTheoDotDanhGia.find((e) => e.dotDanhGiaId === dot.id)

    // Chưa có đợt này → cả đợt 0 điểm và cảnh báo thiếu dữ liệu.
    if (!entry) {
      const isFinal = dot.nhom === 'CK'
      hasMissingData = true
      if (isFinal) isAbsentFinal = true

      issues.push({
        level: WARNING,
        code: isFinal ? 'MISSING_FINAL_ENTRY' : 'MISSING_ASSESSMENT',
        scope: SCOPE_STUDENT,
        message: `Chưa nhập điểm cho đợt "${dot.tenDotDanhGia}" (tính 0).`,
        dotDanhGiaId: dot.id
      })

      dotResults.push({
        dotDanhGiaId: dot.id,
        nhom: dot.nhom,
        diem: 0,
        clo: dot.cloList.map((m) => ({ cloId: m.cloId, diem: 0, tyLePhanBo: m.tyLePhanBo }))
      })
      continue
    }

    //  Khác cách nhập điểm
    if (entry.cachNhapDiem !== dot.cachNhapDiem) {
      issues.push({
        level: WARNING,
        code: 'ENTRY_MODE_MISMATCH',
        scope: SCOPE_STUDENT,
        message: `Dữ liệu nhập của đợt "${dot.tenDotDanhGia}" không khớp cách nhập điểm đã khai báo.`,
        dotDanhGiaId: dot.id
      })
    }

    const cells: AssessmentCLOScore[] = []

    // Nhập theo câu hỏi
    if (entry.cachNhapDiem === 'QUESTION_SCORE') {
      const variant = dot.maDeList.find((v) => v.id === entry.deId)

      // Không có mã đề nào đã khai báo
      if (dot.maDeList.length === 0) {
        hasMissingData = true
        issues.push({
          level: WARNING,
          code: 'MISSING_EXAM_VARIANT',
          scope: SCOPE_STUDENT,
          message: `Đợt "${dot.tenDotDanhGia}" chưa khai báo mã đề nào.`,
          dotDanhGiaId: dot.id
        })
        for (const mapping of dot.cloList)
          cells.push({ cloId: mapping.cloId, diem: 0, tyLePhanBo: mapping.tyLePhanBo })
      }

      // Không có mã đề nào trùng với đề đã khai báo
      else if (!variant) {
        // deId rỗng hoặc không khớp cấu hình → chấm 0 và cảnh báo.
        hasMissingData = true
        issues.push({
          level: WARNING,
          code: 'UNKNOWN_EXAM_VARIANT',
          scope: SCOPE_STUDENT,
          message:
            entry.deId.trim() === ''
              ? `Chưa xác định được mã đề của đợt "${dot.tenDotDanhGia}" (tính 0).`
              : `Mã đề "${entry.deId}" của đợt "${dot.tenDotDanhGia}" không có trong cấu hình (tính 0).`,
          dotDanhGiaId: dot.id
        })
        for (const mapping of dot.cloList)
          cells.push({ cloId: mapping.cloId, diem: 0, tyLePhanBo: mapping.tyLePhanBo })
      }

      // Có đề
      else {
        for (const mapping of dot.cloList) {
          const questions = variant.cauHoi.filter((q) => q.cloId === mapping.cloId) // Lấy câu hỏi tương ứng với các CLO trong CLO list
          // Không có câu hỏi
          if (questions.length === 0) {
            cells.push({ cloId: mapping.cloId, diem: 0, tyLePhanBo: mapping.tyLePhanBo })
            continue
          }
          const { rawScore, hasVT, hasMissing } = cellScoreFromQuestions(
            questions,
            entry.diemTheoCau,
            course.quyTac.cachTinhCloBoPhan
          )
          if (hasVT) {
            if (dot.nhom === 'CK') isAbsentFinal = true
            issues.push({
              level: WARNING,
              code: dot.nhom === 'CK' ? 'ABSENT_FINAL_EXAM' : 'ABSENT_ASSESSMENT',
              scope: SCOPE_STUDENT,
              message: `Sinh viên vắng thi ở đợt "${dot.tenDotDanhGia}" (tính 0).`,
              dotDanhGiaId: dot.id,
              cloId: mapping.cloId
            })
          } else if (hasMissing) {
            hasMissingData = true
            issues.push({
              level: WARNING,
              code: 'MISSING_QUESTION_SCORE',
              scope: SCOPE_STUDENT,
              message: `Thiếu dữ liệu ở một số câu của đợt "${dot.tenDotDanhGia}" (câu trống tính 0).`,
              dotDanhGiaId: dot.id,
              cloId: mapping.cloId
            })
          }
          cells.push({
            cloId: mapping.cloId,
            diem: roundStep(rawScore, course.quyTac.cheDoLamTron),
            diemTho: rawScore,
            tyLePhanBo: mapping.tyLePhanBo
          })
        }
      }
    }

    //  Nhập trực tiếp
    else if (entry.cachNhapDiem === 'DIRECT_CLO_SCORE') {
      for (const mapping of dot.cloList) {
        const { rawScore, hasVT, hasMissing } = cellScoreFromDirectCLO(
          mapping.cloId,
          entry.diemTheoClo
        )
        if (hasVT) {
          if (dot.nhom === 'CK') isAbsentFinal = true
          issues.push({
            level: WARNING,
            code: dot.nhom === 'CK' ? 'ABSENT_FINAL_EXAM' : 'ABSENT_ASSESSMENT',
            scope: SCOPE_STUDENT,
            message: `Sinh viên vắng thi ở đợt "${dot.tenDotDanhGia}" (tính 0).`,
            dotDanhGiaId: dot.id,
            cloId: mapping.cloId
          })
          cells.push({ cloId: mapping.cloId, diem: 0, tyLePhanBo: mapping.tyLePhanBo })
        } else if (hasMissing) {
          hasMissingData = true
          issues.push({
            level: WARNING,
            code: 'MISSING_CLO_SCORE',
            scope: SCOPE_STUDENT,
            message: `Chưa nhập điểm trực tiếp cho CLO trong đợt "${dot.tenDotDanhGia}" (tính 0).`,
            dotDanhGiaId: dot.id,
            cloId: mapping.cloId
          })
          cells.push({ cloId: mapping.cloId, diem: 0, tyLePhanBo: mapping.tyLePhanBo })
        } else {
          cells.push({
            cloId: mapping.cloId,
            diem: roundStep(rawScore, course.quyTac.cheDoLamTron),
            diemTho: rawScore,
            tyLePhanBo: mapping.tyLePhanBo
          })
        }
      }
    }

    // Nhập theo điểm danh
    else {
      const {
        rawScore,
        symbolsLa,
        soVangKhongPhep: vangKp,
        soVangCoPhep: vangCp
      } = attendanceScoreFromMarks(entry.diemDanh, attendanceRules)
      soVangKhongPhep += vangKp
      soVangCoPhep += vangCp
      if (symbolsLa.length > 0) {
        issues.push({
          level: WARNING,
          code: 'UNKNOWN_ATTENDANCE_SYMBOL',
          scope: SCOPE_STUDENT,
          message: `Mã điểm danh lạ: ${symbolsLa.join(', ')} (tính hệ số 0).`,
          dotDanhGiaId: dot.id
        })
      }

      for (const mapping of dot.cloList) {
        cells.push({
          cloId: mapping.cloId,
          diem: roundStep(rawScore, course.quyTac.cheDoLamTron),
          diemTho: rawScore,
          tyLePhanBo: mapping.tyLePhanBo
        })
      }
    }

    // Tính cả đợt
    const { rawScore } = weightedMeanOf(
      cells.map((cell) => ({ value: cell.diem, weight: cell.tyLePhanBo }))
    )
    const componentScore = roundStep(rawScore, course.quyTac.cheDoLamTron)

    dotResults.push({
      dotDanhGiaId: dot.id,
      nhom: dot.nhom,
      diem: componentScore,
      clo: cells
    })
  }

  return {
    dotResults,
    issues,
    hasMissingData,
    isAbsentFinal,
    attendance: { soVangKhongPhep, soVangCoPhep }
  }
}
