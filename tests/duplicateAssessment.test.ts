import { describe, expect, it } from 'vitest'
import { DEFAULT_BUSINESS_RULES } from '@core/rules'
import type { EditorConfig } from '../src/renderer/src/components/screens/courses/course-editor-types'
import { duplicateAssessment } from '../src/renderer/src/lib/duplicate-assessment'
import {
  editorToCourse,
  courseToEditor
} from '../src/renderer/src/components/screens/courses/course-adapter'

function fixture(): EditorConfig {
  return {
    courseInfo: {
      maHp: 'MH1',
      tenHp: 'Môn học',
      soTinChi: 3,
      hinhThucThi: 'Viết',
      loaiHp: 'thuong'
    },
    cloList: [{ _id: 'clo', maClo: 'CLO1', noiDung: 'Nội dung', bacNangLuc: '2/6' }],
    keHoachDanhGia: [
      {
        _id: 'plan',
        nhom: 'GK',
        thanhPhan: 'Giữa kỳ',
        maDauDiem: 'GK1',
        clo: 'CLO1',
        trongSoPhanTram: 30,
        cachNhapDiem: 'QUESTION_SCORE'
      }
    ],
    cauHoi: ['A', 'B'].map((maDe, i) => ({
      _id: `q${i}`,
      maCotDiem: `GK1_C0${i + 1}`,
      maDauDiem: 'GK1',
      cau: '1',
      clo: 'CLO1',
      diemToiDa: 10,
      maDe,
      loai: 'TL'
    })),
    maTranPlo: [{ _id: 'plo', plo: 'PLO1', pi: 'PI1', clo: 'CLO1' }],
    quyTac: DEFAULT_BUSINESS_RULES
  }
}

describe('Nhân bản đợt đánh giá', () => {
  it('giữ đề, câu, CLO, trọng số; sinh mã và ID mới, không sửa đợt gốc', () => {
    const original = fixture()
    const before = structuredClone(original)
    const { config, code } = duplicateAssessment(original, 'GK1')
    expect(code).toBe('GK2')
    expect(original).toEqual(before)
    expect(config.keHoachDanhGia[1]).toMatchObject({
      maDauDiem: 'GK2',
      clo: 'CLO1',
      trongSoPhanTram: 30,
      thanhPhan: 'Giữa kỳ (bản sao)'
    })
    expect(config.cauHoi.slice(2).map((q) => q.maDe)).toEqual(['A', 'B'])
    expect(new Set(config.cauHoi.map((q) => q.maCotDiem)).size).toBe(4)
    expect(new Set(config.cauHoi.map((q) => q._id)).size).toBe(4)
    expect(config.keHoachDanhGia[1]._id).not.toBe(original.keHoachDanhGia[0]._id)
    config.cauHoi[2].diemToiDa = 5
    expect(original.cauHoi[0].diemToiDa).toBe(10)
    expect(duplicateAssessment(config, 'GK1').code).toBe('GK3')
  })

  it('giữ được đợt nhập điểm trực tiếp hoặc đợt chưa chọn CLO', () => {
    const original = fixture()
    original.cauHoi = []
    original.keHoachDanhGia[0].cachNhapDiem = 'DIRECT_CLO_SCORE'
    original.keHoachDanhGia[0].clo = '__PLACEHOLDER__'
    const { config } = duplicateAssessment(original, 'GK1')
    expect(config.cauHoi).toEqual([])
    expect(config.keHoachDanhGia[1]).toMatchObject({
      clo: '__PLACEHOLDER__',
      cachNhapDiem: 'DIRECT_CLO_SCORE'
    })
  })

  it('đặt bản sao ngay sau đợt gốc kể cả khi các dòng CLO nằm xen kẽ', () => {
    const original = fixture()
    const [source] = original.keHoachDanhGia
    original.keHoachDanhGia.push(
      { ...source, _id: 'other', maDauDiem: 'CK1' },
      { ...source, _id: 'more', clo: 'CLO2' }
    )
    const { config } = duplicateAssessment(original, 'GK1')
    expect(config.keHoachDanhGia.map((row) => row.maDauDiem)).toEqual([
      'GK1', 'GK2', 'GK2', 'CK1', 'GK1'
    ])
    expect(editorToCourse(config).dotDanhGia.map((dot) => dot.id)).toEqual(['GK1', 'GK2', 'CK1'])
  })

  it('né cả mã cột đã dùng bởi đợt khác', () => {
    const original = fixture()
    original.cauHoi.push({
      ...original.cauHoi[0],
      _id: 'other',
      maDauDiem: 'CK1',
      maCotDiem: 'GK2_C01'
    })
    const { config } = duplicateAssessment(original, 'GK1')
    expect(config.cauHoi.slice(3).map((q) => q.maCotDiem)).toEqual(['GK2_C02', 'GK2_C03'])
  })

  it('không mất ánh xạ PLO khi lưu và mở lại môn sau khi bỏ màn nhập', () => {
    const original = fixture()
    const { config } = duplicateAssessment(original, 'GK1')
    const restored = courseToEditor(editorToCourse(config))
    expect(restored.maTranPlo).toEqual([{ plo: 'PLO1', pi: 'PI1', clo: 'CLO1' }])
  })
})
