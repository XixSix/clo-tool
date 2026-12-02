import { describe, expect, it } from 'vitest'
import { attendanceScoreFromMarks } from '@core/calculator/attendance'
import { DEFAULT_ATTENDANCE_RULES } from '@core/rules'
import type { AttendanceRule } from '@core/types'

const marks = (...symbols: string[]): { buoiDiemDanhId: string; kyHieu: string }[] =>
  symbols.map((kyHieu, i) => ({ buoiDiemDanhId: `B${i + 1}`, kyHieu }))

const rules = (...pairs: [string, number][]): AttendanceRule[] =>
  pairs.map(([kyHieu, heSo]) => ({ kyHieu, heSo }))

describe('attendanceScoreFromMarks — công thức CC cơ bản', () => {
  it('tất cả X → 10', () => {
    const result = attendanceScoreFromMarks(marks('X', 'X', 'X', 'X'))
    expect(result.rawScore).toBe(10)
    expect(result.soVangKhongPhep).toBe(0)
    expect(result.soVangCoPhep).toBe(0)
    expect(result.symbolsLa).toEqual([])
  })

  it('trộn X/OL/M/V-CP/V → Σhệ số / số buổi × 10', () => {
    const result = attendanceScoreFromMarks(marks('X', 'OL', 'M', 'V-CP', 'V'))
    expect(result.rawScore).toBe(6)
    expect(result.soVangKhongPhep).toBe(1)
    expect(result.soVangCoPhep).toBe(1)
  })

  it('một buổi M → 5', () => {
    expect(attendanceScoreFromMarks(marks('M')).rawScore).toBe(5)
  })

  it('danh sách rỗng → 0, không cảnh báo', () => {
    const result = attendanceScoreFromMarks([])
    expect(result.rawScore).toBe(0)
    expect(result.symbolsLa).toEqual([])
    expect(result.soVangKhongPhep).toBe(0)
    expect(result.soVangCoPhep).toBe(0)
  })

  it('tất cả V → 0 và đếm đủ vắng không phép', () => {
    const result = attendanceScoreFromMarks(marks('V', 'V', 'V'))
    expect(result.rawScore).toBe(0)
    expect(result.soVangKhongPhep).toBe(3)
  })
})

describe('attendanceScoreFromMarks — buổi chưa diễn ra', () => {
  it('toàn ô trống → 0', () => {
    const result = attendanceScoreFromMarks(marks('', '', ''))
    expect(result.rawScore).toBe(0)
    expect(result.soVangKhongPhep).toBe(0)
    expect(result.soVangCoPhep).toBe(0)
    expect(result.symbolsLa).toEqual([])
  })

  it('ô trống không vào mẫu số', () => {
    const result = attendanceScoreFromMarks(marks('X', 'V', '', ''))
    expect(result.rawScore).toBe(5)
    expect(result.soVangKhongPhep).toBe(1)
  })

  it('ký hiệu chỉ toàn khoảng trắng coi như ô trống', () => {
    expect(attendanceScoreFromMarks(marks('   ')).rawScore).toBe(0)
  })
})

describe('attendanceScoreFromMarks — vắng và ký hiệu lạ', () => {
  it('V-CP hệ số 0,5 và đếm vắng có phép', () => {
    const result = attendanceScoreFromMarks(marks('V-CP', 'V-CP'))
    expect(result.rawScore).toBe(5)
    expect(result.soVangCoPhep).toBe(2)
    expect(result.soVangKhongPhep).toBe(0)
  })

  it('ký hiệu lạ vẫn tính vào mẫu số', () => {
    const result = attendanceScoreFromMarks(marks('X', 'P'))
    expect(result.rawScore).toBe(5)
    expect(result.symbolsLa).toEqual(['P'])
  })

  it('nhiều ký hiệu lạ giữ nguyên thứ tự xuất hiện', () => {
    const result = attendanceScoreFromMarks(marks('X', 'P', 'Q'))
    expect(result.rawScore).toBeCloseTo(3.3333, 3)
    expect(result.symbolsLa).toEqual(['P', 'Q'])
  })

  it('"vcp" không gạch: đếm vắng có phép nhưng hệ số 0 (hành vi hiện tại)', () => {
    const result = attendanceScoreFromMarks(marks('vcp'))
    expect(result.rawScore).toBe(0)
    expect(result.soVangCoPhep).toBe(1)
    expect(result.symbolsLa).toEqual(['vcp'])
  })
})

