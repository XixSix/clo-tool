import Decimal from 'decimal.js'
import { roundStep, weightedMeanOf } from '../../rules'
import { DEFAULT_ATTENDANCE_RULES } from '../../rules/defaults'
import { attendanceFactor } from '../attendance'
import { deriveIssueFlags } from './issueFlags'
import type {
  AssessmentCLOScore,
  AssessmentResult,
  AttendanceRule,
  Course,
  Issue,
  ScoreValue,
  StudentCourseScoreRecord,
  StudentQuestionScore
} from '../../types'

export interface CellCalculationContext {
  dotResults: AssessmentResult[]
  issues: Issue[]
  hasMissingData: boolean
  isAbsentFinal: boolean
  /** Số buổi vắng cộng dồn các đợt điểm danh (dùng cho báo cáo). */
  attendance: { soVangKhongPhep: number; soVangCoPhep: number }
}

function cellScoreFromQuestions(
  questions: { id: string; diemToiDa: number }[],
  scores: StudentQuestionScore[],
  course: Course
): { score: number; hasVT: boolean; hasMissing: boolean } {
  let totalEarned = new Decimal(0)
  let totalMax = new Decimal(0)
  const ratios: number[] = []
  let hasVT = false
  let hasMissing = false

  for (const question of questions) {
    totalMax = totalMax.add(question.diemToiDa)
    const raw = scores.find((s) => s.questionId === question.id)?.diem

    if (raw === 'VT') {
      hasVT = true
      continue
    }
    if (raw === null || raw === undefined) {
      hasMissing = true
      if (question.diemToiDa > 0) ratios.push(0)
      continue
    }
    const value = Number(raw)
    totalEarned = totalEarned.add(value)
    if (question.diemToiDa > 0) {
      ratios.push(new Decimal(value).div(question.diemToiDa).toNumber())
    }
  }

  if (hasVT) return { score: 0, hasVT, hasMissing }

  let rawScore = 0
  if (course.quyTac.cachTinhCloBoPhan === 'mean_of_ratios') {
    if (ratios.length > 0) {
      const sum = ratios.reduce((acc, r) => acc.add(r), new Decimal(0))
      rawScore = sum.div(ratios.length).mul(10).toNumber()
    }
  } else if (totalMax.gt(0)) {
    rawScore = totalEarned.div(totalMax).mul(10).toNumber()
  }

  return { score: roundStep(rawScore, course.quyTac.cheDoLamTron), hasVT: false, hasMissing }
}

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
  let soVangKhongPhep = 0
  let soVangCoPhep = 0

  for (const dot of course.dotDanhGia) {
    const entry = record.diemTheoDotDanhGia.find((e) => e.dotDanhGiaId === dot.id)

    // Chưa có điểm cho đợt này → cả đợt 0 điểm và cảnh báo thiếu dữ liệu.
    if (!entry) {
      const isFinal = dot.nhom === 'CK'

      issues.push({
        level: 'warning',
        code: isFinal ? 'MISSING_FINAL_ENTRY' : 'MISSING_ASSESSMENT',
        scope: 'student',
        message: `Chưa nhập điểm cho đợt "${dot.tenDotDanhGia}" (tính 0).`,
        dotDanhGiaId: dot.id
      })

      dotResults.push({
        dotDanhGiaId: dot.id,
        nhom: dot.nhom,
        diem: 0,
        clo: dot.cloList.map((m) => ({ cloId: m.cloId, diem: 0 }))
      })
      continue
    }

    if (entry.cachNhapDiem !== dot.cachNhapDiem) {
      issues.push({
        level: 'warning',
        code: 'ENTRY_MODE_MISMATCH',
        scope: 'student',
        message: `Dữ liệu nhập của đợt "${dot.tenDotDanhGia}" không khớp cách nhập điểm đã khai báo.`,
        dotDanhGiaId: dot.id
      })
    }

    const cells: AssessmentCLOScore[] = []

    if (entry.cachNhapDiem === 'QUESTION_SCORE') {
      const isAllVariants = entry.deId === 'ALL' || entry.deId === ''
      const variant = dot.maDeList.find((v) => v.id === entry.deId)

      const dedupe = (questions: (typeof dot.maDeList)[number]['cauHoi']) => {
        const seen = new Set<string>()
        return questions.filter((q) => {
          if (seen.has(q.id)) return false
          seen.add(q.id)
          return true
        })
      }

      if (!isAllVariants && !variant) {
        // Mã đề không khớp cấu hình → không đoán đề, chấm 0 và cảnh báo.
        issues.push({
          level: 'warning',
          code: 'UNKNOWN_EXAM_VARIANT',
          scope: 'student',
          message: `Mã đề "${entry.deId}" của đợt "${dot.tenDotDanhGia}" không có trong cấu hình (tính 0).`,
          dotDanhGiaId: dot.id
        })
        for (const mapping of dot.cloList) cells.push({ cloId: mapping.cloId, diem: 0 })
      } else {
        // deId = 'ALL' → sinh viên làm mọi đề: gộp câu của tất cả mã đề.
        const allQuestionsOfDot = isAllVariants
          ? dedupe(dot.maDeList.flatMap((v) => v.cauHoi))
          : (variant?.cauHoi ?? [])

        if (allQuestionsOfDot.length === 0) {
          issues.push({
            level: 'warning',
            code: 'MISSING_EXAM_VARIANT',
            scope: 'student',
            message: `Đợt "${dot.tenDotDanhGia}" chưa khai báo mã đề nào.`,
            dotDanhGiaId: dot.id
          })
          for (const mapping of dot.cloList) cells.push({ cloId: mapping.cloId, diem: 0 })
        } else {
          for (const mapping of dot.cloList) {
            const questions = allQuestionsOfDot.filter((q) => q.cloId === mapping.cloId)
            if (questions.length === 0) {
              cells.push({ cloId: mapping.cloId, diem: 0 })
              continue
            }
            const { score, hasVT, hasMissing } = cellScoreFromQuestions(
              questions,
              entry.diemTheoCau,
              course
            )
            if (hasVT) {
              issues.push({
                level: 'warning',
                code: dot.nhom === 'CK' ? 'ABSENT_FINAL_EXAM' : 'ABSENT_ASSESSMENT',
                scope: 'student',
                message: `Sinh viên vắng thi ở đợt "${dot.tenDotDanhGia}" (tính 0).`,
                dotDanhGiaId: dot.id,
                cloId: mapping.cloId
              })
            } else if (hasMissing) {
              issues.push({
                level: 'warning',
                code: 'MISSING_QUESTION_SCORE',
                scope: 'student',
                message: `Thiếu dữ liệu ở một số câu của đợt "${dot.tenDotDanhGia}" (câu trống tính 0).`,
                dotDanhGiaId: dot.id,
                cloId: mapping.cloId
              })
            }
            cells.push({ cloId: mapping.cloId, diem: score })
          }
        }
      }
    } else if (entry.cachNhapDiem === 'DIRECT_CLO_SCORE') {
      for (const mapping of dot.cloList) {
        const raw = entry.diemTheoClo.find((c) => c.cloId === mapping.cloId)?.diem
        if (raw === 'VT') {
          issues.push({
            level: 'warning',
            code: dot.nhom === 'CK' ? 'ABSENT_FINAL_EXAM' : 'ABSENT_ASSESSMENT',
            scope: 'student',
            message: `Sinh viên vắng thi ở đợt "${dot.tenDotDanhGia}" (tính 0).`,
            dotDanhGiaId: dot.id,
            cloId: mapping.cloId
          })
          cells.push({ cloId: mapping.cloId, diem: 0 })
        } else if (raw === null || raw === undefined) {
          issues.push({
            level: 'warning',
            code: 'MISSING_CLO_SCORE',
            scope: 'student',
            message: `Chưa nhập điểm trực tiếp cho CLO trong đợt "${dot.tenDotDanhGia}" (tính 0).`,
            dotDanhGiaId: dot.id,
            cloId: mapping.cloId
          })
          cells.push({ cloId: mapping.cloId, diem: 0 })
        } else {
          const value = Number(raw)
          cells.push({
            cloId: mapping.cloId,
            diem: roundStep(value, course.quyTac.cheDoLamTron),
            diemTho: value
          })
        }
      }
    } else {
      const {
        rawScore,
        symbolsLa,
        soVangKhongPhep: vangKp,
        soVangCoPhep: vangCp
      } = attendanceFactor(entry.diemDanh, attendanceRules)
      soVangKhongPhep += vangKp
      soVangCoPhep += vangCp
      if (symbolsLa.length > 0) {
        issues.push({
          level: 'warning',
          code: 'UNKNOWN_ATTENDANCE_SYMBOL',
          scope: 'student',
          message: `Mã điểm danh lạ: ${symbolsLa.join(', ')} (tính hệ số 0).`,
          dotDanhGiaId: dot.id
        })
      }
      const rounded = roundStep(rawScore, course.quyTac.cheDoLamTron)
      for (const mapping of dot.cloList) {
        cells.push({ cloId: mapping.cloId, diem: rounded, diemTho: rawScore })
      }
    }

    const componentScore = weightedMeanOf(
      cells.map((cell, idx) => ({ value: cell.diem, weight: dot.cloList[idx]?.tyLePhanBo ?? 0 })),
      course.quyTac.cheDoLamTron
    ).value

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
    ...deriveIssueFlags(issues),
    attendance: { soVangKhongPhep, soVangCoPhep }
  }
}

/** Tiện ích: điểm một ô (đợt, CLO) từ kết quả đợt. */
export function cellScoreOf(result: AssessmentResult, cloId: string): number | undefined {
  return result.clo.find((c) => c.cloId === cloId)?.diem
}

/** Tiện ích: chuẩn hóa giá trị điểm thô. */
export function normalizeScoreValue(value: ScoreValue): ScoreValue {
  return value ?? null
}
