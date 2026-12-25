import React from 'react'
import AppShell from '@renderer/components/shell/app-shell'
import { UpdateToast } from '@renderer/components/shell/update-toast'
import { ThemeProvider } from '@renderer/lib/theme'
import { WorkspaceProvider } from '@renderer/hooks/workspace'

export default function App(): React.ReactElement {
  return (
    <ThemeProvider>
      <WorkspaceProvider>
        <AppShell />
        <UpdateToast />
      </WorkspaceProvider>
    </ThemeProvider>
  )
}
