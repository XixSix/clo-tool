import Decimal from 'decimal.js'
import { roundStep, weightedMeanOf } from '../../rules'
import { cellWeight } from '../cell/cellWeight'
import type { AssessmentGroup, AssessmentResult, Course } from '../../types'

/**
 * Trung bình có trọng số điểm CLO của một tập đợt đánh giá.
 * CLO không có mặt trong tập đợt → không trả về khóa.
 */
export const weightedCloAcross = (
  course: Course,
  dotResults: AssessmentResult[],
  filterGroup?: AssessmentGroup[]
): Record<string, number> => {
  const byDotId = new Map(dotResults.map((r) => [r.dotDanhGiaId, r]))
  const result: Record<string, number> = {}

  for (const clo of course.cloList) {
    const samples: { value: number; weight: Decimal }[] = []

    for (const dot of course.dotDanhGia) {
      if (filterGroup && !filterGroup.includes(dot.nhom)) continue

      // Tìm đợt đo CLO đang xét
      const mapping = dot.cloList.find((m) => m.cloId === clo.id)
      if (!mapping) continue

      // Check đợt có kết quả chưa dựa vào dotResults
      const dotResult = byDotId.get(dot.id)
      if (!dotResult) continue

      // Lấy ô điểm của CLO đang xét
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
