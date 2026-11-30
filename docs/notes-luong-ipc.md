# Bản đồ tầng IPC — renderer → preload → main

Tài liệu này giải thích **tầng IPC** của app Clove: renderer gọi xuống main bằng cách nào,
mỗi channel nằm ở đâu, DTO ở đâu, lỗi được báo ra sao.

Tài liệu liên quan:

- [`docs/notes-ra-soat-core.md`](./notes-ra-soat-core.md) — bản đồ + danh sách bug của tầng `src/core` (engine tính điểm).
- `AGENTS.md` — quy tắc dự án, lệnh verify, ràng buộc phát hành.

---

## 0. Bản đồ file — đọc gì trước

### 3 file "xương sống"

| File                             | Vai trò                                                 | Đọc để hiểu gì                                         |
| -------------------------------- | ------------------------------------------------------- | ------------------------------------------------------ |
| `src/main/index.ts` (82 dòng)    | Khởi động app: tạo cửa sổ, đăng ký handler, bật updater | Thứ tự khởi động; vì sao phải giữ fallback hiện cửa sổ |
| `src/main/ipc.ts` (28 dòng)      | **Bảng mạch** — gọi 11 hàm `register*Handlers()`        | Danh sách channel nằm ở đâu                            |
| `src/preload/index.ts` (46 dòng) | Cầu nối `window.api`, 18 hàm map 1-1 với channel        | Ranh giới bảo mật duy nhất                             |

### 2 file "hợp đồng"

| File                               | Vai trò                                                      | Đọc để hiểu gì                                         |
| ---------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------ |
| `src/shared/ipc.ts` (198 dòng)     | Toàn bộ DTO dùng chung 3 tầng + interface `CloApi`           | Hình dạng dữ liệu đi qua IPC                           |
| `src/main/ipc/common.ts` (20 dòng) | Helper dùng chung: `toIssueDto`, `hasErrors`, `errorMessage` | Cách chuyển `ValidationIssue` (core) → `IssueDto` (UI) |

### 12 file trong `src/main/ipc/` — mỗi file = 1 nhóm tính năng

| File            | Channel                                               | Nhóm tính năng                                                                 |
| --------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------ |
| `dialogs.ts`    | `dialog:pick-file`, `dialog:pick-directory`           | Hộp thoại chọn file/thư mục                                                    |
| `config.ts`     | `config:get`, `config:save`, `config:export-template` | Cấu hình học phần + xuất template Excel                                        |
| `gradeSheet.ts` | `grade-sheet:parse`                                   | Đọc & kiểm tra bảng điểm thô (chỉ đọc, chưa tính)                              |
| `pipeline.ts`   | `pipeline:run`                                        | **Trái tim**: tính điểm + xuất báo cáo Excel + lưu snapshot                    |
| `loaders.ts`    | _(không đăng ký channel)_                             | Lớp trung gian: `loadConfig` / `loadGradeSheet`, dùng chung cho 2 handler trên |
| `runs.ts`       | `runs:get`, `runs:delete`                             | Snapshot kết quả từng lần chạy (JSON trong `userData`)                         |
| `workspace.ts`  | `workspace:load`, `workspace:save`                    | Danh sách môn học + lịch sử chạy                                               |
| `shell.ts`      | `shell:open-path`                                     | Mở file/thư mục bằng app mặc định của Windows                                  |
| `samples.ts`    | `samples:create`                                      | Copy file mẫu `Template_DiemTho.xlsx` ra thư mục người dùng chọn               |
| `exportPdf.ts`  | `export:pdf`                                          | In vùng báo cáo đang hiển thị ra PDF                                           |
| `updater.ts`    | `app:version`, `updater:check`, `updater:install`     | Phiên bản & tự cập nhật                                                        |
| `window.ts`     | `window:set-titlebar-theme`                           | Đổi màu thanh tiêu đề theo theme                                               |

> `src/main/updater.ts` (khác `src/main/ipc/updater.ts`) là logic `electron-updater` thật,
> đẩy trạng thái về renderer qua `webContents.send('updater:status', …)`.

---

## 1. Ba tầng & nguyên tắc bất biến

