import { useEffect, useRef } from 'react'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import '@xterm/xterm/css/xterm.css'

interface WorkloadTerminalProps {
  name: string
  className?: string
  autoFocusText?: string
}

function wsUrl(name: string): string {
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws'
  const base = window.location.host
  const token = (() => {
    try {
      return localStorage.getItem('openvcp-auth') ? JSON.parse(localStorage.getItem('openvcp-auth')!).state.token : ''
    } catch {
      return ''
    }
  })()
  return `${proto}://${base}/ws/console/${encodeURIComponent(name)}?token=${encodeURIComponent(token)}`
}

/**
 * Standalone xterm.js terminal bridged over the manager's WebSocket to the
 * Incus instance console. Reused by the workload console modal and the
 * full-page /console/:name view.
 */
export function WorkloadTerminal({ name, className, autoFocusText }: WorkloadTerminalProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const termRef = useRef<Terminal | null>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const fitRef = useRef<FitAddon | null>(null)

  useEffect(() => {
    if (!name) return

    const term = new Terminal({
      cursorBlink: true,
      fontSize: 13,
      fontFamily: 'Menlo, Monaco, Consolas, "Courier New", monospace',
      theme: {
        background: '#0d1117',
        foreground: '#e6edf3',
        cursor: '#58a6ff',
        selectionBackground: '#1f6feb66',
      },
      scrollback: 4000,
      scrollOnUserInput: true,
    })
    termRef.current = term

    let ws: WebSocket | null = null
    let disposed = false

    const disconnected = () => {
      if (!disposed) term.write('\r\n\x1b[31m[console closed]\x1b[0m')
    }

    const connect = () => {
      if (!wsRef.current || wsRef.current.readyState === WebSocket.CLOSED) {
        const url = wsUrl(name)
        const next = new WebSocket(url)
        wsRef.current = next
        ws = next
        next.binaryType = 'arraybuffer'
        next.onopen = () => {
          if (!disposed) term.writeln(autoFocusText ?? '\x1b[33mConnected to console — click inside and press Enter.\x1b[0m')
          next.send(JSON.stringify({ type: 'resize', cols: term.cols, rows: term.rows }))
        }
        next.onmessage = (ev) => {
          if (typeof ev.data === 'string') {
            // JSON control messages from the manager
            try {
              const msg = JSON.parse(ev.data)
              if (msg.type === 'error') {
                term.write(`\r\n\x1b[31m${msg.message}\x1b[0m`)
              }
              return
            } catch {
              /* raw terminal data */
            }
            term.write(ev.data)
          } else {
            term.write(new Uint8Array(ev.data))
          }
        }
        next.onclose = () => disconnected()
        next.onerror = () => disconnected()
      }
    }

    const fit = new FitAddon()
    fitRef.current = fit
    term.loadAddon(fit)
    term.open(containerRef.current!)
    fit.fit()

    connect()

    const dataDisposable = term.onData((data) => {
      const socket = wsRef.current
      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(data)
      }
    })

    const onResize = () => {
      const f = fitRef.current
      const socket = wsRef.current
      if (f) {
        f.fit()
        if (term && socket && socket.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ type: 'resize', cols: term.cols, rows: term.rows }))
        }
      }
    }
    window.addEventListener('resize', onResize)
    term.onResize(({ cols, rows }) => {
      const socket = wsRef.current
      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'resize', cols, rows }))
      }
    })

    return () => {
      disposed = true
      window.removeEventListener('resize', onResize)
      dataDisposable.dispose()
      try {
        if (ws && ws.readyState === WebSocket.OPEN) ws.close()
      } catch {
        /* ignore */
      }
      try {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) wsRef.current.close()
      } catch {
        /* ignore */
      }
      term.dispose()
      termRef.current = null
      wsRef.current = null
      fitRef.current = null
      if (containerRef.current) containerRef.current.innerHTML = ''
    }
  }, [name, autoFocusText])

  useEffect(() => {
    if (!name) return
    const id = window.setTimeout(() => fitRef.current?.fit(), 80)
    return () => window.clearTimeout(id)
  }, [name])

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        height: '100%',
        minHeight: 120,
        background: '#0d1117',
        borderRadius: 6,
        overflow: 'hidden',
        padding: 4,
      }}
    />
  )
}