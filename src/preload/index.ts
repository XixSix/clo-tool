import { contextBridge, ipcRenderer } from 'electron'
import type { CloApi, UpdateStatusDto } from '../shared/ipc'

let updateStatus: UpdateStatusDto | undefined
ipcRenderer.on('updater:status', (_event, status: UpdateStatusDto) => {
  updateStatus = status
})

// Cầu nối bảo mật an toàn giữa Main Process và Renderer
const api: CloApi = {
  setTitleBarTheme: (theme, background) =>
    ipcRenderer.invoke('window:set-titlebar-theme', theme, background),
  pickFile: () => ipcRenderer.invoke('dialog:pick-file'),
  pickDirectory: () => ipcRenderer.invoke('dialog:pick-directory'),
  getCourseConfig: (sessionId) => ipcRenderer.invoke('config:get', sessionId),
  saveCourseConfig: (sessionId, data) => ipcRenderer.invoke('config:save', sessionId, data),
  exportGradeSheetTemplate: (config, defaultFileName) =>
    ipcRenderer.invoke('config:export-template', config, defaultFileName),
  parseGradeSheet: (configSource, gradeSheetPath) =>
    ipcRenderer.invoke('grade-sheet:parse', configSource, gradeSheetPath),
  runPipeline: (configSource, gradeSheetPath, outputDir, sessionId) =>
    ipcRenderer.invoke('pipeline:run', configSource, gradeSheetPath, outputDir, sessionId),
  getRunSnapshot: (runId) => ipcRenderer.invoke('runs:get', runId),
  deleteRunSnapshot: (runId) => ipcRenderer.invoke('runs:delete', runId),
  exportPdf: (defaultName) => ipcRenderer.invoke('export:pdf', defaultName),
  createSamples: (outputDir) => ipcRenderer.invoke('samples:create', outputDir),
  openPath: (path) => ipcRenderer.invoke('shell:open-path', path),
  loadWorkspace: () => ipcRenderer.invoke('workspace:load'),
  saveWorkspace: (ws) => ipcRenderer.invoke('workspace:save', ws),
  getAppVersion: () => ipcRenderer.invoke('app:version'),
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),
  installUpdate: () => ipcRenderer.invoke('updater:install'),
  onUpdateStatus: (listener) => {
    const handler = (_event: unknown, status: UpdateStatusDto): void => listener(status)
    ipcRenderer.on('updater:status', handler)
    if (updateStatus) listener(updateStatus)
    return () => {
      ipcRenderer.removeListener('updater:status', handler)
    }
  }
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error('Failed to expose api in contextBridge:', error)
  }
} else {
  // @ts-expect-error fallback when context isolation is disabled
  window.api = api
}