```
┌─────────────────────────────────────────────────────────────┐
│ RENDERER (React, sandbox web)                               │
│   window.api.runPipeline(...)                               │
│   – KHÔNG có require('fs'), KHÔNG có ipcRenderer            │
└───────────────────────┬─────────────────────────────────────┘
                        │ window.api (được preload expose)
┌───────────────────────▼─────────────────────────────────────┐
│ PRELOAD — chạy trong context riêng của renderer              │
│   contextBridge.exposeInMainWorld('api', api)                │
│   src/preload/index.ts:37-41                                │
└───────────────────────┬─────────────────────────────────────┘
                        │ ipcRenderer.invoke('channel', …)
┌───────────────────────▼─────────────────────────────────────┐
│ MAIN (Node + Electron)                                       │
│   ipcMain.handle('channel', …)  →  gọi @core / fs / dialog  │
└─────────────────────────────────────────────────────────────┘
```

Ba nguyên tắc giữ app không vỡ:

1. **Renderer không bao giờ chạm Node/Electron** — `src/main/index.ts:23-28` đặt
   `contextIsolation: true`, `nodeIntegration: false`. Renderer chỉ có `window.api`.
2. **`src/shared/ipc.ts` không import Node/Electron** — file này được cả 3 tầng import nên
   phải là "DTO thuần". Nó chỉ import _type_ từ `src/core/types`.
3. **Main là nơi duy nhất được chạm hệ thống file** — `fs`, `dialog`, `shell`, `app.getPath('userData')`
   đều nằm trong `src/main/`.

> `src/core` cũng là "thuần TypeScript" (không Electron/React) — nhưng lý do khác: để test được
> bằng vitest. `src/shared` thuần vì lý do **chia sẻ 3 tầng**.

---

## 2. Sơ đồ end-to-end — một lần bấm "Tính điểm"

```
① UI: use-import-pipeline.ts:127
   window.api.runPipeline(courseConfig, gradeSheetPath, outDir, sessionId)
        │
② PRELOAD: src/preload/index.ts:16-17
   ipcRenderer.invoke('pipeline:run', course, path, outDir, sessionId)
        │
③ MAIN: src/main/ipc/pipeline.ts:33
   ├─ loadConfig(course)            → validateCourse(course)
   │     └─ có error? → return { ok:false, error:'Cấu hình môn học còn lỗi…' }
   ├─ loadGradeSheet(course, path)  → parseGradeSheet + validateGradeSheet
   │     └─ có error? → return { ok:false, error:'Bảng điểm sinh viên còn lỗi…' }
   ├─ buildStudentRecords(course, file)      [@core]
   ├─ calculateEvaluation(course, students, records)  [@core]  ← TOÀN BỘ THUẬT TOÁN
   ├─ writeFinalGradesReport(path, …)        [@core]  → final_grades_report.xlsx
   ├─ saveRunSnapshot(snapshot)               [runs.ts]  → userData/runs/<runId>.json
   └─ return RunResultDto
        │
④ RENDERER: setResult(res)
   ├─ res.ok → archiveRun() (ghi lịch sử) + patchSession() (lưu đường dẫn vào workspace)
   └─ res.error → setError(res.error) hiện lên UI
```

**Điểm cần nhớ**: toàn bộ chuỗi nằm trong **một** lần `invoke` và chạy **đồng bộ** trong main →
renderer chỉ biết kết quả khi xong, không có thanh tiến trình. File Excel lớn sẽ làm UI "đứng" vài giây.

---

## 3. Bảng channel đầy đủ (19 channel)

### 3.1. Nhóm "cấu hình & không gian làm việc"

| Channel                  | Handler           | Việc                                      | Input                        | Output                       | Lỗi                           |
| ------------------------ | ----------------- | ----------------------------------------- | ---------------------------- | ---------------------------- | ----------------------------- |
| `config:get`             | `config.ts:18`    | đọc `userData/configs/<id>.json`          | `sessionId`                  | `StoredCourseConfig \| null` | nuốt → `null`                 |
| `config:save`            | `config.ts:31`    | ghi JSON cấu hình                         | `sessionId`, data            | `void`                       | **throw** ⚠                   |
| `config:export-template` | `config.ts:40`    | hộp thoại lưu → `writeGradeSheetTemplate` | `Course`, `defaultFileName?` | `{ok, path?, error?}`        | try/catch → `ok:false`        |
| `workspace:load`         | `workspace.ts:16` | đọc `userData/mon-hoc.json`               | –                            | `WorkspaceDto`               | nuốt → workspace rỗng         |
| `workspace:save`         | `workspace.ts:29` | ghi JSON workspace                        | `WorkspaceDto`               | `void`                       | **throw** ⚠                   |
| `runs:get`               | `runs.ts:38`      | đọc snapshot 1 lần chạy                   | `runId`                      | `RunSnapshotDto \| null`     | nuốt → `null`                 |
| `runs:delete`            | `runs.ts:42`      | xoá file snapshot                         | `runId`                      | `void`                       | nuốt (không tồn tại → bỏ qua) |

