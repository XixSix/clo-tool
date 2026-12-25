import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { Toast } from 'radix-ui'
import { Button } from '@renderer/components/ui/button'

interface UpdateNotice {
  version: string
  ready: boolean
}

export function UpdateToast(): React.JSX.Element {
  const [notice, setNotice] = useState<UpdateNotice | null>(null)
  const shown = useRef(new Set<string>())

  useEffect(
    () =>
      window.api?.onUpdateStatus((status) => {
        if (status.state === 'error' || status.state === 'latest') {
          setNotice((current) => (current?.ready ? current : null))
          return
        }
        if (
          status.state !== 'available' &&
          status.state !== 'downloading' &&
          status.state !== 'downloaded'
        ) {
          return
        }

        const version = status.version ?? ''
        const ready = status.state === 'downloaded'
        const key = `${version}:${ready}`
        if (shown.current.has(key)) return
        shown.current.add(key)
        setNotice({ version, ready })
      }),
    []
  )

  const versionLabel = notice?.version ? `bản v${notice.version}` : 'bản cập nhật'
  return (
    <Toast.Provider label="Thông báo">
      {notice && (
        <Toast.Root
          key={`${notice.version}:${notice.ready}`}
          type="background"
          duration={notice.ready ? 15000 : 7000}
          onOpenChange={(open) => {
            if (!open) setNotice(null)
          }}
          className="border-border bg-popover text-popover-foreground flex flex-col gap-2 rounded-lg border p-4 shadow-lg"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <Toast.Title className="text-sm font-medium">
                {notice.ready ? `Đã tải xong ${versionLabel}` : `Đã tìm thấy ${versionLabel}`}
              </Toast.Title>
              <Toast.Description className="text-muted-foreground text-sm">
                {notice.ready
                  ? 'Bản cập nhật sẽ được cài khi bạn thoát ứng dụng.'
                  : 'Ứng dụng đang tải bản cập nhật.'}
              </Toast.Description>
            </div>
            <Toast.Close asChild>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Đóng thông báo">
                <X />
              </Button>
            </Toast.Close>
          </div>
          {notice.ready && (
            <Toast.Action
              asChild
              altText="Có thể khởi động lại để cài trong Cài đặt, mục Cập nhật phần mềm."
            >
              <Button
                type="button"
                size="sm"
                className="self-start"
                onClick={() => void window.api.installUpdate()}
              >
                Khởi động lại để cài
              </Button>
            </Toast.Action>
          )}
        </Toast.Root>
      )}
      <Toast.Viewport
        label="Thông báo ({hotkey})"
        className="fixed right-4 bottom-4 z-50 m-0 w-96 max-w-[calc(100vw-2rem)] list-none p-0 outline-none"
      />
    </Toast.Provider>
  )
}
