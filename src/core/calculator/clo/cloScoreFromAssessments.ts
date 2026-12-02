import { weightedCloAcross } from './weightedCloAcross'
import type { AssessmentResult, CLOResult, Course } from '../../types'

export type ScorePhase = 'process' | 'final'

/** Điểm CLO toàn học phần (gom mọi đợt đánh giá). */
export function cloScoreFromAssessments(
  course: Course,
  dotResults: AssessmentResult[]
): CLOResult[] {
  const scores = weightedCloAcross(course, dotResults)
  return course.cloList.map((clo) => ({ cloId: clo.id, diem: scores[clo.id] ?? 0 }))
}

/** Điểm CLO của giai đoạn Quá trình (CC + GK) hoặc Cuối kỳ (CK). */
export function phaseCloScoreFromAssessments(
  course: Course,
  dotResults: AssessmentResult[],
  phase: ScorePhase
): Record<string, number> {
  return weightedCloAcross(course, dotResults, phase === 'process' ? ['CC', 'GK'] : ['CK'])
}