### 3.2. Nhóm "hộp thoại & hệ thống"

| Channel                     | Handler         | Việc                                             | Output            | Lỗi                      |
| --------------------------- | --------------- | ------------------------------------------------ | ----------------- | ------------------------ |
| `dialog:pick-file`          | `dialogs.ts:4`  | chọn file `.xlsx`                                | `string \| null`  | —                        |
| `dialog:pick-directory`     | `dialogs.ts:20` | chọn thư mục (kèm `createDirectory`)             | `string \| null`  | —                        |
| `shell:open-path`           | `shell.ts:4`    | `shell.openPath` (mở Explorer/trình xem)         | `void`            | **throw** ⚠              |
| `samples:create`            | `samples.ts:9`  | copy `resources/templates/Template_DiemTho.xlsx` | `SampleResultDto` | try/catch → `ok:false`   |
| `window:set-titlebar-theme` | `window.ts:4`   | `win.setTitleBarOverlay`                         | `void`            | im lặng nếu không cửa sổ |
| `app:version`               | `updater.ts:5`  | `app.getVersion()`                               | `string`          | —                        |

### 3.3. Nhóm "tính điểm" (việc nặng)

| Channel             | Handler           | Việc                                             | Output                 | Lỗi                                           |
| ------------------- | ----------------- | ------------------------------------------------ | ---------------------- | --------------------------------------------- |
| `grade-sheet:parse` | `gradeSheet.ts:9` | parse + validate bảng điểm, **chỉ đọc**          | `GradeSheetSummaryDto` | try/catch → `ok:false, hasErrors:true`        |
| `pipeline:run`      | `pipeline.ts:33`  | validate → tính điểm → xuất Excel → lưu snapshot | `RunResultDto`         | try/catch → `ok:false,error`                  |
| `export:pdf`        | `exportPdf.ts:12` | `printToPDF` renderer → ghi file                 | `ExportPdfResultDto`   | try/catch → `ok:false`; huỷ → `canceled:true` |

### 3.4. Nhóm "cập nhật"

| Channel           | Handler                  | Việc                          | Output            | Lỗi                                |
| ----------------- | ------------------------ | ----------------------------- | ----------------- | ---------------------------------- |
| `updater:check`   | `updater.ts:6`           | `checkForUpdates()`           | `void`            | đẩy `updater:status` state=`error` |
| `updater:install` | `updater.ts:7`           | `quitAndInstall()`            | `void`            | bỏ qua nếu chưa packaged           |
| `updater:status`  | `src/main/updater.ts:14` | **main → renderer** (one-way) | `UpdateStatusDto` | —                                  |

> `updater:status` là kênh **duy nhất không theo cặp hỏi–đáp**: main tự `webContents.send`,
> renderer đăng ký `ipcRenderer.on` và nhận về hàm huỷ đăng ký (`preload/index.ts:28-34`).

---

## 4. Preload — ranh giới bảo mật duy nhất

`src/preload/index.ts:37-46`:

```ts
if (process.contextIsolated) {
  contextBridge.exposeInMainWorld('api', api) // ← đường đi chuẩn
} else {
  window.api = api // ← fallback khi tắt isolation
}
```

Đặc điểm cần nhớ:

- **Không có allowlist kiểu `invoke(channel, …)` tổng quát** — preload **hard-code** từng channel
  (18 dòng `ipcRenderer.invoke`). Renderer muốn gọi channel nào phải được thêm ở đây.
  → Đây là **ranh giới bảo mật duy nhất** giữa renderer và main.
- Kiểu của `window.api` được khai 2 nơi: interface `CloApi` (`src/shared/ipc.ts:162-197`) và
  lại khai lại trong `src/preload/index.d.ts`. Hai chỗ phải khớp.
