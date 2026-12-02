/**
 * Gộp điểm CLO thành điểm nhóm đánh giá CC/GK/CK và TB quá trình.
 * Quy chuẩn: QĐ 450/QĐ-ĐHTĐ
 */

import Decimal from 'decimal.js'
import { roundStep, weightedMeanOf } from '../../rules'
import { componentsByGroup } from '../../utils/courseModel'
import { cellWeight } from '../cell/cellWeight'
import type { AssessmentGroup, AssessmentResult, Course } from '../../types'

export interface GroupScoreDetail {
  nhom: AssessmentGroup
  score: number
  cloCodes: string[]
  cloScores: Record<string, number>
}

export interface GroupScoreResult {
  groupScores: Record<AssessmentGroup, GroupScoreDetail>
  tbQuaTrinh?: number
}

/** Điểm nhóm CC/GK/CK = trung bình cộng điểm các CLO có mặt trong nhóm. */
export function calculateGroupScores(
  course: Course,
  dotResults: AssessmentResult[]
): GroupScoreResult {
  const groups: AssessmentGroup[] = ['CC', 'GK', 'CK']
  const byDotId = new Map(dotResults.map((r) => [r.dotDanhGiaId, r]))
  const groupScores = {} as Record<AssessmentGroup, GroupScoreDetail>

  for (const group of groups) {
    const dots = componentsByGroup(course, [group])
    const cloCodes = Array.from(new Set(dots.flatMap((dot) => dot.cloList.map((m) => m.cloId))))
    const cloScores: Record<string, number> = {}
    let sumGroup = new Decimal(0)

    for (const cloId of cloCodes) {
      const samples: { value: number; weight: Decimal }[] = []
      for (const dot of dots) {
        const mapping = dot.cloList.find((m) => m.cloId === cloId)
        if (!mapping) continue
        const cell = byDotId.get(dot.id)?.clo.find((c) => c.cloId === cloId)
        if (!cell) continue
        samples.push({
          value: cell.diem,
          weight: cellWeight(dot.trongSoPhanTram, mapping.tyLePhanBo)
        })
      }
      const { rawScore, totalWeight } = weightedMeanOf(samples)
      const score = totalWeight.gt(0) ? roundStep(rawScore, course.quyTac.cheDoLamTron) : 0
      cloScores[cloId] = score
      sumGroup = sumGroup.add(score)
    }

    groupScores[group] = {
      nhom: group,
      score:
        cloCodes.length > 0
          ? roundStep(sumGroup.div(cloCodes.length).toNumber(), course.quyTac.cheDoLamTron)
          : 0,
      cloCodes,
      cloScores
    }
  }

  let tbQuaTrinh: number | undefined
  if (groupScores.CC.score > 0 || groupScores.GK.score > 0) {
    tbQuaTrinh = roundStep(
      new Decimal(groupScores.CC.score).add(groupScores.GK.score).div(2).toNumber(),
      course.quyTac.cheDoLamTron
    )
  }

  return { groupScores, tbQuaTrinh }
}
