import Decimal from 'decimal.js'
import { roundStep } from '../../rules'
import type { Course, StudentQuestionScore } from '../../types'

/**
 * Điểm 0..10 của MỘT ô (đợt, CLO) từ điểm các câu hỏi của đề SV làm.
 *
 * - Câu `VT` (vắng thi) → ô 0 điểm, `hasVT` để tầng trên báo vắng thi.
 * - Câu trống → tính 0 nhưng giữ trọng số, `hasMissing` để cảnh báo (Quyết định #9).
 * - Quy tắc `mean_of_ratios`: trung bình tỷ lệ đạt từng câu × 10;
 *   còn lại: `Σđiểm / ΣđiểmTốiĐa × 10`.
 *
 * @returns `score` đã làm tròn theo `cheDoLamTron`, kèm cờ vắng thi / thiếu dữ liệu
 */
export const cellScoreFromQuestions = (
  questions: { id: string; diemToiDa: number }[],
  scores: StudentQuestionScore[],
  course: Course
): { score: number; hasVT: boolean; hasMissing: boolean } => {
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