- Renderer luôn gọi dạng `window.api?.xxx?.()` (optional chaining) — vì `window.api` có thể
  chưa sẵn sàng lúc mount.

---

## 5. DTO & pattern báo lỗi

### 5.1. Hai họ DTO trong `src/shared/ipc.ts`

**Họ A — `{ ok, ...dữ liệu, error? }`** (pattern chính, 4 DTO):

| DTO                                  | Dùng cho channel    |
| ------------------------------------ | ------------------- |
| `RunResultDto` (`ipc.ts:45`)         | `pipeline:run`      |
| `GradeSheetSummaryDto` (`ipc.ts:26`) | `grade-sheet:parse` |
| `SampleResultDto` (`ipc.ts:62`)      | `samples:create`    |
| `ExportPdfResultDto` (`ipc.ts:70`)   | `export:pdf`        |

Handler bọc `try/catch` và trả `ok:false` + `error` thay vì ném → **renderer không cần try/catch**.

**Họ B — "null thay vì lỗi"** (5 channel): `config:get`, `runs:get`, `workspace:load`,
`dialog:pick-file`, `dialog:pick-directory`. Lỗi biến thành giá trị mặc định hợp lệ.

### 5.2. Ba ngoại lệ ⚠ (không có try/catch → `invoke` reject)

| Channel           | Hệ quả                                                                    |
| ----------------- | ------------------------------------------------------------------------- |
| `config:save`     | `ipcRenderer.invoke` **reject** → renderer phải tự `try/catch`            |
| `workspace:save`  | idem — đã bắt ở `hooks/workspace.tsx:48` (`saveWorkspace(next).catch(…)`) |
| `shell:open-path` | idem — lỗi này là "mở file hỏng", thường bị bỏ qua                        |

> Khi thêm channel mới, **quyết định trước** nó thuộc họ nào. Quy tắc đang dùng: **có thể thất bại
> vì lỗi người dùng** (parse file, ghi file) → họ A; **lỗi hiếm/không phụ thuộc dữ liệu** → họ B.

### 5.3. Helper dùng chung — `src/main/ipc/common.ts`

| Hàm                                   | Việc                                                                                                                    |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `toIssueDto(issue)` (:6)              | `ValidationIssue` (core) → `IssueDto` (UI): copy `level`, `scope`, `targetId`, `row`, `column`, `message`, `suggestion` |
| `hasErrors(issues)` (:4)              | re-export từ `@core/validator/helpers` — có `level === 'error'` không                                                   |
| `errorMessage(error, fallback)` (:18) | `error instanceof Error ? error.message : fallback`                                                                     |

`IssueDto` (`shared/ipc.ts:16`) là hợp đồng hiển thị lỗi xuyên suốt app: cấu hình môn, bảng điểm,
báo cáo — đều đưa về cùng một kiểu để UI render một component thống nhất.

---

## 6. Phía renderer

### 6.1. Bảng màn hình → channel → nơi hiển thị

