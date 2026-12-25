/**
 * Test ánh xạ lỗi core → vị trí UI trong editor cấu hình môn.
 *
 * Dùng chính dữ liệu mẫu (buildMockCourse) đi qua vòng adapter → validate để
 * bảo đảm không có false positive và mỗi issue rơi đúng bucket.
 */

import { describe, expect, it } from 'vitest'
import { validateCourse } from '@core/validator/course'
import type { CourseConfig, EditorConfig } from '../src/renderer/src/components/screens/courses/course-editor-types'
import {
  courseToEditor,
  editorConfigToCourse
} from '../src/renderer/src/components/screens/courses/course-adapter'
import {
  collectEditorIssues,
  dedupeIssues,
  locateIssues
} from '../src/renderer/src/lib/course-issue-locator'
import { reorderAssessments } from '../src/renderer/src/lib/reorder-assessments'
import { buildMockCourse } from './fixtures/mockClass'

let counter = 0
function nextId(prefix: string): string {
  counter += 1
  return `${prefix}-${counter}`
}

function toEditor(config: CourseConfig): EditorConfig {
  return {
    ...config,
    cloList: config.cloList.map((clo) => ({ ...clo, _id: nextId('clo') })),
    keHoachDanhGia: config.keHoachDanhGia.map((row) => ({ ...row, _id: nextId('plan') })),
    cauHoi: config.cauHoi.map((row) => ({ ...row, _id: nextId('question') })),
    maTranPlo: config.maTranPlo.map((row) => ({ ...row, _id: nextId('plo') }))
  }
}

function loadMockEditor(): EditorConfig {
  return toEditor(courseToEditor(buildMockCourse()))
}

describe('Đổi thứ tự đợt đánh giá', () => {
  it('giữ thứ tự đợt sau khi lưu và mở lại, giữ nguyên các dòng CLO và câu hỏi', () => {
    const original = loadMockEditor()
    const rows = reorderAssessments(original.keHoachDanhGia, 'CC', 'CK', 'after')
    const moved = editorConfigToCourse({ ...original, keHoachDanhGia: rows })
    expect(moved.dotDanhGia.map((dot) => dot.id)).toEqual(['GKT', 'GTX', 'CK', 'CC'])
    expect(courseToEditor(moved).keHoachDanhGia.map((row) => row.maDauDiem)).toEqual(
      rows.map((row) => row.maDauDiem)
    )
    const before = editorConfigToCourse(original).dotDanhGia
    expect(moved.dotDanhGia).toEqual([before[1], before[2], before[3], before[0]])
    expect(reorderAssessments(rows, 'CC', 'GKT', 'before')).toEqual(original.keHoachDanhGia)
  })

  it('di chuyển được cả đợt trống trong bản nháp', () => {
    const editor = loadMockEditor()
    editor.keHoachDanhGia.push({
      ...editor.keHoachDanhGia[0],
      _id: 'empty',
      maDauDiem: 'EMPTY',
      clo: '__PLACEHOLDER__',
      trongSoPhanTram: 0
    })
    const rows = reorderAssessments(editor.keHoachDanhGia, 'EMPTY', 'CC', 'before')
    expect(rows[0].maDauDiem).toBe('EMPTY')
    expect(reorderAssessments(rows, 'EMPTY', 'CC', 'before')).toBe(rows)
    expect(editorConfigToCourse({ ...editor, keHoachDanhGia: rows }).dotDanhGia[0].id).toBe('CC')
  })
})

