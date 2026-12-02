# Kế hoạch sửa core — theo folder

Trạng thái: **Phase 1 xong (commit `26dc44d`)**. Build cố ý đỏ tới hết Phase 4 vì calculator còn import `roundScore` đã bị bỏ khỏi `rules/`.
Danh sách lỗi gốc: [`docs/notes-ra-soat-core.md`](./notes-ra-soat-core.md).

## 0. Nguyên tắc

- Sửa theo folder, mỗi phase độc lập. **Chưa chạy test giữa phase**; chỉ chạy khi xong cả đợt sửa.
- Không viết code tương thích ngược; không sửa file ngoài folder của phase đang làm.
- Core thuần TS: settings/rule chỉ vào qua tham số.

## 1. Quyết định

### Đã chốt

| Mã         | Chốt                                                                                               | Ghi chú                                                 |
| ---------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Phase 1    | Rules thuần số học; bỏ `roundScore`; `weightedMeanOf` nằm trong `rules/`; truyền `mode` tường minh | Đã commit                                               |
| Q3 (A2)    | **B** — ưu tiên cột `<đợt>_<CLO>`, không có thì fallback `<đợt>`                                   | utils đã sửa                                            |
| Q2 (C1/C3) | **PA2** — câu thiếu mã đề là cấu hình sai, không có "câu chung"                                    | không sửa `examMaxScores`; phase 5 nâng warning → error |
| A4         | **Chỉ nhận cột `Họ` + `Tên` riêng**; cột gộp bị từ chối                                            | utils đã chặn khớp nhầm                                 |
| A5         | **Giữ bắt buộc** `TT`, `Ngày sinh`, `Ghi chú`                                                      | không sửa                                               |

### Chưa chốt (blocked phase tương ứng)

| Mã      | Câu hỏi                                                   | Đề xuất                                        | Phase |
| ------- | --------------------------------------------------------- | ---------------------------------------------- | ----- |
| Q1 (B4) | Điểm quá trình = `(0.2·CC + 0.3·GK)/0.5` hay `(CC+GK)/2`? | Trọng số 20/30                                 | 4     |
| Q4 (B3) | `final_only` làm tròn ở cấp nào?                          | Chỉ cấp cuối: điểm HP, CLO toàn phần, TBC, PLO | 4     |
| Q5 (D1) | Luồng 2 giai đoạn (merge) giữ hay bỏ?                     | Chưa đụng đợt này                              | 7     |

## 2. Tổng quan

| Phase | Folder                    | Nội dung                                                                                 | Trạng thái                        |
| ----- | ------------------------- | ---------------------------------------------------------------------------------------- | --------------------------------- |
| 1     | `rules/`                  | rules thuần số học, bỏ `roundScore`, thêm `weightedMeanOf`                               | ✅ `26dc44d`                      |
| 2     | `utils/` + `utils/excel/` | cột `<đợt>_<CLO>` tùy chọn, chặn cột họ tên gộp                                          | 🟡 code utils đã sửa, chưa commit |
| 3     | `io/gradeSheetParser/`    | A1 mã đề, A3 tên buổi, wiring cột `<đợt>_<CLO>`, R1–R3                                   | ⬜                                |
| 4     | `calculator/`             | truyền `mode` (hoàn tất bỏ `roundScore`), B8, B3, B4, B6                                 | ⬜                                |
| 5     | `validator/`              | C2, C5, C6, C7 (+ C3 xong 2026-12-01: bỏ ALL, thiếu mã đề = error)                       | 🟡 C3 xong                        |
| 6     | `exporter/`               | B5, D2                                                                                   | ⬜                                |
| 7     | dọn code chết             | D1, `tyLeNhom27`, style helpers (`normalizeScoreValue`, `cellScoreOf` đã xoá 2026-12-01) | 🟡                                |

---

## Phase 1 — `src/core/rules/` ✅ DONE (`26dc44d`)

Đã làm:

- `rounding.ts`: bỏ `roundScore`; chỉ còn `roundHalfUp`, `roundStep(val, mode, decimals)` (mode bắt buộc).
- `weighted.ts` (mới): `weightedMeanOf(samples, mode, decimals)` → `{ value, totalWeight }`.
- `index.ts`: export `./weighted`.
- `defaults.ts`: header mới, vẫn là nguồn default duy nhất.

Còn tồn (sửa khi Phase 4): calculator vẫn import `roundScore` → **build đỏ có chủ đích**.

---

## Phase 2 — `src/core/utils/` + `utils/excel/` 🟡

### 2.1. Đã sửa (code trên đĩa, chưa commit)