| Nơi gọi                                                                             | `window.api`                                   | Channel                             | Kết quả dùng để làm gì                                                                                 |
| ----------------------------------------------------------------------------------- | ---------------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `hooks/workspace.tsx:30`                                                            | `loadWorkspace`                                | `workspace:load`                    | nạp danh sách môn + lịch sử chạy vào Context                                                           |
| `hooks/workspace.tsx:48`                                                            | `saveWorkspace`                                | `workspace:save`                    | ghi lại workspace (có `.catch`)                                                                        |
| `hooks/workspace.tsx:117`                                                           | `deleteRunSnapshot`                            | `runs:delete`                       | dọn snapshot khi xoá môn                                                                               |
| `hooks/use-import-pipeline.ts:60`                                                   | `getCourseConfig`                              | `config:get`                        | nạp cấu hình môn (fallback `sessionStorage`)                                                           |
| `hooks/use-import-pipeline.ts:92`                                                   | `pickFile`                                     | `dialog:pick-file`                  | chọn file bảng điểm                                                                                    |
| `hooks/use-import-pipeline.ts:96`                                                   | `parseGradeSheet`                              | `grade-sheet:parse`                 | xem trước: số SV, số buổi, lỗi (bước 2 của Stepper)                                                    |
| `hooks/use-import-pipeline.ts:107`                                                  | `pickDirectory`                                | `dialog:pick-directory`             | chọn thư mục lưu báo cáo                                                                               |
| `hooks/use-import-pipeline.ts:127`                                                  | `runPipeline`                                  | `pipeline:run`                      | **chạy tính điểm** → badge kết quả, ghi lịch sử, lưu đường dẫn vào session                             |
| `hooks/use-run-snapshot.ts:35`                                                      | `getRunSnapshot`                               | `runs:get`                          | mở màn **Sinh viên** (`screens/students/index.tsx:30`) và **Báo cáo** (`screens/reports/index.tsx:21`) |
| `courses/course-config-editor.tsx:276`                                              | `getCourseConfig`                              | `config:get`                        | nạp cấu hình để sửa                                                                                    |
| `courses/course-config-editor.tsx`                                                  | `saveCourseConfig`                             | `config:save`                       | lưu cấu hình (mirror sang `sessionStorage`)                                                            |
| `courses/course-config-editor.tsx`, `grades/course-config-card.tsx:164`             | `exportGradeSheetTemplate`                     | `config:export-template`            | tải file template điểm thô                                                                             |
| `reports/export-tab.tsx:33`                                                         | `exportPdf`                                    | `export:pdf`                        | xuất PDF báo cáo đang hiển thị                                                                         |
| `home/index.tsx`                                                                    | `pickDirectory` → `createSamples` → `openPath` | 3 channel                           | tạo file mẫu rồi mở thư mục                                                                            |
| `history-panel.tsx`, `course-files-card.tsx`, `step-run-card.tsx`, `export-tab.tsx` | `openPath`                                     | `shell:open-path`                   | mở thư mục / file báo cáo                                                                              |
| `settings/update-card.tsx:41`                                                       | `onUpdateStatus`                               | `updater:status`                    | badge trạng thái cập nhật                                                                              |
| `settings/update-card.tsx`                                                          | `checkForUpdates` / `installUpdate`            | `updater:check` / `updater:install` | kiểm tra & cài bản mới                                                                                 |
| `hooks/use-app-version.ts:9`                                                        | `getAppVersion`                                | `app:version`                       | hiện phiên bản                                                                                         |
| `lib/theme.tsx:90`                                                                  | `setTitleBarTheme`                             | `window:set-titlebar-theme`         | đổi màu thanh tiêu đề theo theme                                                                       |

### 6.2. State của app nằm ở đâu

Không có zustand/redux. Dùng **React Context** + 4 nơi lưu trữ:

| Nơi lưu                                   | Nội dung                                                                                                              | Ghi bởi                                |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| **React Context** (`hooks/workspace.tsx`) | workspace hiện tại, danh sách môn, lịch sử chạy                                                                       | `WorkspaceProvider`                    |
| `localStorage`                            | theme/palette, draft cấu hình môn                                                                                     | `lib/theme.tsx`, `lib/course-draft.ts` |
| `sessionStorage`                          | cache cấu hình môn (theo sessionId)                                                                                   | `use-import-pipeline.ts:35`            |
| **Main process (file JSON)**              | `userData/mon-hoc.json` (workspace), `userData/configs/<id>.json` (cấu hình), `userData/runs/<runId>.json` (snapshot) | `workspace.ts`, `config.ts`, `runs.ts` |

Nguyên tắc: **dữ liệu lớn/ lâu dài do main giữ trong file**, renderer chỉ nạp khi cần.
Snapshot tách riêng 1 file/ lần chạy để `mon-hoc.json` không phình to (giải thích ở `runs.ts:6-9`).

### 6.3. Lớp chuyển đổi DTO → view model

`src/renderer/src/lib/result-view.ts` là ranh giới giữa DTO của core và component hiển thị:
`toCourseView` (Course phân cấp → phẳng), `toStudentView` / `buildStudentViews`
(Student + StudentCourseResult → dòng bảng), `toSummaryView` (thống kê lớp → key theo mã CLO/PLO).

> **`result-view.ts` không tính toán lại** — nó chỉ đổi hình dạng. Mọi con số phải lấy từ
> `src/core`. Nếu thấy một phép tính điểm trong `src/renderer`, đó là chỗ đáng ngờ.

---

## 7. Điểm dễ nhầm (gotcha)