describe('locateIssues — dữ liệu mẫu vòng tròn', () => {
  it('môn không nhập ma trận PI/PLO không phát sinh lỗi hay cảnh báo mới', () => {
    const editor = loadMockEditor()
    const before = validateCourse(editorConfigToCourse(editor))
    editor.maTranPlo = []
    for (const issue of validateCourse(editorConfigToCourse(editor))) {
      expect(before).toContainEqual(issue)
    }
  })

  it('CLO chưa được đo chỉ báo lỗi ở đầu danh sách các đợt đánh giá', () => {
    const editor = loadMockEditor()
    editor.cloList.push({ ...editor.cloList[0], _id: nextId('clo'), maClo: 'CLO99' })
    const issues = validateCourse(editorConfigToCourse(editor))
    const located = locateIssues(issues, editor)
    const issue = located.planGlobal.find((i) => i.message.includes('CLO "CLO99" không được'))
    expect(issue?.level).toBe('error')
    expect(located.tabOfIssue.get(issue!)).toBe('plan-exam')
    expect(located.clo.CLO99).toBeUndefined()
  })

  it('không có lỗi sau khi nạp và chuẩn hoá trọng số', () => {
    const editor = loadMockEditor()
    const issues = dedupeIssues([
      ...validateCourse(editorConfigToCourse(editor)),
      ...collectEditorIssues(editor)
    ])
    expect(issues.filter((issue) => issue.level === 'error')).toEqual([])
  })

  it('mọi issue đều có tab và tabStats đếm đủ', () => {
    const editor = loadMockEditor()
    const issues = dedupeIssues([
      ...validateCourse(editorConfigToCourse(editor)),
      ...collectEditorIssues(editor)
    ])
    const located = locateIssues(issues, editor)
    expect(located.tabOfIssue.size).toBe(issues.length)
    const total =
      located.tabStats['info-clo'].errors +
      located.tabStats['info-clo'].warnings +
      located.tabStats['plan-exam'].errors +
      located.tabStats['plan-exam'].warnings +
      located.tabStats.plo.errors +
      located.tabStats.plo.warnings
    expect(total).toBe(issues.length)
  })
})

describe('locateIssues — lỗi trọng số', () => {
  it('giữ nguyên trọng số 3 chữ số thập phân khi lưu và tải lại', () => {
    const editor = loadMockEditor()
    const rows = editor.keHoachDanhGia.filter((row) => row.maDauDiem === 'GKT')
    rows[0].trongSoPhanTram = 7.123
    rows[1].trongSoPhanTram = 0.001
    rows[2].trongSoPhanTram = 7.876
    const course = editorConfigToCourse(editor)
    expect(validateCourse(course).filter((issue) => issue.level === 'error')).toEqual([])
    const reloaded = courseToEditor(course)
    expect(
      reloaded.keHoachDanhGia
        .filter((row) => row.maDauDiem === 'GKT')
        .map((row) => row.trongSoPhanTram)
    ).toEqual(rows.map((row) => row.trongSoPhanTram))
  })

  it('trọng số 4 chữ số thập phân rơi vào bucket đợt đánh giá', () => {
    const editor = loadMockEditor()
    const rows = editor.keHoachDanhGia.filter((row) => row.maDauDiem === 'GKT')
    rows[0].trongSoPhanTram = 7.1234
    rows[1].trongSoPhanTram = 3.8766

    const issues = dedupeIssues([
      ...validateCourse(editorConfigToCourse(editor)),
      ...collectEditorIssues(editor)
    ])
    expect(issues.some((i) => i.level === 'error' && i.targetId === 'GKT')).toBe(true)

    const located = locateIssues(issues, editor)
    expect((located.dot.GKT ?? []).length).toBeGreaterThan(0)
  })
})

describe('collectEditorIssues', () => {
  it('CLO có nội dung nhưng trống mã → bucket clo.__empty__', () => {
    const editor = loadMockEditor()
    editor.cloList[0] = { ...editor.cloList[0], maClo: '' }

    const issues = collectEditorIssues(editor)
    const located = locateIssues(issues, editor)
    expect((located.clo.__empty__ ?? []).length).toBeGreaterThan(0)
  })

  it('dòng kế hoạch chưa chọn CLO bị bắt', () => {
    const editor = loadMockEditor()
    const row = editor.keHoachDanhGia[0]
    row.clo = ''
    const issues = collectEditorIssues(editor)
    expect(
      issues.some((i) => i.scope === 'assessment' && i.targetId === row.maDauDiem)
    ).toBe(true)
  })

  it('dòng ma trận thiếu PLO hoặc PI bị cảnh báo', () => {
    const editor = loadMockEditor()
    editor.maTranPlo.push({ _id: nextId('plo'), plo: 'PLO9', pi: '', clo: 'CLO1' })
    const issues = collectEditorIssues(editor)
    expect(issues.some((i) => i.scope === 'plo' && i.level === 'warning')).toBe(true)
  })
})