| File                                               | Việc                                                                                                                            |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `utils/courseModel.ts`                             | Thêm `directCloColumns(course)` → danh sách cột `<đợt>_<CLO>` (tùy chọn); `maxScoreByColumn` đăng ký thêm các cột này = 10 (C4) |
| `utils/excel/headerMatcher.ts`                     | Lượt khớp "chứa nhau" bỏ qua cột gộp `Họ và tên`/`Họ tên` khi tìm `Ho`/`Ten` (A4)                                               |
| `utils/values/` **(mới)**                          | `normalizeVi`, `formatDate`, `parseNumber`, `parseBoolean` — không phụ thuộc ExcelJS                                            |
| `utils/excel/cellValue.ts` → `utils/excel/cell.ts` | Đổi tên; xoá `getMergedRowRange` (0 consumer)                                                                                   |
| `utils/excel/workbook.ts`                          | Tách `sheet.ts` (findSheet, findHeaderRow, readTable)                                                                           |
| Barrels                                            | `values/index.ts`, `excel/index.ts`; `utils/index.ts` export cả hai                                                             |

Cấu trúc `utils/` sau phase:

```
utils/
  index.ts              # barrel: numberToWordsVi + courseModel + values + excel
  courseModel.ts        # truy vấn model Course
  numberToWordsVi.ts    # đọc số thành chữ
  values/               # giá trị cơ bản (không phụ thuộc ExcelJS)
    index.ts
    normalizeVi.ts      # chuẩn hoá tiếng Việt
    formatDate.ts       # dd/mm/yyyy
    parseNumber.ts      # chuỗi → số
    parseBoolean.ts     # chuỗi → boolean
  excel/                # đọc/ghi Excel (cần ExcelJS)
    index.ts
    cell.ts             # đọc giá trị ô / hàng
    headerMatcher.ts    # ghép tên cột
    sheet.ts            # tìm sheet, dò header, đọc bảng
    workbook.ts         # mở/ghi workbook
```

### 2.2. Còn lại của phase 2

| File | Việc                                                                                         |
| ---- | -------------------------------------------------------------------------------------------- |
| –    | Không còn. (`utils/index.ts` đã export đủ qua barrel, kể cả `normalizeHeader`, `formatDate`) |

### 2.3. Hàm trong `utils/` sau phase

| Hàm                                                                        | Chức năng                                           | Input                  | Output                   |
| -------------------------------------------------------------------------- | --------------------------------------------------- | ---------------------- | ------------------------ |
| `allQuestions(course)`                                                     | Duỗi đợt→đề→câu                                     | `Course`               | `CourseQuestionRef[]`    |
| `scoreColumns(course)`                                                     | Cột **bắt buộc** (câu hỏi / `<đợt>`)                | `Course`               | `string[]`               |
| `directCloColumns(course)` **(mới)**                                       | Cột **tùy chọn** `<đợt>_<CLO>`                      | `Course`               | `string[]`               |
| `maxScoreByColumn(course)`                                                 | Điểm tối đa mỗi mã cột, gồm cả `<đợt>_<CLO>`        | `Course`               | `Map<string, number>`    |
| `examMaxScores(course)`                                                    | Tổng max mỗi đề, khóa `đợt\|maDe` (không đổi — PA2) | `Course`               | `Record<string, number>` |
| `cloCourseWeights`, `componentsByGroup`, `cloIdsByGroup`, `allCloMappings` | Truy vấn model                                      | `Course`, …            | như cũ                   |
| `normalizeHeader`, `formatDate`, `numberToWordsVi`                         | Tiện ích                                            | –                      | –                        |
| `matchHeaders(headers, expected)`                                          | Ghép cột 3 lượt; không nhận cột họ tên gộp          | `string[]`, `string[]` | `HeaderMatchResult`      |
| `readTable`, `findSheet`, `findHeaderRow`, `readWorkbook`, `writeWorkbook` | Excel nền                                           | –                      | –                        |

---

## Phase 3 — `src/core/io/gradeSheetParser/`

### 3.1. Thay đổi

