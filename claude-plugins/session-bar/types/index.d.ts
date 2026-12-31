// resetsAt: when a quota's window ends, epoch ms; absent from ctx.
export type Meter = { label: string; percent: number; resetsAt?: number }

// readAt: when an answer last brought the quotas, epoch ms; null before the first.
export type Info = { model: string; effort: string | null; window: number | null; branch: string | null; dirty: boolean; meters: Meter[]; isRouted: boolean; router: 'on' | 'off' | null; readAt: number | null }

declare module 'claude-code' {
  interface PluginState {
    'session-bar': { info: Info | null }
  }
}
