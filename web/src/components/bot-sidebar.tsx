import { useState, useEffect } from 'react'
import { Plus, Trash2, ChevronDown, ChevronRight, Loader2, X } from 'lucide-react'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import { botsAtom, selectedBotIdAtom } from '@/lib/store'
import { api, type BotStatus, type SpawnBotBody, type SpawnLtokenBody } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'

const STATUS_COLOR: Record<BotStatus, string> = {
  connecting: 'bg-yellow-500',
  connected: 'bg-blue-500',
  in_game: 'bg-emerald-500',
  two_factor_auth: 'bg-orange-500',
  server_overloaded: 'bg-red-500',
  too_many_logins: 'bg-purple-500',
  update_required: 'bg-gray-500',
  maintenance: 'bg-amber-500',
}

const STATUS_LABEL: Record<BotStatus, string> = {
  connecting: 'Connecting',
  connected: 'Connected',
  in_game: 'In Game',
  two_factor_auth: '2FA',
  server_overloaded: 'Overloaded',
  too_many_logins: 'Too Many Logins',
  update_required: 'Update Required',
  maintenance: 'Maintenance',
}

export function BotSidebar({ onClose }: { onClose?: () => void }) {
  const [showForm, setShowForm] = useState(false)

  return (
    <aside className="w-52 h-full shrink-0 flex flex-col bg-card border-r border-border">
      {/* Add bot / close row */}
      <div className="shrink-0 p-2 border-b border-border flex gap-1.5">
        <Button
          size="sm"
          className="flex-1 text-xs gap-1.5"
          onClick={() => setShowForm((v) => !v)}
        >
          <Plus className="w-3 h-3" />
          Add Bot
        </Button>
        {onClose && (
          <Button size="sm" variant="ghost" className="px-2 md:hidden" onClick={onClose}>
            <X className="w-3 h-3" />
          </Button>
        )}
      </div>

      {/* Add bot form */}
      {showForm && (
        <div className="shrink-0 border-b border-border p-2">
          <AddBotForm onDone={() => setShowForm(false)} />
        </div>
      )}

      {/* Bot list */}
      <ScrollArea className="flex-1">
        <BotList />
      </ScrollArea>
    </aside>
  )
}

// ── Add Bot Form ────────────────────────────────────────────────────────────