| File                                | Việc                                                                                              | Lỗi    |
| ----------------------------------- | ------------------------------------------------------------------------------------------------- | ------ |
| `headerParser.ts`                   | Đưa `Ma_De` vào cột dò (optional)                                                                 | A1     |
| `studentParser.ts`                  | Đọc cột `Ma_De` → `maDe`; đọc thêm `directCloColumns(course)` vào `diemCacCot`                    | A1, A2 |
| `toStudentRecords.ts`               | `maDe` áp cho mọi đợt `QUESTION_SCORE`; ghép điểm danh theo tên buổi chuẩn hoá, trượt thì warning | A1, A3 |
| `maxScoreParser.ts`                 | Chỉ nhận hàng max khi có căn cứ (text "tối đa" hoặc cột `Ma_SV` trống)                            | R1     |
| `index.ts`                          | Bỏ fallback `wb.worksheets[0]`; báo lỗi kèm danh sách sheet                                       | R2     |
| `types.ts`                          | Thêm `maDe?: string` vào `SheetStudentRow`                                                        | A1     |
| `io/gradeSheetTemplateGenerator.ts` | Sinh cột `<đợt>_<CLO>` cho đợt DIRECT; cột "Mã đề" lấy đợt CK, guard `?? {}`                      | A2, R3 |

### 3.2. Hàm trong parser sau phase

| Hàm                                                | Chức năng                           | Input                                                                            | Output                                                   |
| -------------------------------------------------- | ----------------------------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `parseGradeSheet(filePath, course)`                | Pipeline đọc file → model thô       | `string`, `Course`                                                               | `Promise<GradeSheetData>` (throw `GradeSheetParseError`) |
| `parseGradeSheetHeader(ws, course, opts)`          | Dò header, `Ma_De` optional         | `Worksheet`, `Course`, `{requireMaDe?}`                                          | `{header, scoreColumns}`                                 |
| `assertScoreColumns(header, cols)`                 | Bắt buộc đủ cột điểm                | `GradeSheetHeaderInfo`, `string[]`                                               | `void` (throw)                                           |
| `parseAttendanceColumns(headers)`                  | Nhận cột buổi                       | `string[]`                                                                       | `{sessions, columns}`                                    |
| `parseDeclaredMaxScores(ws, row, course, mapping)` | Hàng "Điểm tối đa"                  | –                                                                                | `{diemToiDa, dongSinhVienDau}`                           |
| `parseGradeSheetMeta(ws, row)`                     | Thông tin lớp                       | –                                                                                | `GradeSheetMeta`                                         |
| `parseStudentRows(opts)`                           | Đọc từng SV                         | `{ws, mapping, scoreColumns, directColumns, firstStudentRow, attendanceColumns}` | `ParsedStudentRows`                                      |
| `buildStudentRecords(course, file)`                | Model thô → `Student[] + records[]` | `Course`, `GradeSheetData`                                                       | `ParsedCourseData`                                       |
| `parseStudentName(row, mapping)`                   | Ghép họ/tên (chỉ cột riêng)         | `Row`, mapping                                                                   | `{ho, ten, hoTen}`                                       |

---

## Phase 4 — `src/core/calculator/` (blocked Q1, Q4)

### 4.1. Thay đổi

| File                                                             | Việc                                                                                                                                                         | Lỗi    |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| Toàn bộ `calculator/`                                            | Thay `roundScore(x, course)` bằng `roundStep(x, mode)`; xóa `calculator/weightedMean.ts`; import `weightedMeanOf` từ `rules/`; **thêm `mode`** vào chuỗi gọi | –      |
| `cell/cellScoreCalculator.ts`                                    | `CellCalculationOptions` thêm `mode` bắt buộc; `cellScoreFromQuestions` trả `rawScore` → `diemTho`                                                           | B8     |
| `courseScore/courseScoreCalculator.ts`                           | `roundFinal` cho điểm HP; trọng số CC/GK/CK vào `BusinessRules` (chờ Q1)                                                                                     | B3, B4 |
| `clo/cloScoreCalculator.ts`, `group/groupScoreCalculator.ts`     | `tbQuaTrinh` theo trọng số nhóm (Q1); điểm CLO toàn phần `roundFinal` (Q4)                                                                                   | B4, B3 |
| `classSummary/classSummaryCalculator.ts`, `plo/ploCalculator.ts` | Điểm cuối dùng `roundFinal` (Q4)                                                                                                                             | B3     |

### 4.2. Resolve `mode` ở biên

```
calculateEvaluation(course, students, records, options)
  const mode = options.mode ?? course.quyTac.cheDoLamTron     // biên duy nhất
  → evaluateStudent(..., { ...options, mode })
  → calculateCellScores / CloResults / GroupScores / CourseScores / PloResults / ClassSummary(..., mode)
```

### 4.3. Chữ ký sau phase (chỉ file đổi)

