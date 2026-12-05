import { useState, useRef, useEffect, Fragment, type ReactNode } from "react";
import {
  X,
  Gem,
  Wifi,
  PlugZap,
  Unplug,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useSetAtom, useAtomValue } from "jotai";
import {
  selectedBotIdAtom,
  botsAtom,
  itemNamesAtom,
  type LiveBot,
} from "@/lib/store";
import { api } from "@/lib/api";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { parseGTColors } from "@/lib/gt-colors";
import { Minimap } from "@/components/minimap";
import { cn } from "@/lib/utils";
import type { BotStatus } from "@/lib/api";

const STATUS_DOT: Record<BotStatus, string> = {
  connecting: "bg-yellow-500",
  connected: "bg-blue-500",
  in_game: "bg-emerald-500",
  two_factor_auth: "bg-orange-500",
  server_overloaded: "bg-red-500",
  too_many_logins: "bg-purple-500",
  update_required: "bg-gray-500",
  maintenance: "bg-amber-500",
};

export function BotDetail({ bot }: { bot: LiveBot }) {
  const setSelectedId = useSetAtom(selectedBotIdAtom);
  const setBots = useSetAtom(botsAtom);

  // Seed full state from REST on mount / bot change
  useEffect(() => {
    api.getBotState(bot.id).then((s) => {
      setBots((m) => {
        const existing = m.get(bot.id);
        if (!existing) return m;
        const players = new Map(s.players.map((p) => [p.net_id, p]));
        const tiles = s.tiles.map((t) => ({
          fg: t.fg_item_id,
          bg: t.bg_item_id,
          flags: t.flags,
          tile_type: t.tile_type,
        }));
        return new Map(m).set(bot.id, {
          ...existing,
          status: s.status,
          world_name: s.world_name,
          pos_x: s.pos_x,
          pos_y: s.pos_y,
          world_width: s.world_width,
          world_height: s.world_height,
          tiles,
          players,
          objects: s.objects,
          inventory: s.inventory,
          inventory_slots: s.inventory_slots,
          gems: s.gems,
          console: s.console,
          ping_ms: s.ping_ms,
          delays: s.delays,
          track_info: s.track_info,
          auto_collect: s.auto_collect,
          collect_radius_tiles: s.collect_radius_tiles,
          collect_blacklist: s.collect_blacklist,
          auto_reconnect: s.auto_reconnect,
        });
      });
    })
      .catch(() => {});
  }, [bot.id, setBots]);

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Header bar */}
      <div className="shrink-0 flex items-center gap-2 px-4 h-10 bg-card border-b border-border">
        <span
          className={cn(
            "w-2 h-2 rounded-full shrink-0",
            STATUS_DOT[bot.status],
          )}
        />
        <span className="font-semibold text-xs">{bot.username}</span>
        {bot.world_name && (
          <>
            <span className="text-border text-xs">|</span>
            <span className="text-xs text-muted-foreground">
              {bot.world_name}
            </span>
            <span className="text-xs text-muted-foreground/50">
              ({bot.pos_x.toFixed(1)}, {bot.pos_y.toFixed(1)})
            </span>
          </>
        )}
        <div className="flex-1" />
        {bot.gems > 0 && (
          <span className="flex items-center gap-1 text-xs text-emerald-500 font-medium">
            <Gem className="w-3 h-3" />
            {bot.gems.toLocaleString()}
          </span>
        )}
        {bot.ping_ms > 0 && (
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Wifi className="w-3 h-3" />
            {bot.ping_ms}ms
          </span>
        )}
        <button
          title="Reconnect"
          onClick={() => api.sendCmd(bot.id, { type: "reconnect" })}
          className="w-5 h-5 flex items-center justify-center rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
        >
          <PlugZap className="w-3 h-3" />
        </button>
        <button
          title="Disconnect"
          onClick={() => api.sendCmd(bot.id, { type: "disconnect" })}
          className="w-5 h-5 flex items-center justify-center rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
        >
          <Unplug className="w-3 h-3" />
        </button>
        <button
          onClick={() => setSelectedId(null)}
          className="ml-1 w-5 h-5 flex items-center justify-center rounded hover:bg-muted text-muted-foreground hover:text-foreground text-xs transition-colors"
        >
          <X className="w-3 h-3" />
        </button>
      </div>

      {/* Tabs */}
      <Tabs
        defaultValue="overview"
        className="flex-1 flex flex-col overflow-hidden"
      >
        <TabsList className="shrink-0 w-full justify-start rounded-none border-b border-border bg-card/40 h-9 px-2 gap-0">
          {(["overview", "console", "script", "config"] as const).map((t) => (
            <TabsTrigger
              key={t}
              value={t}
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none px-4 h-full text-xs capitalize"
            >
              {t}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="overview" className="flex-1 overflow-hidden m-0">
          <ScrollArea className="h-full p-4">
            <OverviewTab bot={bot} />
          </ScrollArea>
        </TabsContent>

        <TabsContent
          value="console"
          className="flex-1 overflow-hidden m-0 p-4 flex flex-col"
        >
          <ConsoleTab lines={bot.console} botId={bot.id} />
        </TabsContent>

        <TabsContent
          value="script"
          className="flex-1 overflow-hidden m-0 p-4 flex flex-col gap-3"
        >
          <ScriptTab botId={bot.id} />
        </TabsContent>

        <TabsContent value="config" className="flex-1 overflow-auto m-0 p-4">
          <ConfigTab
            botId={bot.id}
            delays={bot.delays}
            autoCollect={bot.auto_collect}
            autoReconnect={bot.auto_reconnect}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ── Overview tab ────────────────────────────────────────────────────────────

function ItemPicker({ placeholder, value, onPick }: { placeholder: string; value: string; onPick: (id: string) => void }) {
  const [q, setQ] = useState('')
  const [results, setResults] = useState<{ id: number; name: string }[]>([])
  const [label, setLabel] = useState('')
  useEffect(() => {
    if (value === '' || label !== '') return
    api.getItems(1, value)
      .then((p) => setLabel(p.items.find((i) => String(i.id) === value)?.name ?? ''))
      .catch(() => {})
  }, [value, label])

  useEffect(() => {
    const term = q.trim()
    if (term.length < 2 && !/^\d+$/.test(term)) {
      setResults([])
      return
    }
    const t = setTimeout(() => {
      api.getItems(1, term)
        .then((p) => setResults(p.items.slice(0, 8).map((i) => ({ id: i.id, name: i.name }))))
        .catch(() => setResults([]))
    }, 300)
    return () => clearTimeout(t)
  }, [q])

  return (
    <div className="space-y-1">
      <Input className="h-7 text-xs" placeholder={placeholder} value={q} onChange={(e) => setQ(e.target.value)} />
      {label && value !== '' && (
        <div className="flex items-center justify-between text-[11px] text-blue-400">
          <span>Selected: {label} (#{value})</span>
          <button className="text-muted-foreground hover:text-foreground" onClick={() => { onPick(''); setLabel('') }}>x</button>
        </div>
      )}
      {results.length > 0 && (
        <div className="rounded border border-border bg-background max-h-40 overflow-auto">
          {results.map((r) => (
            <button
              key={r.id}
              className="block w-full text-left px-2 py-1 text-xs hover:bg-accent"
              onClick={() => { onPick(String(r.id)); setLabel(r.name); setQ(''); setResults([]) }}
            >
              {r.name} <span className="text-muted-foreground">#{r.id}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function PatternPanel({ botId }: { botId: number; posX: number; posY: number }) {
  const R = 4
  const [sel, setSel] = useState<Set<string>>(() => {
    try { return new Set<string>(JSON.parse(localStorage.getItem('mori.pat.' + botId) || '[]')) } catch { return new Set<string>() }
  })
  useEffect(() => {
    try { localStorage.setItem('mori.pat.' + botId, JSON.stringify([...sel])) } catch { /* abaikan */ }
  }, [botId, sel])
  const [putItem, setPutItem] = usePersist('mori.pat.' + botId + '.put', '')
  const [breakItem, setBreakItem] = usePersist('mori.pat.' + botId + '.break', '')
  const [hits, setHits] = usePersist('mori.pat.' + botId + '.hits', '50')

  const offsets: number[] = []
  for (let i = -R; i <= R; i++) offsets.push(i)

  const toggle = (dx: number, dy: number) => {
    if (dx === 0 && dy === 0) return
    const k = dx + ',' + dy
    setSel((prev) => {
      const n = new Set(prev)
      if (n.has(k)) n.delete(k)
      else n.add(k)
      return n
    })
  }

  const selectAll = () => {
    const n = new Set<string>()
    for (const dy of offsets) for (const dx of offsets) if (dx !== 0 || dy !== 0) n.add(dx + ',' + dy)
    setSel(n)
  }

  const points = () => {
    const out: number[][] = []
    sel.forEach((k) => {
      const [dx, dy] = k.split(',').map(Number)
      out.push([dx, dy])
    })
    return out
  }

  const run = (content: string) =>
    api.sendCmd(botId, { type: 'run_script', content }).catch((e) => alert('Gagal kirim script: ' + e))

  const luaHelpers =
    'local bot = getBot()\n' +
    'local function fgAt(dx, dy)\n' +
    '  local me = getLocal()\n' +
    '  if not me then return nil end\n' +
    '  local x = math.floor(me.posx / 32) + dx\n' +
    '  local y = math.floor(me.posy / 32) + dy\n' +
    '  if x < 0 or y < 0 then return nil end\n' +
    '  local t = getTile(x, y)\n' +
    '  return t and t.fg\n' +
    'end\n'

  const ptsLua = (pts: number[][]) =>
    'local pts = {' + pts.map((p) => '{' + p.join(',') + '}').join(',') + '}\n'

  const doPut = () => {
    const it = parseInt(putItem, 10)
    const pts = points()
    if (Number.isNaN(it)) { alert('Pilih item yang mau di-put dulu'); return }
    if (pts.length === 0) { alert('Pilih minimal 1 tile (kotak merah)'); return }
    run(
      luaHelpers + ptsLua(pts) +
      'for _, p in ipairs(pts) do\n' +
      '  if fgAt(p[1], p[2]) == 0 then\n' +
      '    bot:place(p[1], p[2], ' + it + ')\n' +
      '    sleep(200)\n' +
      '  end\n' +
      'end'
    )
  }

  const doBreak = () => {
    const pts = points()
    if (pts.length === 0) { alert('Pilih minimal 1 tile (kotak merah)'); return }
    const n = Math.min(200, Math.max(1, parseInt(hits, 10) || 1))
    const bi = parseInt(breakItem, 10)
    const want = Number.isNaN(bi) ? 0 : bi
    run(
      luaHelpers + ptsLua(pts) +
      'local want = ' + want + '\n' +
      'for _, p in ipairs(pts) do\n' +
      '  for i = 1, ' + n + ' do\n' +
      '    local v = fgAt(p[1], p[2])\n' +
      '    if v == nil or v == 0 or v == 6 or v == 8 then break end\n' +
      '    if want ~= 0 and v ~= want then break end\n' +
      '    bot:hit(p[1], p[2])\n' +
      '    sleep(200)\n' +
      '  end\n' +
      'end'
    )
  }

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-9 gap-0.5 w-fit mx-auto">
        {offsets.map((dy) =>
          offsets.map((dx) => {
            const center = dx === 0 && dy === 0
            const on = sel.has(dx + ',' + dy)
            const cls = center
              ? 'bg-primary'
              : on
              ? 'bg-red-500/80 border-red-400'
              : 'bg-muted hover:bg-accent'
            return (
              <button
                key={dx + ',' + dy}
                className={'h-6 w-6 rounded border border-border ' + cls}
                onClick={() => toggle(dx, dy)}
              />
            )
          })
        )}
      </div>
      <div className="text-[10px] text-muted-foreground text-center">
        Tengah = posisi bot. Dipilih: {sel.size} tile
      </div>
      <div className="flex gap-1">
        <Button size="sm" variant="outline" className="h-7 text-xs px-2" onClick={selectAll}>Semua</Button>
        <Button size="sm" variant="outline" className="h-7 text-xs px-2" onClick={() => setSel(new Set())}>Kosongkan</Button>
      </div>
      <div className="text-xs font-medium">Put Item</div>
      <ItemPicker placeholder="Cari item untuk di-put" value={putItem} onPick={setPutItem} />
      <Button size="sm" className="h-7 text-xs px-2 w-full" onClick={doPut}>Put</Button>
      <div className="text-xs font-medium">Break Item (opsional)</div>
      <ItemPicker placeholder="Cari item yang di-break" value={breakItem} onPick={setBreakItem} />
      <div className="flex gap-1">
        <Input className="h-7 text-xs w-16" placeholder="Hit x" value={hits} onChange={(e) => setHits(e.target.value)} />
        <Button size="sm" className="h-7 text-xs px-2 flex-1" onClick={doBreak}>Break</Button>
      </div>
      <Button size="sm" variant="outline" className="h-7 text-xs px-2 w-full" onClick={() => api.sendCmd(botId, { type: 'stop_script' }).catch(() => {})}>Stop</Button>
    </div>
  )
}

function usePersist<T>(key: string, init: T) {
  const [v, setV] = useState<T>(() => {
    try {
      const r = localStorage.getItem(key)
      return r === null ? init : (JSON.parse(r) as T)
    } catch {
      return init
    }
  })
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* abaikan */ }
  }, [key, v])
  return [v, setV] as const
}

function AutoPanel({ botId }: { botId: number }) {
  const k = 'mori.auto.' + botId + '.'
  const [mode, setMode] = usePersist(k + 'mode', 'both')
  const [item, setItem] = usePersist(k + 'item', '')
  const [sel, setSel] = usePersist<string[]>(k + 'sel', ['1,0'])
  const [delay, setDelay] = usePersist(k + 'delay', '200')
  const [rounds, setRounds] = usePersist(k + 'rounds', '0')
  const [chat, setChat] = useState('')
  const offs = [-2, -1, 0, 1, 2]
  const modes = [['put', 'Put Only'], ['break', 'Break Only'], ['both', 'Put & Break']]

  const toggle = (p: string) =>
    setSel((old) => (old.includes(p) ? old.filter((v) => v !== p) : [...old, p]))

      const start = () => {
    const parsed = parseInt(item, 10)
    const id = Number.isNaN(parsed) ? 0 : parsed
    if (sel.length === 0) { alert('Pilih minimal 1 tile'); return }
    if (mode !== 'break' && id === 0) { alert('Pilih item dulu'); return }
    const wait = Math.max(50, parseInt(delay, 10) || 200)
    const max = Math.max(0, parseInt(rounds, 10) || 0)
    
    // 1. MATIKAN SCRIPT LAMA DULU (Kunci anti-deadlock)
    api.sendCmd(botId, { type: 'stop_script' }).catch(() => {});

    const putTiles = sel.map((q) => q.split(',').map(Number))
    api.sendCmd(botId, {
      type: 'set_auto_put',
      tiles: mode === 'break' ? [] : putTiles,
      item: mode === 'break' ? 0 : id,
    }).catch(() => {})
    if (mode === 'put') return

    const lua = `-- @auto-restart
local pts = {${sel.map((p) => '{' + p + '}').join(',')}}
local id, wait, max = ${id}, ${wait}, ${max}
local doPut, doBreak = false, ${mode !== 'put'}

while true do
  local ok = pcall(function()
    local bot = getBot()
    local me = getLocal()
    
    -- JIKA BOT DISCONNECT, TUNGGU
    if not bot or not me then
      print("[Auto] Bot terputus / belum masuk world. Menunggu...")
      return
    end

    local round = 0
    while max == 0 or round < max do
      round = round + 1
      if round % 20 == 1 then
        print("[Auto] Round " .. round .. " berjalan...")
      end
      for _, p in ipairs(pts) do
        local dx, dy = p[1], p[2]
        if doPut and id ~= 0 then
          bot:place(dx, dy, id)
          sleep(wait)
        end
        if doBreak then
          bot:hit(dx, dy)
          sleep(wait)
        end
      end
    end
  end)
  
  if not ok then
    print("[Auto] Script error, restart...")
    break
  end
  
  sleep(1000)
end`

    // 2. BERI JEDA 100MS AGAR THREAD LAMA MATI, LALU JALANKAN SCRIPT BARU
    setTimeout(() => {
      api.sendCmd(botId, { type: 'run_script', content: lua }).catch(() => {})
    }, 100)
  }
  const halt = () => {
    api.sendCmd(botId, { type: 'stop_script' }).catch(() => {})
    // matikan juga auto put (item 0 = kosongkan daftar tile)
    api.sendCmd(botId, { type: 'set_auto_put', tiles: [], item: 0 }).catch(() => {})
  }

  const say = () => {
    const text = chat.trim()
    if (!text) return
    api.sendCmd(botId, { type: 'say', text }).catch(() => {})
    setChat('')
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-1">
        {modes.map(([m, name]) => (
          <Button key={m} size="sm" variant={mode === m ? 'default' : 'outline'} className="h-8 text-[11px] flex-1 px-1" onClick={() => setMode(m)}>{name}</Button>
        ))}
      </div>
      <ItemPicker placeholder={mode === 'break' ? 'Filter block (opsional)...' : 'Cari block...'} value={item} onPick={setItem} />
      <div className="grid grid-cols-5 gap-0.5 w-fit mx-auto">
        {offs.map((dy) =>
          offs.map((dx) => {
            const p = dx + ',' + dy
            const cls = dx === 0 && dy === 0 ? 'bg-primary' : sel.includes(p) ? 'bg-red-500' : 'bg-muted'
            return (
              <button key={p} disabled={dx === 0 && dy === 0} className={'h-7 w-7 rounded border border-border ' + cls} onClick={() => toggle(p)} />
            )
          })
        )}
      </div>
      <div className="flex gap-2 text-[11px] text-muted-foreground">
        <label className="flex-1">Delay (ms)
          <Input className="h-8 text-xs" inputMode="numeric" value={delay} onChange={(e) => setDelay(e.target.value)} />
        </label>
        <label className="flex-1">Ulang (0 = terus)
          <Input className="h-8 text-xs" inputMode="numeric" value={rounds} onChange={(e) => setRounds(e.target.value)} />
        </label>
      </div>
      <div className="flex gap-1">
        <Button size="sm" className="h-8 text-xs flex-1" onClick={start}>Start</Button>
        <Button size="sm" variant="outline" className="h-8 text-xs flex-1" onClick={halt}>Stop</Button>
      </div>
      <div className="flex gap-1">
        <Input className="h-8 text-xs" placeholder="Chat..." value={chat} onChange={(e) => setChat(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && say()} />
        <Button size="sm" className="h-8 text-xs px-3" onClick={say}>Send</Button>
      </div>
    </div>
  )
}

function ActionInput({ botId }: { botId: number }) {
  const [x, setX] = useState('')
  const [y, setY] = useState('')
  const [x2, setX2] = useState('')
  const [item, setItem] = useState('')
  const [times, setTimes] = useState('1')

  const send = (cmd: Parameters<typeof api.sendCmd>[1]) =>
    api.sendCmd(botId, cmd).catch(() => {})

  const num = (v: string) => parseInt(v, 10)

  const range = () => {
    const a = num(x)
    const ny = num(y)
    if (Number.isNaN(a) || Number.isNaN(ny)) return null
    const b = x2.trim() === '' ? a : num(x2)
    if (Number.isNaN(b)) return null
    return { y: ny, from: Math.min(a, b), to: Math.max(a, b) }
  }

  const runLua = (content: string) => send({ type: 'run_script', content })

  const doHit = () => {
    const r = range()
    if (!r) return
    const n = Math.max(1, num(times) || 1)
    runLua(
      'local bot = getBot()\n' +
      'for x = ' + r.from + ', ' + r.to + ' do\n' +
      '  for i = 1, ' + n + ' do\n' +
      '    local me = getLocal()\n    bot:hit(x - math.floor(me.posx / 32), ' + r.y + ' - math.floor(me.posy / 32))\n' +
      '    sleep(bot.place_delay)\n' +
      '  end\n' +
      'end'
    )
  }

  const doPlace = () => {
    const r = range()
    const it = num(item)
    if (!r || Number.isNaN(it)) return
    runLua(
      'local bot = getBot()\n' +
      'for x = ' + r.from + ', ' + r.to + ' do\n' +
      '  local me = getLocal()\n  bot:place(x - math.floor(me.posx / 32), ' + r.y + ' - math.floor(me.posy / 32), ' + it + ')\n' +
      '  sleep(bot.place_delay)\n' +
      'end'
    )
  }

  return (
    <div className="mb-2 space-y-1">
      <div className="flex gap-1">
        <Input className="h-7 text-xs w-14" placeholder="X" value={x} onChange={(e) => setX(e.target.value)} />
        <Input className="h-7 text-xs w-14" placeholder="Y" value={y} onChange={(e) => setY(e.target.value)} />
        <Input className="h-7 text-xs w-16" placeholder="s/d X" value={x2} onChange={(e) => setX2(e.target.value)} />
      </div>
      <div className="flex gap-1">
        <Input className="h-7 text-xs w-20" placeholder="Item ID" value={item} onChange={(e) => setItem(e.target.value)} />
        <Input className="h-7 text-xs w-14" placeholder="Hit x" value={times} onChange={(e) => setTimes(e.target.value)} />
      </div>
      <div className="flex gap-1">
        <Button size="sm" className="h-7 text-xs px-2" onClick={doHit}>Punch</Button>
        <Button size="sm" className="h-7 text-xs px-2" onClick={doPlace}>Place</Button>
        <Button size="sm" variant="outline" className="h-7 text-xs px-2" onClick={() => send({ type: 'stop_script' })}>Stop</Button>
      </div>
    </div>
  )
}

function WarpInput({ botId }: { botId: number }) {
  const [worldName, setWorldName] = useState('')
  const [doorId, setDoorId] = useState('')

  const doWarp = () => {
    const name = worldName.trim().toUpperCase()
    if (!name) return
    api.sendCmd(botId, { type: 'warp', name, id: doorId.trim() }).catch(() => {})
  }

  return (
    <div className="flex gap-1 mb-2">
      <Input
        className="h-7 text-xs uppercase"
        placeholder="World name"
        value={worldName}
        onChange={(e) => setWorldName(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && doWarp()}
      />
      <Input
        className="h-7 text-xs w-16"
        placeholder="Door"
        value={doorId}
        onChange={(e) => setDoorId(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && doWarp()}
      />
      <Button size="sm" className="h-7 text-xs px-2" onClick={doWarp}>
        Warp
      </Button>
    </div>
  )
}

function OverviewTab({ bot }: { bot: LiveBot }) {
  const players = [...bot.players.values()];
  const itemNames = useAtomValue(itemNamesAtom);
  const itemLabel = (id: number) => {
    const name = itemNames[String(id)];
    return name ? `${name} (${id})` : String(id);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* Left column: minimap + tiles + players */}
      <div className="flex flex-col gap-4">
        <Section label="Minimap" hint="click to walk · scroll to zoom">
          <Minimap bot={bot} />
        </Section>

        <Section label="Tiles in World">
          <TilesTable tiles={bot.tiles} itemLabel={itemLabel} />
        </Section>

        <Section label="Players in World">
          <DataTable
            columns={["Name", "Net ID", "Country"]}
            rows={players.map((p) => [p.name, String(p.net_id), p.country])}
            empty="No players"
          />
        </Section>
      </div>

      {/* Right column: account + inventory + objects */}
      <div className="flex flex-col gap-4">
        <Section label="Account">
          <div className="rounded border border-border bg-background p-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
            {[
              ["Level", bot.track_info?.level],
              ["Grow ID", bot.track_info?.grow_id],
              ["Awesomeness", bot.track_info?.awesomeness],
              [
                "Playtime",
                bot.track_info
                  ? `${Math.floor(bot.track_info.global_playtime / 3600)}h`
                  : null,
              ],
              [
                "Install Date",
                bot.track_info
                  ? new Date(
                      bot.track_info.install_date * 1000,
                    ).toLocaleDateString()
                  : null,
              ],
            ].map(([label, val]) => (
              <Fragment key={label}>
                <span className="text-muted-foreground">
                  {label}
                </span>
                <span className="text-foreground">
                  {val ?? "—"}
                </span>
              </Fragment>
            ))}
          </div>
          <button
            className="mt-2 w-full rounded border border-border bg-background px-2 py-1 text-xs hover:bg-accent"
            onClick={() => api.sendCmd(bot.id, { type: "accept_access" })}
          >
            Accept Access
          </button>
        </Section>

        <AutoCollectRangePanel
          botId={bot.id}
          collectRadiusTiles={bot.collect_radius_tiles}
          collectBlacklist={bot.collect_blacklist}
        />

        <Section label="Movement">
          <WarpInput botId={bot.id} />
          <ActionInput botId={bot.id} />
          <DPad botId={bot.id} />
        </Section>

        <Section label="Put & Break">
          <PatternPanel key={bot.id} botId={bot.id} posX={bot.pos_x} posY={bot.pos_y} />
          <AutoPanel key={bot.id} botId={bot.id} />
        </Section>

        <Section
          label="Inventory"
          hint={bot.inventory_slots > 0 ? `${bot.inventory.length} / ${bot.inventory_slots} slots` : undefined}
        >
          <InventoryTable
            botId={bot.id}
            inventory={bot.inventory}
            itemLabel={itemLabel}
          />
        </Section>

        <Section label="Floating Objects">
          <DataTable
            columns={["Item", "Amt", "Pos", "UID"]}
            rows={bot.objects.map((o) => [
              itemLabel(o.item_id),
              String(o.count),
              `${o.x.toFixed(1)},${o.y.toFixed(1)}`,
              String(o.uid),
            ])}
            empty="No objects"
          />
        </Section>
      </div>
    </div>
  );
}

// ── Overview: auto-collect range + blacklist ────────────────────────────────

/** 9×9 so Chebyshev distance from center runs 0..4 → clickable radius 1..5 (was 5×5 → max 3). */
const COLLECT_GRID = 9
const COLLECT_MID = (COLLECT_GRID - 1) / 2

function collectChebyshev(row: number, col: number) {
  return Math.max(Math.abs(row - COLLECT_MID), Math.abs(col - COLLECT_MID))
}

function collectRadiusFromCell(row: number, col: number) {
  return Math.min(5, Math.max(1, collectChebyshev(row, col) + 1))
}

function cellInsideCollectRadius(row: number, col: number, radiusTiles: number) {
  return collectChebyshev(row, col) < radiusTiles
}

function AutoCollectRangePanel({
  botId,
  collectRadiusTiles,
  collectBlacklist,
}: {
  botId: number
  collectRadiusTiles: number
  collectBlacklist: number[]
}) {
  const [collectRadius, setCollectRadius] = useState(collectRadiusTiles)
  const [blacklist, setBlacklist] = useState<number[]>(() => [...collectBlacklist])
  const [blacklistInput, setBlacklistInput] = useState('')
  const setBots = useSetAtom(botsAtom)
  const itemNames = useAtomValue(itemNamesAtom)

  useEffect(() => {
    setCollectRadius(collectRadiusTiles)
    setBlacklist([...collectBlacklist].sort((a, b) => a - b))
  }, [collectRadiusTiles, collectBlacklist.join(',')])

  const itemLabel = (id: number) => {
    const name = itemNames[String(id)]
    return name ? `${name} (${id})` : String(id)
  }

  async function sendCollectConfig(nextRadius: number, nextBlacklist: number[]) {
    const prevRadius = collectRadius
    const prevBlacklist = blacklist
    setCollectRadius(nextRadius)
    setBlacklist(nextBlacklist)
    setBots((m) => {
      const b = m.get(botId)
      if (!b) return m
      return new Map(m).set(botId, {
        ...b,
        collect_radius_tiles: nextRadius,
        collect_blacklist: [...nextBlacklist].sort((a, b) => a - b),
      })
    })
    try {
      await api.sendCmd(botId, {
        type: 'set_collect_config',
        radius_tiles: nextRadius,
        blacklist: nextBlacklist,
      })
    } catch {
      setCollectRadius(prevRadius)
      setBlacklist(prevBlacklist)
      setBots((m) => {
        const b = m.get(botId)
        if (!b) return m
        return new Map(m).set(botId, {
          ...b,
          collect_radius_tiles: prevRadius,
          collect_blacklist: [...prevBlacklist].sort((a, b) => a - b),
        })
      })
    }
  }

  function onCollectCellClick(row: number, col: number) {
    const next = collectRadiusFromCell(row, col)
    void sendCollectConfig(next, blacklist)
  }

  function addBlacklistId() {
    const id = parseInt(blacklistInput.trim(), 10)
    if (!Number.isFinite(id) || id < 0 || id > 65535) return
    if (blacklist.includes(id)) return
    const next = [...blacklist, id].sort((a, b) => a - b)
    setBlacklistInput('')
    void sendCollectConfig(collectRadius, next)
  }

  function removeBlacklistId(id: number) {
    const next = blacklist.filter((x) => x !== id)
    void sendCollectConfig(collectRadius, next)
  }

  return (
    <>
      <Section
        label="Auto-collect range"
        hint="square in tiles"
      >
        <div className="flex flex-col items-center gap-2 w-full">
          <div
            className="grid gap-0.5 w-fit shrink-0 p-1 rounded border border-border bg-muted/30"
            style={{ gridTemplateColumns: `repeat(${COLLECT_GRID}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: COLLECT_GRID * COLLECT_GRID }, (_, i) => {
              const row = Math.floor(i / COLLECT_GRID)
              const col = i % COLLECT_GRID
              const inRange = cellInsideCollectRadius(row, col, collectRadius)
              const isCenter = row === COLLECT_MID && col === COLLECT_MID
              return (
                <button
                  key={i}
                  type="button"
                  title={`Set radius ${collectRadiusFromCell(row, col)}`}
                  onClick={() => onCollectCellClick(row, col)}
                  className={cn(
                    'w-6 h-6 rounded-sm border text-[9px] font-medium transition-colors',
                    inRange
                      ? 'bg-primary/35 border-primary/50 text-foreground'
                      : 'bg-background/80 border-border text-muted-foreground',
                    isCenter && 'ring-1 ring-primary ring-inset',
                  )}
                >
                  {isCenter ? '●' : ''}
                </button>
              )
            })}
          </div>
          <p className="text-xs text-muted-foreground text-center">
            Radius: <span className="text-foreground font-medium tabular-nums">{collectRadius}</span> tile{collectRadius === 1 ? '' : 's'}
          </p>
        </div>
      </Section>
      <Section label="Do not auto-collect" hint="item IDs">
        <div className="flex gap-2">
          <Input
            type="number"
            min={0}
            max={65535}
            placeholder="Item ID"
            value={blacklistInput}
            onChange={(e) => setBlacklistInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addBlacklistId()}
            className="h-7 text-xs"
          />
          <Button size="sm" variant="secondary" className="text-xs shrink-0 h-7" type="button" onClick={addBlacklistId}>
            Add
          </Button>
        </div>
        <ul className="max-h-32 overflow-y-auto rounded border border-border bg-background divide-y divide-border text-xs">
          {blacklist.length === 0 ? (
            <li className="px-2 py-2 text-muted-foreground text-center">No blacklisted items</li>
          ) : (
            blacklist.map((id) => (
              <li key={id} className="flex items-center justify-between gap-2 px-2 py-1.5">
                <span className="truncate">{itemLabel(id)}</span>
                <button
                  type="button"
                  onClick={() => removeBlacklistId(id)}
                  className="shrink-0 text-muted-foreground hover:text-destructive text-[10px] uppercase tracking-wide"
                >
                  Remove
                </button>
              </li>
            ))
          )}
        </ul>
      </Section>
    </>
  )
}

// ── Console tab ─────────────────────────────────────────────────────────────

function ConsoleTab({ lines, botId }: { lines: string[]; botId: number }) {
  const [chat, setChat] = useState("");

  const sendChat = () => {
    const t = chat.trim();
    if (!t) return;
    api.sendCmd(botId, { type: "say", text: t }).catch(() => {});
    setChat("");
  };

  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [lines]);

  return (
    <>
    <ScrollArea className="flex-1 min-h-0 rounded border border-border bg-background p-3 font-mono text-[12px] leading-relaxed">
      {lines.length === 0 ? (
        <span className="text-muted-foreground">No output yet.</span>
      ) : (
        lines.map((line, i) => (
          <div
            key={i}
            className="whitespace-pre-wrap break-all"
            dangerouslySetInnerHTML={{ __html: parseGTColors(line) }}
          />
        ))
      )}
      <div ref={bottomRef} />
    </ScrollArea>
    <div className="flex gap-1 mt-2">
      <Input
        className="h-8 text-xs"
        placeholder="Chat..."
        value={chat}
        onChange={(e) => setChat(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && sendChat()}
      />
      <Button size="sm" className="h-8 text-xs px-3" onClick={sendChat}>
        Send
      </Button>
    </div>
    </>
  );
}

// ── Script tab ──────────────────────────────────────────────────────────────

function ScriptTab({ botId }: { botId: number }) {
  const [script, setScript] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    const saved = localStorage.getItem(`bot_script_${botId}`);
    setScript(saved ?? "");
  }, [botId]);

  async function run() {
    try {
      await api.sendCmd(botId, { type: "run_script", content: script });
      localStorage.setItem(`bot_script_${botId}`, script);
      setStatus("Running…");
    } catch {
      setStatus("Error");
    }
  }

  async function stop() {
    try {
      await api.sendCmd(botId, { type: "stop_script" });
      setStatus("Stopped");
    } catch {
      setStatus("Error");
    }
  }

  return (
    <>
      <textarea
        value={script}
        onChange={(e) => setScript(e.target.value)}
        spellCheck={false}
        className="flex-1 font-mono text-[13px] bg-background border border-border rounded p-3 text-foreground resize-none outline-none leading-relaxed focus:border-ring transition-colors"
        placeholder={'-- Lua script\nbot:warp("START")\nsleep(500)'}
      />
      <div className="shrink-0 flex items-center gap-2">
        <Button size="sm" variant="default" className="text-xs" onClick={run}>
          Run
        </Button>
        <Button
          size="sm"
          variant="destructive"
          className="text-xs"
          onClick={stop}
        >
          Stop
        </Button>
        {status && (
          <span className="text-xs text-muted-foreground">{status}</span>
        )}
      </div>
    </>
  );
}

// ── Config tab ──────────────────────────────────────────────────────────────

function ConfigTab({
  botId,
  delays,
  autoCollect,
  autoReconnect,
}: {
  botId: number;
  delays: {
    place_ms: number;
    walk_ms: number;
    twofa_secs: number;
    server_overload_secs: number;
    too_many_logins_secs: number;
    maintenance_secs: number;
  };
  autoCollect: boolean;
  autoReconnect: boolean;
}) {
  const [placeMs, setPlaceMs] = useState(String(delays.place_ms));
  const [walkMs, setWalkMs] = useState(String(delays.walk_ms));
  const [twofaSecs, setTwofaSecs] = useState(String(delays.twofa_secs));
  const [serverOverloadSecs, setServerOverloadSecs] = useState(
    String(delays.server_overload_secs),
  );
  const [tooManyLoginsSecs, setTooManyLoginsSecs] = useState(
    String(delays.too_many_logins_secs),
  );
  const [maintenanceSecs, setMaintenanceSecs] = useState(
    String(delays.maintenance_secs),
  );
  const [status, setStatus] = useState("");
  const setBots = useSetAtom(botsAtom);

  // sync when bot prop changes
  useEffect(() => {
    setPlaceMs(String(delays.place_ms));
    setWalkMs(String(delays.walk_ms));
    setTwofaSecs(String(delays.twofa_secs));
    setServerOverloadSecs(String(delays.server_overload_secs));
    setTooManyLoginsSecs(String(delays.too_many_logins_secs));
    setMaintenanceSecs(String(delays.maintenance_secs));
  }, [
    delays.place_ms,
    delays.walk_ms,
    delays.twofa_secs,
    delays.server_overload_secs,
    delays.too_many_logins_secs,
    delays.maintenance_secs,
  ]);

  async function save() {
    const newDelays = {
      place_ms: parseInt(placeMs, 10),
      walk_ms: parseInt(walkMs, 10),
      twofa_secs: parseInt(twofaSecs, 10),
      server_overload_secs: parseInt(serverOverloadSecs, 10),
      too_many_logins_secs: parseInt(tooManyLoginsSecs, 10),
      maintenance_secs: parseInt(maintenanceSecs, 10),
    };
    try {
      await api.sendCmd(botId, { type: "set_delays", ...newDelays });
      setBots((m) => {
        const bot = m.get(botId);
        if (!bot) return m;
        return new Map(m).set(botId, { ...bot, delays: newDelays });
      });
      setStatus("Saved");
      setTimeout(() => setStatus(""), 2000);
    } catch {
      setStatus("Error");
    }
  }

  return (
    <div className="max-w-xs flex flex-col gap-4">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        Action Delays (ms)
      </p>
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">
            Place / Punch (ms)
          </span>
          <Input
            type="number"
            min={0}
            step={50}
            value={placeMs}
            onChange={(e) => setPlaceMs(e.target.value)}
            className="h-7 text-xs"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">
            Walk / Pathfind (ms)
          </span>
          <Input
            type="number"
            min={0}
            step={50}
            value={walkMs}
            onChange={(e) => setWalkMs(e.target.value)}
            className="h-7 text-xs"
          />
        </label>
      </div>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        Pending Retry Delays (s)
      </p>
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">
            2FA / Account Protection (s)
          </span>
          <Input
            type="number"
            min={1}
            step={1}
            value={twofaSecs}
            onChange={(e) => setTwofaSecs(e.target.value)}
            className="h-7 text-xs"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">
            Server Overloaded (s)
          </span>
          <Input
            type="number"
            min={1}
            step={1}
            value={serverOverloadSecs}
            onChange={(e) => setServerOverloadSecs(e.target.value)}
            className="h-7 text-xs"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">
            Too Many Logins (s)
          </span>
          <Input
            type="number"
            min={1}
            step={1}
            value={tooManyLoginsSecs}
            onChange={(e) => setTooManyLoginsSecs(e.target.value)}
            className="h-7 text-xs"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">
            Maintenance (s)
          </span>
          <Input
            type="number"
            min={1}
            step={1}
            value={maintenanceSecs}
            onChange={(e) => setMaintenanceSecs(e.target.value)}
            className="h-7 text-xs"
          />
        </label>
      </div>
      <div className="flex items-center gap-2">
        <Button size="sm" className="text-xs" onClick={save}>
          Save
        </Button>
        {status && (
          <span className="text-xs text-muted-foreground">{status}</span>
        )}
      </div>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        Behaviour
      </p>
      <label className="flex items-center gap-2 cursor-pointer">
        <Switch
          size="sm"
          checked={autoCollect}
          onCheckedChange={(enabled) => {
            setBots((m) => {
              const bot = m.get(botId);
              if (!bot) return m;
              return new Map(m).set(botId, { ...bot, auto_collect: enabled });
            });
            api
              .sendCmd(botId, { type: "set_auto_collect", enabled })
              .catch(() => {
                setBots((m) => {
                  const bot = m.get(botId);
                  if (!bot) return m;
                  return new Map(m).set(botId, {
                    ...bot,
                    auto_collect: !enabled,
                  });
                });
              });
          }}
        />
        <span className="text-xs text-muted-foreground">
          Auto-collect dropped items
        </span>
      </label>
      <label className="flex items-center gap-2 cursor-pointer">
        <Switch
          size="sm"
          checked={autoReconnect}
          onCheckedChange={(enabled) => {
            setBots((m) => {
              const bot = m.get(botId);
              if (!bot) return m;
              return new Map(m).set(botId, { ...bot, auto_reconnect: enabled });
            });
            api
              .sendCmd(botId, { type: "set_auto_reconnect", enabled })
              .catch(() => {
                setBots((m) => {
                  const bot = m.get(botId);
                  if (!bot) return m;
                  return new Map(m).set(botId, {
                    ...bot,
                    auto_reconnect: !enabled,
                  });
                });
              });
          }}
        />
        <span className="text-xs text-muted-foreground">
          Auto-reconnect on disconnect
        </span>
      </label>
    </div>
  );
}

// ── Shared helpers ──────────────────────────────────────────────────────────

function Section({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
        {hint && (
          <span className="font-normal normal-case tracking-normal text-muted-foreground/50 ml-1">
            — {hint}
          </span>
        )}
      </p>
      {children}
    </div>
  );
}

function DataTable({
  columns,
  rows,
  empty,
  maxH = "max-h-40",
}: {
  columns: string[];
  rows: string[][];
  empty: string;
  maxH?: string;
}) {
  return (
    <ScrollArea className={cn("rounded border border-border", maxH)}>
      <Table className="text-xs">
        <TableHeader className="sticky top-0 bg-card">
          <TableRow className="border-b border-border">
            {columns.map((c) => (
              <TableHead key={c}>{c}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={columns.length}
                className="py-2 text-center text-muted-foreground"
              >
                {empty}
              </TableCell>
            </TableRow>
          ) : (
            rows.map((row, i) => (
              <TableRow key={i}>
                {row.map((cell, j) => (
                  <TableCell key={j}>{cell}</TableCell>
                ))}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </ScrollArea>
  );
}

function InventoryTable({
  botId,
  inventory,
  itemLabel,
}: {
  botId: number;
  inventory: import("@/lib/api").InventoryItem[];
  itemLabel: (id: number) => string;
}) {
  async function cmd(type: string, item_id: number, count?: number) {
    await api.sendCmd(botId, {
      type,
      item_id,
      ...(count !== undefined ? { count } : {}),
    } as never);
  }

  return (
    <ScrollArea className="max-h-72 rounded border border-border">
      <Table className="text-xs">
        <TableHeader className="sticky top-0 bg-card">
          <TableRow className="border-b border-border">
            <TableHead>Item</TableHead>
            <TableHead>Amt</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {inventory.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={3}
                className="py-2 text-center text-muted-foreground"
              >
                Empty
              </TableCell>
            </TableRow>
          ) : (
            [...inventory]
              .sort((a, b) => b.amount - a.amount)
              .map((i) => (
                <TableRow key={i.item_id}>
                  <TableCell>
                    {i.is_active && (
                      <span className="text-primary mr-1">●</span>
                    )}
                    {itemLabel(i.item_id)}
                  </TableCell>
                  <TableCell>{i.amount}</TableCell>
                  <TableCell className="px-2 py-1">
                    <div className="flex gap-1 flex-wrap">
                      {i.action_type === 20 &&
                        (i.is_active ? (
                          <Btn
                            onClick={() => cmd("unwear", i.item_id)}
                            variant="active"
                          >
                            Unwear
                          </Btn>
                        ) : (
                          <Btn onClick={() => cmd("wear", i.item_id)}>Wear</Btn>
                        ))}
                      <Btn onClick={() => cmd("drop", i.item_id, 1)}>Drop</Btn>
                      <Btn onClick={() => cmd("drop", i.item_id, i.amount)}>
                        Drop All
                      </Btn>
                      <Btn
                        onClick={() => cmd("trash", i.item_id, 1)}
                        variant="danger"
                      >
                        Trash
                      </Btn>
                    </div>
                  </TableCell>
                </TableRow>
              ))
          )}
        </TableBody>
      </Table>
    </ScrollArea>
  );
}

function TilesTable({
  tiles,
  itemLabel,
}: {
  tiles: { fg: number; bg: number; flags: number; tile_type: unknown }[];
  itemLabel: (id: number) => string;
}) {
  const counts = new Map<number, number>();
  for (const t of tiles) {
    if (t.fg !== 0) counts.set(t.fg, (counts.get(t.fg) ?? 0) + 1);
  }
  const rows = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id, count]) => [itemLabel(id), count.toLocaleString()]);
  return <DataTable columns={["Tile", "Count"]} rows={rows} empty="No tiles" />;
}

function DPad({ botId }: { botId: number }) {
  const move = (x: number, y: number) =>
    api.sendCmd(botId, { type: "move", x, y }).catch(() => {});

  return (
    <div className="grid grid-cols-3 gap-1 w-fit mx-auto">
      <div />
      <button
        onClick={() => move(0, -1)}
        className="flex items-center justify-center w-8 h-8 rounded bg-secondary hover:bg-secondary/80 text-secondary-foreground transition-colors"
      >
        <ChevronUp className="w-4 h-4" />
      </button>
      <div />
      <button
        onClick={() => move(-1, 0)}
        className="flex items-center justify-center w-8 h-8 rounded bg-secondary hover:bg-secondary/80 text-secondary-foreground transition-colors"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
      <button
        onClick={() => move(0, 1)}
        className="flex items-center justify-center w-8 h-8 rounded bg-secondary hover:bg-secondary/80 text-secondary-foreground transition-colors"
      >
        <ChevronDown className="w-4 h-4" />
      </button>
      <button
        onClick={() => move(1, 0)}
        className="flex items-center justify-center w-8 h-8 rounded bg-secondary hover:bg-secondary/80 text-secondary-foreground transition-colors"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
}

function Btn({
  onClick,
  variant = "default",
  children,
}: {
  onClick: () => void;
  variant?: "default" | "active" | "danger";
  children: ReactNode;
}) {
  const cls = {
    default: "bg-secondary hover:bg-secondary/80 text-secondary-foreground",
    active: "bg-primary/20 hover:bg-primary/30 text-primary",
    danger: "bg-destructive/20 hover:bg-destructive/30 text-destructive",
  }[variant];
  return (
    <button
      onClick={onClick}
      className={cn("px-1.5 py-0.5 rounded text-[10px] transition-colors", cls)}
    >
      {children}
    </button>
  );
}