function AddBotForm({ onDone }: { onDone: () => void }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [ltokenStr, setLtokenStr] = useState('')
  const [showProxy, setShowProxy] = useState(false)
  const [proxyStr, setProxyStr] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [method, setMethod] = useState<'legacy' | 'ltoken' | 'google'>('legacy')
  const [googleJson, setGoogleJson] = useState('')
  const [rid, setRid] = useState('')
  const [mac, setMac] = useState('')
  const [wk, setWk] = useState('')
  const [autoSpawn, setAutoSpawn] = useState(true)

  const [link, setLink] = useState('')
  const [deviceMode, setDeviceMode] = useState<'auto' | 'manual'>('auto')

  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem('mori.google.device') || 'null')
      if (d) { setRid(d.rid); setMac(d.mac); setWk(d.wk) }
    } catch { /* abaikan */ }
  }, [])

  useEffect(() => {
    const m = window.location.hash.match(/googlejson=([^&]+)/)
    if (!m) return
    let t = ''
    try { t = decodeURIComponent(m[1]) } catch { return }
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
    setMethod('google')
    setGoogleJson(t)
    let ok = false
    try {
      const d = JSON.parse(t.trim())
      ok = d?.status === 'success' && d.accountType === 'google' && !!d.token
    } catch { /* abaikan */ }
    if (!ok) { setError('JSON dari userscript tidak valid'); return }
    if (!localStorage.getItem('mori.google.device')) {
      setError('Device belum ada, ambil link Google dulu di browser ini')
      return
    }
    setTimeout(() => {
      (document.getElementById('mori-add-bot') as HTMLFormElement | null)?.requestSubmit()
    }, 600)
  }, [])

  function randomHex(n: number) {
    return Array.from(crypto.getRandomValues(new Uint8Array(n)), (v) =>
      v.toString(16).padStart(2, '0'),
    )
  }

  function newDevice() {
    const d = {
      rid: randomHex(16).join('').toUpperCase(),
      mac: ['02', ...randomHex(5)].join(':'),
      wk: randomHex(16).join('').toUpperCase(),
    }
    setRid(d.rid); setMac(d.mac); setWk(d.wk)
    setLink(''); setGoogleJson('')
    return d
  }

  async function fetchGoogleLink() {
    setError('')
    setLink('')
    const d = deviceMode === 'auto' && !(rid && mac && wk) ? newDevice() : { rid, mac, wk }
    const r = d.rid.trim().toUpperCase()
    const m = d.mac.trim()
    const w = d.wk.trim().toUpperCase() || Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
      b.toString(16).padStart(2, '0'),
    ).join('').toUpperCase()
    if (!/^[0-9A-F]{32}$/.test(r) || !/^([0-9a-f]{2}:){5}[0-9a-f]{2}$/i.test(m)) {
      setError('Isi RID dan MAC dulu')
      return
    }
    setWk(w)
    try { localStorage.setItem('mori.google.device', JSON.stringify({ rid: r, mac: m, wk: w })) } catch { /* abaikan */ }
    try {
      const res = await api.googleLink({ rid: r, mac: m, wk: w })
      if (res.url) setLink(res.url)
      else setError(res.error ?? 'Gagal ambil link')
    } catch {
      setError('Gagal ambil link')
    }
  }

  function buildGoogleLtoken() {
    let data: { status?: string; token?: string; accountType?: string }
    try {
      data = JSON.parse(googleJson.trim())
    } catch {
      throw new Error('JSON tidak valid, salin semuanya dari { sampai }')
    }
    if (data?.status !== 'success' || data.accountType !== 'google' || !data.token) {
      throw new Error('Bukan hasil login Google yang sukses')
    }
    const hex32 = /^[0-9A-F]{32}$/
    const r = rid.trim().toUpperCase()
    const m = mac.trim()
    let w = wk.trim().toUpperCase()
    if (!w) {
      w = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
        b.toString(16).padStart(2, '0'),
      ).join('').toUpperCase()
    }
    if (!hex32.test(r)) throw new Error('RID harus 32 karakter hex')
    if (!/^([0-9a-f]{2}:){5}[0-9a-f]{2}$/i.test(m)) throw new Error('Format MAC salah')
    if (!hex32.test(w)) throw new Error('WK harus 32 karakter hex')
    return `${data.token}|${r}|${m}|${w}`
  }

  function buildProxy(body: SpawnBotBody | SpawnLtokenBody) {
    if (showProxy && proxyStr) {
      const parts = proxyStr.split(':')
      if (parts.length >= 2) {
        body.proxy_host = parts[0]
        body.proxy_port = parseInt(parts[1], 10)
        if (parts[2]) body.proxy_username = parts[2]
        if (parts[3]) body.proxy_password = parts[3]
      }
    }
  }

  function isGoogleOk(t: string) {
    try {
      const d = JSON.parse(t.trim())
      return d?.status === 'success' && d.accountType === 'google' && !!d.token
    } catch { return false }
  }

  const jsonStatus = !googleJson.trim() ? '' : isGoogleOk(googleJson) ? 'ok' : 'bad'

  function maybeAutoSpawn(t: string) {
    if (!autoSpawn || loading || !isGoogleOk(t) || !(rid && mac && wk)) return
    setTimeout(() => {
      const f = document.getElementById('mori-add-bot') as HTMLFormElement | null
      f?.requestSubmit()
    }, 150)
  }

  async function pasteGoogleJson() {
    try {
      const t = await navigator.clipboard.readText()
      setGoogleJson(t)
      maybeAutoSpawn(t)
    } catch {
      setError('Clipboard diblok browser (butuh HTTPS). Tahan kolom JSON lalu pilih Tempel.')
    }
  }

  async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      if (method === 'legacy') {
        const body: SpawnBotBody = { username, password }
        buildProxy(body)
        await api.spawnBot(body)
      } else {
        const body: SpawnLtokenBody = {
          ltoken: method === 'google' ? buildGoogleLtoken() : ltokenStr,
        }
        buildProxy(body)
        await api.spawnLtokenBot(body)
      }
      onDone()
    } catch (err) {
      setError(method === 'google' && err instanceof Error ? err.message : 'Failed to spawn bot')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form id="mori-add-bot" onSubmit={handleSubmit} className="flex flex-col gap-1.5">
      <Tabs value={method} onValueChange={(v) => setMethod(v as 'legacy' | 'ltoken' | 'google')}>
        <TabsList className="w-full h-7">
          <TabsTrigger value="legacy" className="flex-1 text-[10px]">Legacy</TabsTrigger>
          <TabsTrigger value="ltoken" className="flex-1 text-[10px]">Ltoken</TabsTrigger>
          <TabsTrigger value="google" className="flex-1 text-[10px]">Google</TabsTrigger>
        </TabsList>

        <TabsContent value="legacy" className="flex flex-col gap-1.5 mt-1.5">
          <Input
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="h-7 text-xs"
            required={method === 'legacy'}
          />
          <Input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-7 text-xs"
            required={method === 'legacy'}
          />
        </TabsContent>

        <TabsContent value="ltoken" className="mt-1.5">
          <Input
            placeholder="token|rid|mac|wk"
            value={ltokenStr}
            onChange={(e) => setLtokenStr(e.target.value)}
            className="h-7 text-xs font-mono"
            required={method === 'ltoken'}
          />
        </TabsContent>
        <TabsContent value="google" className="flex flex-col gap-1.5 mt-1.5">
          <div className="flex gap-1">
            {(['auto', 'manual'] as const).map((m) => (
              <button key={m} type="button" onClick={() => setDeviceMode(m)} className={'h-7 flex-1 rounded border border-border text-[10px] ' + (deviceMode === m ? 'bg-primary text-primary-foreground' : '')}>
                {m === 'auto' ? 'Auto' : 'Manual'}
              </button>
            ))}
          </div>
          {deviceMode === 'auto' && (
            <button type="button" onClick={newDevice} className="h-7 rounded border border-border text-[10px]">
              Device baru (acak RID, MAC, WK)
            </button>
          )}
          <button type="button" onClick={fetchGoogleLink} className="h-7 rounded border border-border text-xs">
            Ambil link Google
          </button>
          {link && (
            <a href={link} target="_blank" rel="noreferrer" className="text-xs text-primary underline">
              Buka halaman login Google
            </a>
          )}
          <Input
            placeholder="Google result JSON"
            value={googleJson}
            onChange={(e) => setGoogleJson(e.target.value)}
            onPaste={(e) => maybeAutoSpawn(e.clipboardData.getData('text'))}
            className="h-7 text-xs font-mono"
            autoComplete="off"
            required={method === 'google'}
          />
          <div className="flex gap-1">
            <button type="button" onClick={pasteGoogleJson} className="h-7 flex-1 rounded border border-border text-[10px]">
              Tempel dari clipboard
            </button>
            <button type="button" onClick={() => setAutoSpawn(!autoSpawn)} className={'h-7 flex-1 rounded border border-border text-[10px] ' + (autoSpawn ? 'bg-primary text-primary-foreground' : '')}>
              Auto-spawn: {autoSpawn ? 'ON' : 'OFF'}
            </button>
          </div>
          {jsonStatus === 'ok' && <span className="text-[10px] text-green-500">JSON valid</span>}
          {jsonStatus === 'bad' && <span className="text-[10px] text-red-500">JSON belum valid (harus status success, accountType google, ada token)</span>}
          {deviceMode === 'manual' && (
          <Input
            placeholder="RID (32 karakter)"
            value={rid}
            onChange={(e) => setRid(e.target.value)}
            className="h-7 text-xs font-mono"
            autoComplete="off"
            required={method === 'google'}
          />
          )}
          {deviceMode === 'manual' && (
          <Input
            placeholder="MAC (aa:bb:cc:dd:ee:ff)"
            value={mac}
            onChange={(e) => setMac(e.target.value)}
            className="h-7 text-xs font-mono"
            autoComplete="off"
            required={method === 'google'}
          />
          )}
          {deviceMode === 'manual' && (
          <Input
            placeholder="WK (kosong = acak)"
            value={wk}
            onChange={(e) => setWk(e.target.value)}
            className="h-7 text-xs font-mono"
            autoComplete="off"
          />
          )}
        </TabsContent>
      </Tabs>

      <button
        type="button"
        onClick={() => setShowProxy((v) => !v)}
        className="text-[10px] text-muted-foreground hover:text-foreground text-left flex items-center gap-1 transition-colors"
      >
        {showProxy ? <ChevronDown className="w-2.5 h-2.5" /> : <ChevronRight className="w-2.5 h-2.5" />}
        Proxy
      </button>
      {showProxy && (
        <Input
          placeholder="host:port:user:pass"
          value={proxyStr}
          onChange={(e) => setProxyStr(e.target.value)}
          className="h-7 text-xs font-mono"
        />
      )}

      <Button type="submit" size="sm" className="w-full text-xs" disabled={loading}>
        {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Spawn'}
      </Button>
      {error && <p className="text-[10px] text-destructive text-center">{error}</p>}
    </form>
  )
}