| Hàm                                                                        | Input                                                                                  | Output                         |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------ |
| `calculateCellScores(course, record, options)`                             | `Course`, `StudentCourseScoreRecord`, `CellCalculationOptions{mode, attendanceRules?}` | `CellCalculationContext`       |
| `calculateCloResults(course, dotResults, mode)`                            | `Course`, `AssessmentResult[]`, `RoundingMode`                                         | `CLOResult[]`                  |
| `calculatePhaseCloScores(course, dotResults, phase, mode)`                 | …, `ScorePhase`, `RoundingMode`                                                        | `Record<string, number>`       |
| `calculateGroupScores(course, dotResults, mode)`                           | …, `RoundingMode`                                                                      | `GroupScoreResult`             |
| `calculateCourseScores(course, dotResults, groupScores, cloResults, mode)` | …, `RoundingMode`                                                                      | `CourseScoreCalculationResult` |
| `calculateTbcClo(course, cloResults, mode)`                                | …, `RoundingMode`                                                                      | `TbcCloResult`                 |
| `calculatePiResults/PartialPloResults/PloResults(course, …, mode)`         | …, `RoundingMode`                                                                      | như cũ                         |
| `calculatePloStatistics(course, students, nguongDatPlo, mode)`             | …, `RoundingMode`                                                                      | `PLOStatistics[]`              |
| `calculateClassSummary(course, students, mode)`                            | …, `RoundingMode`                                                                      | `ClassEvaluationSummary`       |
| `evaluateStudent(student, record, course, options)`                        | …, `CellCalculationOptions`                                                            | `StudentCourseResult`          |
| `calculateEvaluation(course, students, records, options)`                  | …, `Partial<CellCalculationOptions>`                                                   | `EvaluationReport`             |
| `attendanceScoreFromMarks(marks, rules)`                                   | `StudentAttendanceMark[]`, `AttendanceRule[]`                                          | `AttendanceScoreResult`        |
| `computeAttendanceScores(records, rules)`                                  | `AttendanceInput[]`, rules                                                             | `AttendanceComputeResult`      |

---

## Phase 5 — `src/core/validator/`

| File                               | Việc                                                                           | Lỗi |
| ---------------------------------- | ------------------------------------------------------------------------------ | --- |
| `course/integrityValidator.ts`     | Xoá block dead code "mã CLO nhất quán"                                         | C2  |
| `course/examValidator.ts`          | Bỏ quy ước `maDe` rỗng = ALL; nâng warning "thiếu mã đề" thành **error** (PA2) | C3  |
| `course/assessmentValidator.ts`    | Bỏ gate `dots.every(isInteger)` cho check tổng 100%                            | C5  |
| `course/ploValidator.ts`           | Trim mã PLO trước khi so trùng                                                 | C6  |
| `gradeSheet/scoreCellValidator.ts` | Vượt max → `continue`                                                          | C7  |

Hàm đổi: `validateIntegrity(course)`, `validateExam(course)`, `validateAssessment(course)`, `validatePlo(course)`, `validateStudentScores(student, row, maxByColumn)` — input/output giữ nguyên `ValidationIssue[]`.

## Phase 6 — `src/core/exporter/`

| File                   | Việc                                                                                    | Lỗi    |
| ---------------------- | --------------------------------------------------------------------------------------- | ------ |
| `finalGradesReport.ts` | `tbcOfPhase` dùng Decimal + `roundStep`/`roundFinal` thay vì float + `roundHalfUp` cứng | B5, B6 |
| `chartRenderer.ts`     | `ensureFont` chỉ set cờ khi đăng ký được; cảnh báo nếu không có font                    | D2     |

## Phase 7 — Dọn code chết (sau Q5)

| File                                                                  | Việc                                            |
| --------------------------------------------------------------------- | ----------------------------------------------- |
| `io/mergeGradeSheet.ts`, `io/configSignature.ts`, `io/phaseConfig.ts` | Q5: nối vào pipeline hoặc xoá + bỏ export       |
| `rules/defaults.ts`, `types/rule.ts`                                  | Bỏ `tyLeNhom27` (không ai đọc)                  |
| `exporter/style.ts`                                                   | Xoá `labelValueRow`, `mergeRow`, `formatDateVi` |

## Test cần thêm (khi chạy lại bộ test)

| Phase | Test                                                                                                                                  |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------- |
| 3     | cột "Mã đề" → `deId` đúng; buổi lệch tên → warning; `TD_CLO2/TD_CLO3` đọc đúng và fallback `TD`; file thiếu sheet → lỗi nêu tên sheet |
| 4     | golden: thêm ca `final_only`; `diemTho` khác `diem` ở nhánh câu hỏi                                                                   |
| 5     | C5 (trọng số lẻ), C6 (mã PLO có khoảng trắng), C7 (1 ô không sinh 2 lỗi), nâng error thiếu mã đề                                      |
| 6     | TBC giai đoạn khớp engine khi `final_only`                                                                                            |