describe('attendanceScoreFromMarks — chuẩn hoá ký hiệu', () => {
  it('trim và không phân biệt hoa thường', () => {
    expect(attendanceScoreFromMarks(marks(' x ', 'ol ')).rawScore).toBe(10)
  })

  it('V-CP viết thường vẫn khớp bảng quy đổi', () => {
    const result = attendanceScoreFromMarks(marks('v-cp', ' m '))
    expect(result.rawScore).toBe(5)
    expect(result.soVangCoPhep).toBe(1)
  })

  it('V và v cùng là vắng không phép', () => {
    expect(attendanceScoreFromMarks(marks('V', 'v')).soVangKhongPhep).toBe(2)
  })

  it('symbolsLa giữ chữ gốc sau trim, không uppercase', () => {
    expect(attendanceScoreFromMarks(marks(' p ')).symbolsLa).toEqual(['p'])
  })
})

describe('attendanceScoreFromMarks — bảng quy đổi tuỳ biến', () => {
  it('rules truyền vào thay hoàn toàn bảng mặc định', () => {
    const result = attendanceScoreFromMarks(marks('P', 'X'), rules(['P', 1]))
    expect(result.rawScore).toBe(5)
    expect(result.symbolsLa).toEqual(['X'])
  })

  it('rules rỗng → mọi ký hiệu đều lạ', () => {
    const result = attendanceScoreFromMarks(marks('X'), [])
    expect(result.rawScore).toBe(0)
    expect(result.symbolsLa).toEqual(['X'])
  })

  it('trùng kyHieu trong rules → dòng sau thắng (Map)', () => {
    const result = attendanceScoreFromMarks(marks('X'), [
      { kyHieu: 'X', heSo: 1 },
      { kyHieu: 'X', heSo: 0.5 }
    ])
    expect(result.rawScore).toBe(5)
  })

  it('kyHieu trong rules được trim/uppercase khi dựng bảng tra', () => {
    const result = attendanceScoreFromMarks(marks('V-CP'), rules([' v-cp ', 0.5]))
    expect(result.rawScore).toBe(5)
    expect(result.soVangCoPhep).toBe(1)
  })
})

describe('attendanceScoreFromMarks — số học và giới hạn cấu hình (B9)', () => {
  it('Decimal giữ đúng 6.25, không lỗi float', () => {
    expect(attendanceScoreFromMarks(marks('X', 'OL', 'M', 'V')).rawScore).toBe(6.25)
  })

  it('trung bình lẻ cho kết quả đúng', () => {
    expect(attendanceScoreFromMarks(marks('X', 'M', 'V')).rawScore).toBe(5)
  })

  // Characterization: công thức giả định heSo ∈ [0, 1]; chưa có validate (B9).
  it('characterization: heSo = 2 làm CC vượt thang 10', () => {
    const result = attendanceScoreFromMarks(marks('X', 'X', 'X', 'X'), rules(['X', 2]))
    expect(result.rawScore).toBe(20)
  })

  it('characterization: heSo âm cho điểm âm (chưa chặn)', () => {
    const result = attendanceScoreFromMarks(marks('V'), rules(['V', -1]))
    expect(result.rawScore).toBe(-10)
  })

  it('bảng mặc định có đúng 5 ký hiệu QĐ450', () => {
    expect(DEFAULT_ATTENDANCE_RULES.map((r) => `${r.kyHieu}:${r.heSo}`)).toEqual([
      'X:1',
      'OL:1',
      'M:0.5',
      'V-CP:0.5',
      'V:0'
    ])
  })
})