// ── Bot List ────────────────────────────────────────────────────────────────

function BotList() {
  const bots = useAtomValue(botsAtom)
  const [selectedId, setSelectedId] = useAtom(selectedBotIdAtom)

  if (bots.size === 0) {
    return (
      <p className="text-xs text-muted-foreground text-center py-6 px-2">
        No bots running.
      </p>
    )
  }

  return (
    <div className="p-1.5 space-y-1">
      {[...bots.values()].map((bot) => (
        <BotItem
          key={bot.id}
          bot={bot}
          selected={selectedId === bot.id}
          onSelect={() => setSelectedId(bot.id)}
        />
      ))}
    </div>
  )
}

function BotItem({
  bot,
  selected,
  onSelect,
}: {
  bot: { id: number; username: string; status: BotStatus; world_name: string; gems: number }
  selected: boolean
  onSelect: () => void
}) {
  const setBots = useSetAtom(botsAtom)
  const setSelectedId = useSetAtom(selectedBotIdAtom)

  async function handleDelete(e: React.MouseEvent) {
    e.stopPropagation()
    try {
      await api.deleteBot(bot.id)
      setBots((m) => { const n = new Map(m); n.delete(bot.id); return n })
      setSelectedId((id) => (id === bot.id ? null : id))
    } catch {
      // ignore
    }
  }

  return (
    <div
      onClick={onSelect}
      className={cn(
        'group flex items-center gap-2 px-2 py-1.5 rounded cursor-pointer transition-colors',
        selected ? 'bg-accent text-accent-foreground' : 'hover:bg-muted',
      )}
    >
      <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', STATUS_COLOR[bot.status])} />
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium truncate leading-tight">{bot.username}</p>
        {bot.world_name ? (
          <p className="text-[10px] text-muted-foreground truncate leading-tight">{bot.world_name}</p>
        ) : (
          <p className="text-[10px] text-muted-foreground leading-tight">{STATUS_LABEL[bot.status]}</p>
        )}
      </div>
      <button
        onClick={handleDelete}
        className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:text-destructive transition-all shrink-0"
      >
        <Trash2 className="w-3 h-3" />
      </button>
    </div>
  )
}
