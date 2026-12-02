import { describe, expect, it } from 'vitest'
import { cellScoreFromDirectCLO } from '@core/calculator/cell'
import type { StudentCLOScore } from '@core/types'

const scores = (...entries: Array<[string, StudentCLOScore['diem']]>): StudentCLOScore[] =>
  entries.map(([cloId, diem]) => ({ cloId, diem }))

describe('cellScoreFromDirectCLO — điểm CLO nhập trực tiếp', () => {
  it('trả đúng điểm thô của CLO (thang 0..10)', () => {
    const result = cellScoreFromDirectCLO('CLO2', scores(['CLO2', 7.25]))
    expect(result.rawScore).toBe(7.25)
    expect(result.hasVT).toBe(false)
    expect(result.hasMissing).toBe(false)
  })

  it('bỏ qua điểm của CLO khác', () => {
    const result = cellScoreFromDirectCLO('CLO3', scores(['CLO2', 9], ['CLO3', 4.5]))
    expect(result.rawScore).toBe(4.5)
  })

  it('VT → 0 điểm và bật cờ vắng thi', () => {
    const result = cellScoreFromDirectCLO('CLO2', scores(['CLO2', 'VT']))
    expect(result.rawScore).toBe(0)
    expect(result.hasVT).toBe(true)
    expect(result.hasMissing).toBe(false)
  })

  it('không có dòng điểm → 0 điểm và bật cờ thiếu dữ liệu', () => {
    const result = cellScoreFromDirectCLO('CLO4', scores(['CLO2', 8]))
    expect(result.rawScore).toBe(0)
    expect(result.hasVT).toBe(false)
    expect(result.hasMissing).toBe(true)
  })

  it('ô điểm null tính như chưa nhập', () => {
    const result = cellScoreFromDirectCLO('CLO2', scores(['CLO2', null]))
    expect(result.rawScore).toBe(0)
    expect(result.hasMissing).toBe(true)
  })

  it('điểm 0 đã nhập khác với chưa nhập: không bật cờ', () => {
    const result = cellScoreFromDirectCLO('CLO2', scores(['CLO2', 0]))
    expect(result.rawScore).toBe(0)
    expect(result.hasVT).toBe(false)
    expect(result.hasMissing).toBe(false)
  })
})
