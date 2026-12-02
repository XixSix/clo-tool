import Decimal from 'decimal.js'
import { roundStep } from '../../rules'
import { numberToWordsVi } from '../../utils/numberToWordsVi'
import type { CLOResult, Course, TbcCloResult } from '../../types'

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
