# Ghi chú rà soát core engine (2026-11-27)

Tài liệu liên quan: [`docs/notes-luong-ipc.md`](./notes-luong-ipc.md) — bản đồ tầng IPC (renderer → preload → main).
Kế hoạch sửa: [`docs/ke_hoach_sua_core.md`](./ke_hoach_sua_core.md) — phase theo folder (Phase 1 xong, Phase 2–7 còn).

Tài liệu này là **sổ tay rà soát**, không phải kế hoạch sửa.
Mỗi mục ghi: vị trí lỗi → hành vi hiện tại → hậu quả → gợi ý hướng sửa.
Trạng thái: `Chưa sửa` / `Đã sửa` / `Bỏ qua (lý do)`.

Phạm vi đợt này: `src/core` (calculator, rules, validator, io, exporter).

---

## A. Nghiêm trọng — tính sai điểm hoặc chặn nhầm

### A1. Cột "Mã đề" trong file Excel bị bỏ qua hoàn toàn

- **Vị trí**: `src/core/io/gradeSheetParser/studentParser.ts:99` (không gán `maDeTheoDauDiem`),
  `src/core/io/gradeSheetParser/toStudentRecords.ts:53-57` (đọc `row.diem.maDeTheoDauDiem?.[dot.id]`).
- **Hiện tại**: `parseGradeSheetHeader` có cột `Ma_De` trong `optionalColumns`
  (`headerParser.ts:35`) nên header dò được, nhưng **không đoạn nào gán giá trị vào `maDeTheoDauDiem`**.
  Grep toàn repo: chỉ có chỗ đọc (`toStudentRecords.ts:53`) và chỗ sinh template
  (`gradeSheetTemplateGenerator.ts:54,138`).
- **Hậu quả (trước 2026-12-01)**: `chooseVariant()` luôn rơi về `maDeList[0]` → **mọi sinh viên bị tính theo đề đầu tiên**,
  kể cả SV làm đề riêng. Tính năng đa đề chỉ chạy được với fixture, không chạy được từ file Excel thật.
- **Đã thêm rào chắn 2026-12-01**: bỏ semantics `ALL`; `chooseVariant` không rơi về đề đầu khi đợt có nhiều đề,
  và `validateExamVariants` chặn (error `EXAM_VARIANT_CODE_MISSING`) mọi đợt `QUESTION_SCORE` có >1 mã đề.
  A1 (đọc cột "Mã đề" gán vào `maDeTheoDauDiem`) **vẫn chưa làm** — làm xong thì hạ rào sang kiểm tra từng dòng.
- **Gợi ý**: đọc cột "Mã đề" ở `studentParser` → gán vào `diem.maDeTheoDauDiem[dotId]`
  (cần biết `dotId` tương ứng với cột nào — hiện 1 cột mã đề cho cả đợt CK?).

### A2. Cột điểm trực tiếp theo từng CLO (`<đợt>_<CLO>`) không bao giờ được đọc

- **Vị trí**: `src/core/utils/courseModel.ts:54-56` (`scoreColumns` chỉ sinh `dot.id`),
  `src/core/io/gradeSheetParser/toStudentRecords.ts:75` (tra `diemCacCot["<đợt>_<CLO>"]`),
  `src/core/utils/courseModel.ts:131` (`allCloMappings` sinh cùng định dạng).
- **Hiện tại**: `parseStudentRows` chỉ nạp `diemCacCot` cho `scoreColumns`
  (`studentParser.ts:43`) → khoá `"<đợt>_<CLO>"` **luôn undefined**.
- **Hậu quả**: mọi CLO của đợt nhận chung điểm của cột `<đợt>` (fallback `?? row.diem.diemCacCot[dot.id]`).
  Cột theo CLO trong file bị coi là "cột thừa" và bị bỏ qua, không cảnh báo.
- **Gợi ý**: chốt lại định dạng cột trực tiếp — hoặc bỏ hẳn nhánh `"<đợt>_<CLO>"` (code chết),
  hoặc thêm các cột này vào `scoreColumns` và `maxScoreByColumn`.

