/**
 * Gộp điểm ô (đợt, CLO) thành điểm CLO: toàn học phần, theo giai đoạn và TBC CLO.
 * Quy chuẩn: QĐ 450/QĐ-ĐHTĐ
 */

import Decimal from 'decimal.js'
import { roundStep, weightedMeanOf } from '../../rules'
import { numberToWordsVi } from '../../utils/numberToWordsVi'
import { cellWeight } from '../cell/cellWeight'
import type { AssessmentGroup, AssessmentResult, CLOResult, Course } from '../../types'

export type ScorePhase = 'process' | 'final'

export interface TbcCloResult {
  tbcClo: number
  tbcCloInWords: string
}

/**
 * Trung bình có trọng số điểm CLO của một tập đợt đánh giá.
 * CLO không có mặt trong tập đợt → không trả về khóa.
 */
function weightedCloAcross(
  course: Course,
  dotResults: AssessmentResult[],
  filterGroup?: AssessmentGroup[]
): Record<string, number> {
  const byDotId = new Map(dotResults.map((r) => [r.dotDanhGiaId, r]))
  const result: Record<string, number> = {}

  for (const clo of course.cloList) {
    const samples: { value: number; weight: Decimal }[] = []

    for (const dot of course.dotDanhGia) {
      if (filterGroup && !filterGroup.includes(dot.nhom)) continue
      const mapping = dot.cloList.find((m) => m.cloId === clo.id)
      if (!mapping) continue
      const dotResult = byDotId.get(dot.id)
      if (!dotResult) continue
      const cell = dotResult.clo.find((c) => c.cloId === clo.id)
      if (!cell) continue

      samples.push({
        value: cell.diem,
        weight: cellWeight(dot.trongSoPhanTram, mapping.tyLePhanBo)
      })
    }

    const { rawScore, totalWeight } = weightedMeanOf(samples)
    if (totalWeight.gt(0)) result[clo.id] = roundStep(rawScore, course.quyTac.cheDoLamTron)
  }

  return result
}

/** Điểm CLO toàn học phần (gom mọi đợt đánh giá). */
export function calculateCloResults(course: Course, dotResults: AssessmentResult[]): CLOResult[] {
  const scores = weightedCloAcross(course, dotResults)
  return course.cloList.map((clo) => ({ cloId: clo.id, diem: scores[clo.id] ?? 0 }))
}

/** Điểm CLO của giai đoạn Quá trình (CC + GK) hoặc Cuối kỳ (CK). */
export function calculatePhaseCloScores(
  course: Course,
  dotResults: AssessmentResult[],
  phase: ScorePhase
): Record<string, number> {
  return weightedCloAcross(course, dotResults, phase === 'process' ? ['CC', 'GK'] : ['CK'])
}

/** TBC CLO = trung bình cộng thuần các CLO của học phần. */
export function calculateTbcClo(course: Course, cloResults: CLOResult[]): TbcCloResult {
  const byId = new Map(cloResults.map((c) => [c.cloId, c.diem]))
  let sum = new Decimal(0)
  let count = 0

  for (const clo of course.cloList) {
    sum = sum.add(byId.get(clo.id) ?? 0)
    count++
  }

  const tbcClo = count > 0 ? roundStep(sum.div(count).toNumber(), course.quyTac.cheDoLamTron) : 0
  return {
    tbcClo,
    tbcCloInWords: numberToWordsVi(tbcClo, 1, true)
  }
}
