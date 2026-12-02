import { describe, expect, it } from 'vitest'
import { cellScoreFromQuestions } from '@core/calculator/cell'
import type { ExamQuestion, StudentQuestionScore } from '@core/types'

const questions = (...maxes: number[]): ExamQuestion[] =>
  maxes.map((diemToiDa, i) => ({
    id: `Q${i + 1}`,
    cau: `Câu ${i + 1}`,
    cloId: 'CLO1',
    diemToiDa,
    loai: 'TL'
  }))

const scores = (...values: Array<StudentQuestionScore['diem']>): StudentQuestionScore[] =>
  values.map((diem, i) => ({ questionId: `Q${i + 1}`, diem }))

describe('cellScoreFromQuestions — mean_of_ratios', () => {
  it('12 câu 0,25 điểm, đúng 9 → 7.5', () => {
    const result = cellScoreFromQuestions(
      questions(...Array(12).fill(0.25)),
      scores(...Array.from({ length: 12 }, (_, i) => (i < 9 ? 0.25 : 0))),
      'mean_of_ratios'
    )
    expect(result.rawScore).toBe(7.5)
    expect(result.hasVT).toBe(false)
    expect(result.hasMissing).toBe(false)
  })

  it('mỗi câu nặng như nhau bất kể điểm tối đa', () => {
    // Câu max 1 sai hoàn toàn + câu max 9 đúng hoàn toàn → trung bình tỷ lệ = 50%
    const result = cellScoreFromQuestions(questions(1, 9), scores(1, 0), 'mean_of_ratios')
    expect(result.rawScore).toBe(5)
  })

  it('trung bình tỷ lệ của 2 câu lẻ không làm tròn', () => {
    const result = cellScoreFromQuestions(questions(3), scores(2), 'mean_of_ratios')
    expect(result.rawScore).toBeCloseTo(6.6667, 4)
  })
})

describe('cellScoreFromQuestions — ratio_of_sums', () => {
  it('Σđiểm / ΣđiểmTốiĐa × 10', () => {
    const result = cellScoreFromQuestions(questions(2, 2.5), scores(1.5, 2), 'ratio_of_sums')
    expect(result.rawScore).toBeCloseTo(7.7778, 4)
  })

  it('câu điểm tối đa lớn ảnh hưởng nhiều hơn', () => {
    // được 9/9 câu lớn, 0/1 câu nhỏ → 9/10
    const result = cellScoreFromQuestions(questions(1, 9), scores(0, 9), 'ratio_of_sums')
    expect(result.rawScore).toBe(9)
  })
})

describe('cellScoreFromQuestions — đề có câu điểm tối đa khác nhau', () => {
  it('hai cách tính cho kết quả khác nhau', () => {
    const qs = questions(1, 9)
    const ss = scores(1, 0)
    expect(cellScoreFromQuestions(qs, ss, 'mean_of_ratios').rawScore).toBe(5)
    expect(cellScoreFromQuestions(qs, ss, 'ratio_of_sums').rawScore).toBe(1)
  })
})

describe('cellScoreFromQuestions — vắng thi và thiếu dữ liệu', () => {
  it('một câu VT → cả ô 0 điểm, bật hasVT, không bật hasMissing', () => {
    const result = cellScoreFromQuestions(questions(2, 2), scores(2, 'VT'), 'mean_of_ratios')
    expect(result.rawScore).toBe(0)
    expect(result.hasVT).toBe(true)
    expect(result.hasMissing).toBe(false)
  })

  it('VT thắng cả khi câu khác có điểm', () => {
    const result = cellScoreFromQuestions(questions(2, 2, 2), scores(2, 2, 'VT'), 'ratio_of_sums')
    expect(result.rawScore).toBe(0)
    expect(result.hasVT).toBe(true)
  })

  it('câu trống tính 0 nhưng vẫn ở mẫu số (Quyết định #9)', () => {
    const result = cellScoreFromQuestions(questions(2, 2), scores(2, null), 'mean_of_ratios')
    expect(result.rawScore).toBe(5)
    expect(result.hasMissing).toBe(true)
    expect(result.hasVT).toBe(false)
  })

  it('trộn VT và câu trống → raw 0, bật cả hai cờ', () => {
    const result = cellScoreFromQuestions(
      questions(2, 2, 2),
      scores('VT', null, 2),
      'mean_of_ratios'
    )
    expect(result.rawScore).toBe(0)
    expect(result.hasVT).toBe(true)
    expect(result.hasMissing).toBe(true)
  })
})

describe('cellScoreFromQuestions — biên', () => {
  it('không có câu nào → 0, không cờ', () => {
    const result = cellScoreFromQuestions([], [], 'mean_of_ratios')
    expect(result.rawScore).toBe(0)
    expect(result.hasVT).toBe(false)
    expect(result.hasMissing).toBe(false)
  })

  it('tất cả câu trống → 0 và bật hasMissing', () => {
    const result = cellScoreFromQuestions(questions(2, 2), scores(null, null), 'ratio_of_sums')
    expect(result.rawScore).toBe(0)
    expect(result.hasMissing).toBe(true)
  })

  it('câu điểm tối đa 0 bị loại khỏi mẫu số', () => {
    const result = cellScoreFromQuestions(questions(0, 2), scores(0, 2), 'mean_of_ratios')
    expect(result.rawScore).toBe(10)
  })

  it('tổng điểm tối đa 0 → 0', () => {
    const result = cellScoreFromQuestions(questions(0), scores(0), 'ratio_of_sums')
    expect(result.rawScore).toBe(0)
  })

  it('trả giá trị thô chưa làm tròn', () => {
    const result = cellScoreFromQuestions(questions(3, 3, 3), scores(1, 1, 1), 'mean_of_ratios')
    expect(result.rawScore).toBeCloseTo(3.3333, 4)
  })
})
