import Decimal from 'decimal.js'
import type { BusinessRules, ExamQuestion, StudentQuestionScore } from '../../types'

/**
 * Điểm thô (0..10) của MỘT ô (đợt, CLO) từ điểm các câu hỏi của đề SV làm.
 *
 * - Câu `VT` (vắng thi) → 0 điểm, `hasVT` để tầng trên báo vắng thi.
 * - Câu trống → tính 0 nhưng giữ trọng số, `hasMissing` để cảnh báo (Quyết định #9).
 * - Quy tắc `mean_of_ratios`: trung bình tỷ lệ đạt từng câu × 10;
 *   còn lại: `Σđiểm / ΣđiểmTốiĐa × 10`.
 * - Không làm tròn: trả `rawScore` thô để caller tự áp `cheDoLamTron`.
 *
 * @returns `rawScore` (0..10, chưa làm tròn), kèm cờ vắng thi / thiếu dữ liệu
 */
export const cellScoreFromQuestions = (
  questions: readonly ExamQuestion[],
  scores: StudentQuestionScore[],
  cachTinhCloBoPhan: BusinessRules['cachTinhCloBoPhan']
): { rawScore: number; hasVT: boolean; hasMissing: boolean } => {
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
    totalEarned = totalEarned.add(raw)
    if (question.diemToiDa > 0) {
      ratios.push(new Decimal(raw).div(question.diemToiDa).toNumber())
    }
  }

  if (hasVT) return { rawScore: 0, hasVT, hasMissing }

  let rawScore = 0
  if (cachTinhCloBoPhan === 'mean_of_ratios') {
    if (ratios.length > 0) {
      const sum = ratios.reduce((acc, r) => acc.add(r), new Decimal(0))
      rawScore = sum.div(ratios.length).mul(10).toNumber()
    }
  } else if (totalMax.gt(0)) {
    rawScore = totalEarned.div(totalMax).mul(10).toNumber()
  }

  return { rawScore, hasVT: false, hasMissing }
}