| #   | Điều                                                                                            | Vì sao dễ nhầm                                                                                                                                                                 |
| --- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| G1  | Handler được đăng ký **trước khi cửa sổ tồn tại** (`index.ts:68` đăng ký, `:70` mới tạo cửa sổ) | `getWindow()` trả `null` lúc đăng ký → `dialog` mất parent, `export:pdf` trả `{ok:false,error:'Không tìm thấy cửa sổ…'}`. Vì vậy mọi handler dùng cửa sổ đều có nhánh fallback |
| G2  | `initUpdater(createWindow())` — **cửa sổ được tạo trong lệnh này**                              | Dễ tưởng `createWindow()` được gọi riêng. Nó nằm trong `initUpdater` vì updater cần tham chiếu window để gửi trạng thái                                                        |
| G3  | `updater` chỉ chạy khi `app.isPackaged` (`updater.ts:24,47`)                                    | Bản dev bấm "kiểm tra cập nhật" → luôn báo lỗi "Bản chạy thử (dev)…" — **đây là hành vi đúng**                                                                                 |
| G4  | `sessionId` / `runId` được lọc `[^a-zA-Z0-9_-]` (`config.ts:13`, `runs.ts:16`)                  | Chống path traversal — giữ nguyên khi sửa                                                                                                                                      |
| G5  | `pipeline:run` chạy đồng bộ, **không có progress**                                              | File lớn → UI đứng vài giây, không phải lỗi                                                                                                                                    |
| G6  | Lỗi lưu snapshot **không làm hỏng run** (`pipeline.ts:96-98`)                                   | `runId` sẽ là `undefined` trong `RunResultDto` — màn lịch sử vẫn ghi được, chỉ mất tính năng mở lại chi tiết                                                                   |
| G7  | Không có `ipcMain.on` nào — toàn bộ là `handle`/`invoke`                                        | Chỉ `updater:status` là chiều main → renderer                                                                                                                                  |
| G8  | `loaders.ts` **không** đăng ký channel                                                          | Nó là lớp trung gian dùng chung cho `gradeSheet.ts` và `pipeline.ts`                                                                                                           |
| G9  | `src/main/ipc/updater.ts` ≠ `src/main/updater.ts`                                               | File trong `ipc/` chỉ là 3 dòng handler; logic thật nằm ở `src/main/updater.ts`                                                                                                |
| G10 | `src/shared/ipc.ts` import type từ `src/core/types`                                             | Đây là ngoại lệ duy nhất cho quy tắc "shared không import lõi" — và chỉ là **type**, không phải runtime                                                                        |

---

## 8. Checklist đọc theo thứ tự

| Bước | Đọc gì                                          | Tự hỏi                                                                      |
| ---- | ----------------------------------------------- | --------------------------------------------------------------------------- |
| 1    | `src/main/index.ts`                             | App khởi động theo thứ tự nào? Handler đăng ký trước hay sau khi có cửa sổ? |
| 2    | `src/main/ipc.ts`                               | 11 module `register*Handlers` — mỗi module ứng với nhóm tính năng nào?      |
| 3    | `src/preload/index.ts`                          | 18 hàm map 1-1 channel nào? Vì sao không có `invoke(channel)` tổng quát?    |
| 4    | `src/shared/ipc.ts`                             | DTO nào theo họ A, DTO nào họ B? 3 channel nào throw?                       |
| 5    | `src/main/ipc/loaders.ts` + `gradeSheet.ts`     | Vì sao có 2 lớp validate (course + grade sheet)? Chặn ở đâu?                |
| 6    | `src/main/ipc/pipeline.ts`                      | 6 bước trong `pipeline:run`? Dữ liệu đi qua `src/core` bằng hàm nào?        |
| 7    | `src/main/ipc/runs.ts` + `workspace.ts`         | Snapshot lưu ở đâu, ai xoá, ai nạp?                                         |
| 8    | `src/renderer/src/hooks/use-import-pipeline.ts` | UI gọi channel nào theo thứ tự nào của Stepper?                             |
| 9    | `src/renderer/src/hooks/workspace.tsx`          | State app nằm ở đâu, ai chịu trách nhiệm ghi?                               |

Sau mỗi bước, ghi nghi vấn vào [`docs/notes-ra-soat-core.md`](./notes-ra-soat-core.md)
(bảng trạng thái mục F) hoặc hỏi trực tiếp.