### A3. Lệch tên buổi điểm danh → CC = 0 cho cả lớp, không cảnh báo

- **Vị trí**: `src/core/io/gradeSheetParser/toStudentRecords.ts:81-89`
  (`symbols[session.tenBuoi] ?? ''`), `attendanceParser.ts:24` (`tenBuoi` = text header nguyên văn).
- **Hiện tại**: buổi điểm danh lấy từ config (`dot.buoiDiemDanh`) nếu có, còn ký hiệu trong file
  được tra theo **tên buổi khớp chuỗi chính xác**.
- **Hậu quả**: config `"Buổi 1"` vs file `"Buổi 1 (28/10)"` → mọi ký hiệu `''` →
  `attendanceScore` coi là "buổi chưa diễn ra" → **CC = 0 cho toàn lớp, không có cảnh báo nào**.
- **Gợi ý**: chuẩn hoá tên buổi (bỏ phần ngày trong ngoặc) khi đối chiếu, hoặc báo warning khi
  không khớp được buổi nào.

### A4. Cột hợp nhất "Họ và tên" → báo lỗi "Thiếu cột Ten"

- **Vị trí**: `src/core/utils/excel/headerMatcher.ts:95-106` (vòng khớp "chứa nhau"),
  `src/core/io/gradeSheetParser/helpers.ts:67-85` (`parseStudentName` có nhánh `Ho_Ten` — code chết).
- **Hiện tại**: vòng 2 khớp theo thứ tự `expectedColumns` → `Ho` ăn mất cột "Họ và tên"
  (`"hovaten".includes("ho")` = true) → `Ten` không còn cột nào khớp → ném lỗi dừng.
- **Hậu quả**: file có cột "Họ và tên" (rất phổ biến) **không import được**.
- **Gợi ý**: xử lý riêng cột hợp nhất trước khi match (đặt vào `BASE_COLUMNS` một mục `Ho_Ten`,
  và cho `Ho`/`Ten` cùng trỏ về cột đó).

### A5. "Ghi chú" và "Ngày sinh" bị bắt buộc

- **Vị trí**: `src/core/io/gradeSheetParser/helpers.ts:10` (`BASE_COLUMNS`),
  `src/core/io/gradeSheetParser/headerParser.ts:32-36` (`optionalColumns` chỉ có `Ma_De`).
- **Hậu quả**: file của GV thiếu cột "Ghi chú" → dừng parse với lỗi "Thiếu cột Ghi_Chu",
  dù dữ liệu hoàn toàn hợp lệ.
- **Gợi ý**: đưa `Ghi_Chu` (và có thể `Ngay_Sinh`) vào `optionalColumns`.

---

## B. Điểm số & quy tắc làm tròn

### B0. Trùng lặp code đã gộp (2026-11-28) — ĐÃ SỬA

Ba nhóm code bị copy nhiều nơi, đã dồn về một mối:

| Nhóm                   | Trước                                                                                              | Sau                                                                                   | File đích                                                    |
| ---------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Làm tròn theo học phần | `round()` định nghĩa 2 lần + `roundStep(..., mode, 1)` viết tay 6 chỗ                              | `roundScore(value, course, decimals?)`                                                | `src/core/rules/rounding.ts`                                 |
| Trung bình có trọng số | 1 hàm + 2 vòng lặp inline                                                                          | `weightedMeanOf(samples, course)` → `{ value, totalWeight }`                          | `src/core/calculator/weightedMean.ts` (mới)                  |
| Điểm danh              | 2 bản logic lệch nhau (`attendanceScoreFromMarks` + `attendanceScore` trong `cellScoreCalculator`) | `attendanceScoreFromMarks(marks, rules)` → `{ rawScore, soBuoi, soVang*, symbolsLa }` | `src/core/calculator/attendance/attendanceScoreFromMarks.ts` |

