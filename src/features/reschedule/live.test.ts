import { describe, expect, it, vi } from 'vitest'
import { attachBrowserRecovery, attachLiveRefresh, notificationEvent } from './live'

describe('live refresh', () => {
  it('reloads on connect, reconnect, and a notification for this person', () => {
    const listeners = new Map<string, () => void>()
    const socket = {
      on(event: string, listener: () => void) {
        listeners.set(event, listener)
      },
      close: vi.fn(),
    }
    const onChange = vi.fn()
    const stop = attachLiveRefresh(socket, 'user-1', onChange)
    listeners.get('connect')?.()
    listeners.get('reconnect')?.()
    listeners.get(notificationEvent('user-1'))?.()
    expect(onChange).toHaveBeenCalledTimes(3)
    stop()
    expect(socket.close).toHaveBeenCalledOnce()
  })

  it('reloads when the browser comes back online or the tab is visible', () => {
    const onChange = vi.fn()
    const stop = attachBrowserRecovery(onChange)
    window.dispatchEvent(new Event('online'))
    document.dispatchEvent(new Event('visibilitychange'))
    expect(onChange.mock.calls.length).toBeGreaterThanOrEqual(1)
    stop()
    onChange.mockClear()
    window.dispatchEvent(new Event('online'))
    expect(onChange).not.toHaveBeenCalled()
  })
})
