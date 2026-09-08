import { useCallback, useEffect, useRef, useState } from 'react'
import { Modal, Button, Tooltip, Space, Alert } from 'antd'
import {
  FullscreenOutlined,
  FullscreenExitOutlined,
  ExportOutlined,
  CloseOutlined,
} from '@ant-design/icons'
import { WorkloadTerminal } from './WorkloadTerminal'

interface ConsoleModalProps {
  name: string | null
  onClose: () => void
}

/**
 * Workload console dialog. Provides an xterm.js terminal over the manager
 * WebSocket plus "Full Screen" (native Fullscreen API) and "New Tab"
 * (opens /console/:name in a separate browser tab).
 */
export function ConsoleModal({ name, onClose }: ConsoleModalProps) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [fullscreen, setFullscreen] = useState(false)

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen()
    } else {
      void wrapRef.current?.requestFullscreen()
    }
  }, [])

  useEffect(() => {
    const onFsChange = () => setFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  useEffect(() => {
    if (!name) {
      if (document.fullscreenElement) void document.exitFullscreen()
      setFullscreen(false)
    }
  }, [name])

  const openInNewTab = useCallback(() => {
    if (!name) return
    const url = `${window.location.origin}/console/${encodeURIComponent(name)}`
    window.open(url, '_blank', 'noopener')
  }, [name])

  return (
    <Modal
      title={`Console — ${name ?? ''}`}
      open={!!name}
      onCancel={onClose}
      closeIcon={null}
      footer={null}
      width={980}
      destroyOnClose
      centered
      style={fullscreen ? { top: 0, maxWidth: '100vw' } : undefined}
      styles={
        fullscreen
          ? {
              content: { borderRadius: 0, padding: 0, height: '100vh', background: '#0d1117' },
              header: { marginBottom: 0, padding: '10px 16px', background: '#161b22', borderBottom: '1px solid #30363d' },
            }
          : undefined
      }
    >
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 8 }}
        message="Interactive console. If the screen is empty, click inside and press Enter."
        action={
          <Space size={4}>
            <Tooltip title={fullscreen ? 'Exit Full Screen (Esc)' : 'Full Screen'}>
              <Button
                size="small"
                type={fullscreen ? 'primary' : 'default'}
                icon={fullscreen ? <FullscreenExitOutlined /> : <FullscreenOutlined />}
                onClick={toggleFullscreen}
              />
            </Tooltip>
            <Tooltip title="Open in New Tab">
              <Button size="small" icon={<ExportOutlined />} onClick={openInNewTab} />
            </Tooltip>
            <Tooltip title="Close">
              <Button size="small" icon={<CloseOutlined />} onClick={onClose} />
            </Tooltip>
          </Space>
        }
      />
      <div
        ref={wrapRef}
        style={{
          height: fullscreen ? 'calc(100vh - 60px)' : 520,
          background: '#0d1117',
        }}
      >
        {name && <WorkloadTerminal key={name} name={name} />}
      </div>
    </Modal>
  )
}