> **Chỉnh thiết kế (2026-11-28, chưa áp code)**: sẽ **bỏ `roundScore`** (nó tự đọc `course.quyTac`
> bên trong) và **chuyển `weightedMeanOf` sang `rules/weighted.ts`**, calculator nhận `mode` tường minh.
> Mục tiêu: tầng rules thuần số học, không phụ thuộc `Course`; sau này cắm settings chỉ đổi chỗ resolve
> `mode`. Xem `docs/ke_hoach_sua_core.md` Phase 1.

Đã verify: `npm run typecheck` (node + web), `npx vitest run` (128 test xanh), `npx eslint src/core`.

### B1. Điểm danh tính bằng float, không qua Decimal — ĐÃ SỬA (2026-11-28)

- **Vị trí**: `attendanceScoreFromMarks` (`src/core/calculator/attendance/attendanceScoreFromMarks.ts`) — dùng `Decimal`.
- **Trước đây**: `cellScoreCalculator.ts:140` (`(heSoSum / soBuoi) * 10`) và `attendanceCalculator.ts:71` tính float.
- **Hậu quả cũ**: giá trị đúng `7.65` thành `7.649999…` → làm tròn ra **7.6 thay vì 7.7** (ROUND_HALF_UP).
- **Còn lại**: `computeAttendanceScores` (dùng cho báo cáo) vẫn làm tròn `roundHalfUp` cố định 1 chữ số,
  không theo `cheDoLamTron` của học phần — chấp nhận được vì đây là số hiển thị, không phải điểm tính.

### B2. Hai bản quy đổi điểm danh lệch nhau — ĐÃ SỬA (2026-11-28)

- **Trước đây**: `attendanceCalculator.ts:59` xét mã `VCP` cho thống kê vắng-có-phép, `cellScoreCalculator` chỉ có `V-CP`.
- **Sau**: cả hai dùng chung `attendanceScoreFromMarks`; `VCP` (không có trong bảng quy đổi) → mã lạ, hệ số 0 ở **cả hai**
  (giống hành vi tính điểm cũ), nhưng thống kê vắng-có-phép thống nhất.

### B3. Chế độ `final_only` không làm tròn điểm cuối

- **Vị trí**: `src/core/rules/rounding.ts:35-44` (`roundStep` trả nguyên `val` khi `final_only`),
  `src/core/calculator/courseScore/courseScoreCalculator.ts:44,53`.
- **Hậu quả**: bật `final_only` → điểm học phần có nhiều chữ số thập phân (vì cả bước cuối cũng bỏ làm tròn).
- **Gợi ý**: tách hàm "làm tròn kết quả cuối" khỏi `roundStep`, hoặc thêm cờ cho bước cuối.

### B4. "Điểm quá trình" không theo trọng số 20/30 — CẦN CHỐT

- **Vị trí**: `src/core/calculator/clo/cloScoreCalculator.ts:132-138`
  (`(CC + GK) / 2`) so với `src/core/calculator/courseScore/courseScoreCalculator.ts:39-42`
  (`0.2·CC + 0.3·GK + 0.5·CK`).
- **Vấn đề**: hai con số cùng ý nghĩa "điểm quá trình" nhưng khác công thức → lệch nhau.
- **Cần chủ dự án chốt**: theo 20/30 (đồng nhất với điểm học phần) hay trung bình đơn giản?

### B5. TBC CLO theo giai đoạn dùng float + làm tròn cứng

- **Vị trí**: `src/core/exporter/finalGradesReport.ts:97-106` (`sum += score; roundHalfUp(sum/count, 1)`).
- **Hậu quả**: bỏ qua `course.quyTac.cheDoLamTron` → lệch với engine khi `final_only`;
  cộng bằng float thay vì `Decimal`.

### B6. TBC CLO giai đoạn dùng trung bình đơn giản, TBC CLO học phần dùng trọng số ô

- **Vị trí**: `finalGradesReport.ts:95` (`calculatePhaseCloScores` → trung bình các CLO trong giai đoạn)
  vs `cloScoreCalculator.ts:144-159` (`calculateTbcClo` → trung bình các CLO của học phần).
- **Cần xác nhận**: có cần nhất quán theo trọng số ô (đợt × tỷ lệ phân bổ) không?

### B7. `mean_of_ratios` xử lý câu 0 điểm / câu trống

- **Vị trí**: `src/core/calculator/cell/cellScoreCalculator.ts:83-92`.
- **Hiện tại**: câu trống có `diemToiDa > 0` → đẩy ratio 0 (đúng Quyết định #9);
  câu có `diemToiDa = 0` → **không vào mẫu số**.
- **Cần xác nhận**: câu `diemToiDa = 0` có nên tính vào mẫu số (giữ trọng số) không?

### B8. `diemTho` không được set cho nhánh câu hỏi

- **Vị trí**: `cellScoreCalculator.ts:272` (chỉ `DIRECT_CLO_SCORE`) và `:289` (điểm danh) có `diemTho`,
  nhánh `QUESTION_SCORE` không set → thiếu nhất quán dữ liệu xuất ra.

### B9. `AttendanceRule.heSo` không validate — công thức CC chỉ đúng khi `0 ≤ heSo ≤ 1`

- **Vị trí**: `src/core/types/rule.ts:2-6` (`heSo: number`, không ràng buộc);
  `src/core/calculator/attendance/attendanceScoreFromMarks.ts:49-73` (`rawScore = ΣheSo / soBuoi × 10`).
- **Hiện tại**: công thức ngầm coi mỗi buổi đóng góp tối đa 1.0 ("tỷ lệ đạt"), không có chỗ nào
  kiểm tra miền giá trị. Ví dụ `X → heSo = 2`: 1 buổi có mặt → CC = 20; 4 buổi toàn X → CC = 20;
  trộn `X:2` với `OL:1` làm 1 buổi X nặng gấp đôi OL dù nghiệp vụ không nói vậy.
  `heSo < 0` → điểm âm; `heSo = NaN` → hỏng cả chuỗi điểm qua Decimal; hai rule trùng `kyHieu`
  → `Map` lấy cái sau, im lặng.
- **Chưa chạm được hôm nay**: `Course` không có trường bảng điểm danh; engine luôn dùng
  `DEFAULT_ATTENDANCE_RULES` (`cellScoreCalculator.ts:102`), pipeline không truyền `attendanceRules`,
  nên chưa có đường cho người dùng đặt heSo tùy ý.
- **Khi làm Settings điểm danh**:
  1. Nếu giữ nghĩa "tỷ lệ đạt": validate `0 ≤ heSo ≤ 1` + `kyHieu` không trùng + không rỗng,
     cảnh báo nếu không có ký hiệu nào hệ số 1.
  2. Nếu muốn buổi có trọng số riêng: thêm field `trongSo` **tách khỏi** `heSo`,
     đổi công thức thành `Σ(trongSoᵢ·heSoᵢ)/ΣtrongSoᵢ × 10`. Không dùng chung `heSo` cho 2 nghĩa.

---

## C. Validator

### C1. `examMaxScores` cộng riêng từng đề → có thể chặn nhầm

- **Vị trí**: `src/core/utils/courseModel.ts:82-93`.
- **Hiện tại**: mỗi `ExamVariant` được cộng `diemToiDa` riêng.
- **Đã chốt 2026-12-01**: bỏ khái niệm câu dùng chung `maDe = ALL`; mọi câu phải thuộc một đề,
  nên không còn trường hợp "tổng mỗi đề < 10 vì chia sẻ câu". Mã đề rỗng/`ALL` là lỗi cấu hình.
- **Cần xác nhận**: trong thực tế GV khai báo câu chung giữa các đề hay mỗi đề có câu riêng?

### C2. Kiểm tra "mã CLO không nhất quán" là code chết

- **Vị trí**: `src/core/validator/course/integrityValidator.ts:144-153`.
- **Hiện tại**: `cloCodes` dựng từ chính `course.cloList` → `!cloCodes.has(clo.maClo.trim())` luôn false.

### C3. Validator hiểu `maDe` rỗng = "mọi đề", nhưng engine thì không

- **Vị trí**: `src/core/validator/course/examValidator.ts:51,164-171` vs
  `src/core/calculator/cell/cellScoreCalculator.ts:205-209`.
- **Hiện tại**: engine chỉ gộp câu của mọi đề khi **sinh viên** khai `deId = 'ALL'`;
  SV có mã đề riêng chỉ nhận câu của đề đó.
- **Hậu quả**: câu chung có thể rơi khỏi điểm của SV mà validator không báo.
- **Cần chốt**: ngữ nghĩa "câu áp dụng cho mọi đề" = thuộc mọi đề hay chỉ dành cho SV làm ALL?

### C4. Cột `<đợt>_<CLO>` không được kiểm tra max/âm

- **Vị trí**: `src/core/utils/courseModel.ts:62-76` (`maxScoreByColumn` chỉ có `dot.id`),
  `src/core/validator/gradeSheet/scoreCellValidator.ts:22-24`.
- **Hậu quả**: cột này không bị chặn điểm âm / vượt thang 10.

### C5. Tổng trọng số 100% bị bỏ qua nếu có đợt trọng số không nguyên

- **Vị trí**: `src/core/validator/course/assessmentValidator.ts:161-168`
  (`dots.every(dot => Number.isInteger(...))` gate toàn bộ khối kiểm tra).

### C6. So trùng mã PLO không trim

- **Vị trí**: `src/core/validator/course/ploValidator.ts:50-58` — so sánh `maPlo` chưa trim,
  trong khi pattern test trên bản đã trim → `"PLO1"` vs `"PLO1 "` không bị phát hiện trùng.

### C7. Vượt max vẫn chạy tiếp check bội 0,25

- **Vị trí**: `src/core/validator/gradeSheet/scoreCellValidator.ts:49-67` — đã push `error` nhưng không `continue`.

---

## D. Ngoài core — cần xác nhận

### D1. Luồng 2 giai đoạn chưa nối vào app

- `src/core/io/mergeGradeSheet.ts` (`mergeGradeSheets`), `processConfig`/`finalConfig` **không được gọi ở đâu**
  trong `src/main`. App luôn parse bằng course đầy đủ.
- Hệ quả: 2 template `Template_DiemTho_QuaTrinh/CuoiKy.xlsx` không parse được (thiếu cột CC/GK hoặc CK),
  trong khi `src/renderer/src/components/screens/guide.tsx:13` hướng dẫn GV dùng đúng 2 template đó.

### D2. Font biểu đồ

- `src/core/exporter/chartRenderer.ts:27-47` — `resources/fonts/` không tồn tại trong repo,
  đường dẫn Windows không dùng được trên macOS/Linux → biểu đồ có thể mất dấu tiếng Việt.

### D3. Renderer tự khai báo lại rules — ĐÃ SỬA (2026-11-28)

- **Vị trí cũ**: `src/renderer/src/components/screens/courses/course-config-editor.tsx:77-95`.
- **Vấn đề 1**: bản sao `DEFAULT_BUSINESS_RULES` thứ hai (thứ nhất ở `src/core/rules/defaults.ts`).
- **Vấn đề 2 (nghiêm trọng hơn)**: `DEFAULT_ATTENDANCE_RULES` ở renderer là bộ **khác hẳn** lõi:
  `V:0, P:1, K:1` so với lõi `X:1, OL:1, M:0,5, V-CP:0,5, V:0`. Mà `Course` không có trường
  `diemDanh`, pipeline cũng không truyền `attendanceRules` → **engine luôn dùng bộ lõi**, còn danh sách
  V/P/K chỉ được lưu trong JSON cấu hình (không có tác dụng tính điểm).
- **Hệ quả**: GV nhìn thấy bộ quy tắc điểm danh khác với thứ engine thực sự dùng.
- **Sau sửa**: renderer import `DEFAULT_BUSINESS_RULES` / `DEFAULT_ATTENDANCE_RULES` từ `@core/rules`;
  `rules/defaults.ts` là nguồn default duy nhất. `roundStep` bỏ default `'chain'` (mode bắt buộc),
  `roundScore` fallback lấy từ `DEFAULT_BUSINESS_RULES`.

---

## E. Lộ trình đọc lại core (gợi ý)

1. `src/core/types/` — hiểu model: `Course`, `AssessmentComponent`, `ExamVariant`, `StudentCourseResult`.
2. `src/core/rules/` — `roundHalfUp`, `roundStep`, `DEFAULT_BUSINESS_RULES`, `DEFAULT_ATTENDANCE_RULES`.
3. `src/core/calculator/cell/` — trái tim engine: điểm theo ô (đợt × CLO), điểm từng câu, trọng số ô.
4. `src/core/calculator/clo/` + `calculator/group/` — CLO toàn HP, TBC CLO; điểm nhóm CC/GK/CK.
5. `src/core/calculator/courseScore/courseScoreCalculator.ts` — điểm học phần (QD450 vs RAW_POINTS).
6. `src/core/calculator/plo/ploCalculator.ts` — cây PLO → PLO thành phần → PI → CLO.
7. `src/core/calculator/classSummary/classSummaryCalculator.ts` — thống kê lớp.
8. `src/core/io/gradeSheetParser/` — luồng đọc file: header → student → `toStudentRecords`.
9. `src/core/validator/` — 4 nhóm: course, gradeSheet, integrity, helpers.
10. `src/core/exporter/finalGradesReport.ts` — xuất Excel (số liệu phải khớp engine).

## F. Trạng thái sửa

| Mã  | Trạng thái                                                                              | Người |
| --- | --------------------------------------------------------------------------------------- | ----- |
| A1  | Chưa sửa; đã chặn tạm bằng `validateExamVariants` khi đợt >1 mã đề (2026-12-01)         |       |
| A2  | Sửa phần utils 2026-11-28 (cột `<đợt>_<CLO>` tùy chọn + fallback; parser nối ở phase 3) |       |
| A3  | Chưa sửa                                                                                |       |
| A4  | Bỏ qua — chốt chỉ nhận cột Họ/Tên riêng; đã chặn khớp nhầm với cột gộp                  |       |
| A5  | Bỏ qua — chốt giữ TT/Ngày sinh/Ghi chú bắt buộc                                         |       |
| B0  | Đã sửa 2026-11-28 (gộp round / weightedMean / attendanceScoreFromMarks)                 |       |
| B1  | Đã sửa 2026-11-28 (`attendanceScoreFromMarks` dùng Decimal)                             |       |
| B2  | Đã sửa 2026-11-28 (gộp `attendanceScoreFromMarks`)                                      |       |
| B3  | Chưa sửa                                                                                |       |
| B4  | Cần chốt công thức                                                                      |       |
| B5  | Chưa sửa                                                                                |       |
| B6  | Cần xác nhận                                                                            |       |
| B7  | Cần xác nhận                                                                            |       |
| B8  | Chưa sửa                                                                                |       |
| B9  | Ghi nhận cho Settings điểm danh, chưa xử lý (chưa chạm được từ UI)                      |       |
| C1  | Bỏ qua — PA2: câu thiếu mã đề là lỗi cấu hình, không sửa                                |       |
| C2  | Chưa sửa                                                                                |       |
| C3  | Đã xử lý 2026-12-01 — bỏ ALL cả course lẫn `deId`; mã đề rỗng/ALL = error               |       |
| C4  | Đã sửa 2026-11-28 (`maxScoreByColumn` có cột `<đợt>_<CLO>`)                             |       |
| C5  | Chưa sửa                                                                                |       |
| C6  | Chưa sửa                                                                                |       |
| C7  | Chưa sửa                                                                                |       |
| D1  | Cần xác nhận                                                                            |       |
| D2  | Chưa sửa                                                                                |       |
| D3  | Đã sửa 2026-11-28 (renderer import rules từ @core/rules)                                |       |
