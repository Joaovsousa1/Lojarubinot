import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react'
import { Plus, Pencil, Trash2, Star, Shield, Zap, Crown, Copy, Search, Megaphone, Check, X, DollarSign, LayoutGrid, List, Mail } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { formatCurrency, formatNumber, formatDate, VOCATION_COLORS, VOCATION_OUTFIT, VOCATION_BG, STATUS_COLORS } from '../../utils/helpers'
import { OUTFITS_DATABASE, CUSTOM_OUTFIT_NAMES } from '../../data/outfitsDatabase'
import { MOUNTS_DATABASE, CUSTOM_MOUNT_NAMES } from '../../data/mountsDatabase'
import Modal from '../UI/Modal'
import AccountForm from './AccountForm'
import LoyaltyModule from './LoyaltyModule'

const OUTFIT_URL = Object.fromEntries(OUTFITS_DATABASE.map(o => [o.name, o.imageUrl]))
const MOUNT_URL  = Object.fromEntries(
  MOUNTS_DATABASE.filter((m, i, a) => a.findIndex(x => x.name === m.name) === i).map(m => [m.name, m.imageUrl])
)

const VOCATIONS = ['Knight', 'Paladin', 'Sorcerer', 'Druid', 'Monk']
const STATUSES  = ['disponível', 'reservada', 'em negociação', 'vendida']

const LOYALTY_TIERS = [70,56,42,30,21,15,9,6,3,1]
function getLoyaltyBonus(pts) {
  const p = pts ?? 0
  for (let i = 0; i < LOYALTY_TIERS.length; i++) {
    if (p >= LOYALTY_TIERS[i]) return LOYALTY_TIERS.length - i
  }
  return 0
}

function getExclusives(acc) {
  const outfits = (acc.outfits ?? []).filter(n => CUSTOM_OUTFIT_NAMES.has(n))
  const mounts  = (acc.mounts  ?? []).filter(n => CUSTOM_MOUNT_NAMES.has(n))
  return { outfits, mounts, all: [...outfits, ...mounts] }
}

function VocBadge({ vocation }) {
  const color = VOCATION_COLORS[vocation] ?? '#6b7280'
  return (
    <span className="px-2 py-0.5 rounded-full text-xs font-bold"
      style={{ backgroundColor: color + '22', color }}>
      {vocation}
    </span>
  )
}

function StatusBadge({ status }) {
  const c = STATUS_COLORS[status] ?? { bg: '#374151', text: '#9ca3af' }
  return (
    <span className="px-2 py-0.5 rounded-full text-xs font-semibold"
      style={{ backgroundColor: c.bg, color: c.text }}>
      {status}
    </span>
  )
}

function StatChip({ label, value, color }) {
  if (!value) return null
  return (
    <div className="flex flex-col items-center px-2 py-1.5 rounded-lg"
      style={{ backgroundColor: '#1a1025', border: '1px solid #3a3050', minWidth: 52 }}>
      <span className="text-[10px] text-gray-500 leading-none mb-0.5">{label}</span>
      <span className="text-xs font-bold leading-none" style={{ color: color ?? '#fff' }}>{formatNumber(value)}</span>
    </div>
  )
}

function SkillRow({ skills = {} }) {
  const voc = [
    { key: 'ml',        label: 'ML',    color: '#a855f7' },
    { key: 'sword',     label: 'Spd',   color: '#60a5fa' },
    { key: 'axe',       label: 'Axe',   color: '#60a5fa' },
    { key: 'dist',      label: 'Dist',  color: '#34d399' },
    { key: 'fist',      label: 'Fist',  color: '#34d399' },
    { key: 'club',      label: 'Club',  color: '#60a5fa' },
    { key: 'shielding', label: 'Shld',  color: '#fbbf24' },
  ].filter(s => skills[s.key] >= 80)

  if (voc.length === 0) return null

  return (
    <div className="flex flex-wrap gap-1">
      {voc.map(({ key, label, color }) => (
        <div key={key} className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px]"
          style={{ backgroundColor: '#1a1025', border: '1px solid #3a3050' }}>
          <span className="text-gray-500">{label}</span>
          <span className="font-bold" style={{ color }}>{skills[key]}</span>
        </div>
      ))}
    </div>
  )
}

function fmt(n) { return (n ?? 0).toLocaleString('pt-BR') }

function generateSalesText(acc) {
  const L = []
  const add = (s = '') => L.push(s)

  const skills = acc.skills ?? {}

  // ── Cabeçalho ──────────────────────────────────────────────────────────────
  add(`💥 Level ${acc.level}`)

  const loyaltyBonus = getLoyaltyBonus(acc.loyaltySkill)
  const loyaltyStr   = loyaltyBonus > 0 ? ` +${loyaltyBonus} skill` : ''

  // Skills abaixo de 80 costumam ser incidentais (fora da vocação do char) e viram ruído no anuncio
  const mlShown = skills.ml >= 80
  if (mlShown) {
    add(`✨ Magic Level ${skills.ml}${loyaltyStr}`)
  }

  const combatSkills = [
    skills.sword >= 80 && `Sword ${skills.sword}`,
    skills.axe   >= 80 && `Axe ${skills.axe}`,
    skills.club  >= 80 && `Club ${skills.club}`,
    skills.dist  >= 80 && `Dist ${skills.dist}`,
    skills.fist  >= 80 && `Fist ${skills.fist}`,
  ].filter(Boolean)

  if (combatSkills.length) {
    const loy = !mlShown ? loyaltyStr : ''
    add(`⚔️  ${combatSkills.join(' | ')}${loy}`)
  } else if (!mlShown && loyaltyBonus > 0) {
    add(`✨ Loyalty +${loyaltyBonus} skill`)
  }

  if (skills.shielding >= 80) add(`🛡️ Shielding ${skills.shielding}`)

  if (acc.vipDays > 0) {
    add(`⏳ ${fmt(acc.vipDays)} dias de VIP`)
  }

  add()
  if (acc.server) add(`🌍 Servidor: ${acc.server}`)
  if (acc.vocation) add(`⚔️  Vocação: ${acc.vocation}`)
  if (acc.charName) add(`👤 Personagem: ${acc.charName}`)
  add()

  // ── Set / Itens notáveis ────────────────────────────────────────────────────
  if (acc.notableItems?.length) {
    add('🎒 Set e itens que acompanham a ACC:')
    acc.notableItems.forEach(it => add(`🩸 ${it}`))
    add()
  }

  // ── Outfits e montarias ─────────────────────────────────────────────────────
  if (acc.outfits?.length) {
    add(`👕 Outfits (${acc.outfits.length}): ${acc.outfits.join(', ')}`)
  }
  if (acc.mounts?.length) {
    add(`🐴 Montarias (${acc.mounts.length}): ${acc.mounts.join(', ')}`)
  }
  if (acc.auras?.length) {
    add(`🔮 Auras: ${acc.auras.join(', ')}`)
  }
  const exclusives = getExclusives(acc)
  if (exclusives.all.length) {
    add(`🌟 Exclusivos: ${exclusives.all.join(', ')}`)
  }
  if (acc.outfits?.length || acc.mounts?.length || acc.auras?.length || exclusives.all.length) add()

  // ── Diferenciais (campo Observações → texto livre do usuário) ───────────────
  if (acc.notes) {
    add('🌟 Diferenciais do char:')
    add()
    acc.notes.split('\n').forEach(line => add(line))
    add()
  }

  // ── Progresso ───────────────────────────────────────────────────────────────
  const hasProgress = acc.charmPoints > 0 || acc.bosstiaryPoints > 0 || acc.huntingTaskPoints > 0
  if (hasProgress) {
    if (acc.charmPoints       > 0) add(`🧠 ${fmt(acc.charmPoints)} Charm Points`)
    if (acc.bosstiaryPoints   > 0) add(`⚔️  ${fmt(acc.bosstiaryPoints)} Boss Points`)
    if (acc.huntingTaskPoints > 0) add(`🏆 ${fmt(acc.huntingTaskPoints)} Hunting Task Points`)
    add()
  }

  // ── Battle Pass ─────────────────────────────────────────────────────────────
  const passes = (acc.battlePass ?? []).filter(bp => bp.points > 0 || bp.deluxe)
  if (passes.length) {
    add(`🎟️ Passe de Batalha: ${passes.map(bp => `S${bp.season} ${bp.deluxe ? 'Deluxe' : 'Grátis'} (${fmt(bp.points)} pts)`).join(' · ')}`)
    add()
  }

  // ── Preço e contato ─────────────────────────────────────────────────────────
  add(`💰 Valor: R$ ${(acc.sellPrice ?? 0).toFixed(2).replace('.', ',')}`)
  add()
  add('📩 Entre em contato para mais informações!')
  add()
  add('━━━━━━━━━━━━━━━━━━━━━━')
  add('🌐 MinhaLojaRubinot')

  return L.join('\n')
}

const QUICK_EMOJIS = [
  '💥','✨','⏳','🌍','⚔️','🎒','🩸','👕','🐴','🌟',
  '🧠','🏆','💰','📩','🎯','🧿','📜','🎄','🔆','💸',
  '🛡️','🚀','🎟️','🏠','📦','🗡️','🔥','💎','⭐','🎮',
]

function SalesTextModal({ acc, onClose }) {
  const [text, setText] = useState(() => generateSalesText(acc))
  const [copied, setCopied] = useState(false)
  const taRef = useRef(null)

  useEffect(() => {
    const fn = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', fn)
    return () => window.removeEventListener('keydown', fn)
  }, [onClose])

  const insertEmoji = (emoji) => {
    const ta = taRef.current
    if (!ta) { setText(t => t + emoji); return }
    const start = ta.selectionStart ?? text.length
    const end   = ta.selectionEnd   ?? text.length
    const next  = text.slice(0, start) + emoji + text.slice(end)
    setText(next)
    setTimeout(() => {
      ta.selectionStart = ta.selectionEnd = start + emoji.length
      ta.focus()
    }, 0)
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    })
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 16, backgroundColor: 'rgba(0,0,0,0.75)',
    }}>
      <div style={{
        width: '100%', maxWidth: 720, height: '90vh',
        backgroundColor: '#1c1530',
        border: '1px solid #7c3aed',
        borderRadius: 20,
        display: 'flex', flexDirection: 'column',
        boxShadow: '0 0 60px #3b076488',
      }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 20px', borderBottom: '1px solid #3a3050', flexShrink: 0 }}>
          <span style={{ fontWeight: 700, fontSize: 14, color: '#c084fc' }}>
            📣 Texto de Anúncio — {acc.charName || `${acc.vocation} Lv${acc.level}`}
          </span>
          <button onClick={onClose}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6b7280', padding: 4, lineHeight: 1 }}
          ><X size={18} /></button>
        </div>

        {/* Emoji bar */}
        <div style={{ padding: '8px 16px', borderBottom: '1px solid #3a3050', flexShrink: 0, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 3 }}>
          <span style={{ fontSize: 10, color: '#6b7280', marginRight: 4, whiteSpace: 'nowrap' }}>Inserir emoji:</span>
          {QUICK_EMOJIS.map(e => (
            <button key={e} onClick={() => insertEmoji(e)}
              title={`Inserir ${e}`}
              style={{
                background: 'none', border: '1px solid #3a3050', borderRadius: 6,
                cursor: 'pointer', fontSize: 15, padding: '2px 5px', lineHeight: 1.3,
                transition: 'border-color 0.15s',
              }}
            >{e}</button>
          ))}
        </div>

        {/* Editable textarea */}
        <textarea
          ref={taRef}
          value={text}
          onChange={e => setText(e.target.value)}
          style={{
            flex: 1, resize: 'none', padding: '20px 24px',
            backgroundColor: '#0e0919', color: '#e5e7eb',
            fontSize: 14, lineHeight: 1.85, fontFamily: 'monospace',
            border: 'none', outline: 'none', overflowY: 'auto',
            minHeight: 0,
          }}
        />

        {/* Footer */}
        <div style={{ padding: '12px 20px', borderTop: '1px solid #3a3050', display: 'flex', gap: 10, flexShrink: 0 }}>
          <button onClick={handleCopy}
            style={{
              flex: 1, padding: '9px 0', borderRadius: 10, fontWeight: 600, fontSize: 13,
              cursor: 'pointer', border: 'none',
              backgroundColor: copied ? '#14532d' : '#7c3aed',
              color: copied ? '#4ade80' : '#fff',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
            }}
          >
            {copied ? <><Check size={14} /> Copiado!</> : <><Copy size={14} /> Copiar texto</>}
          </button>
          <button onClick={onClose}
            style={{
              padding: '9px 20px', borderRadius: 10, fontSize: 13, cursor: 'pointer',
              backgroundColor: '#1a1025', border: '1px solid #3a3050', color: '#9ca3af',
            }}
          >Fechar</button>
        </div>
      </div>
    </div>
  )
}

function SellModal({ acc, onClose, onConfirm }) {
  const [price, setPrice] = useState(acc.sellPrice > 0 ? String(acc.sellPrice) : '')

  useEffect(() => {
    const fn = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', fn)
    return () => window.removeEventListener('keydown', fn)
  }, [onClose])

  const handleConfirm = () => {
    const val = parseFloat(price)
    if (!val || val <= 0) return
    onConfirm(val)
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 16, backgroundColor: 'rgba(0,0,0,0.75)',
    }}>
      <div style={{
        width: '100%', maxWidth: 380,
        backgroundColor: '#1c1530',
        border: '1px solid #16a34a',
        borderRadius: 20, padding: 28,
        boxShadow: '0 0 60px #14532d88',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <span style={{ fontWeight: 700, fontSize: 15, color: '#4ade80' }}>
            ✅ Marcar como vendida
          </span>
          <button onClick={onClose}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6b7280', padding: 4 }}
          ><X size={18} /></button>
        </div>

        <div style={{ marginBottom: 6, fontSize: 13, color: '#9ca3af' }}>
          {acc.charName || `${acc.vocation} Lv${acc.level}`}
        </div>

        <div style={{ marginBottom: 20 }}>
          <label style={{ display: 'block', fontSize: 12, color: '#9ca3af', marginBottom: 8 }}>
            Preço final de venda (R$)
          </label>
          <input
            type="number" step="0.01" min="0" autoFocus
            value={price}
            onChange={e => setPrice(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleConfirm()}
            placeholder="Ex: 2500.00"
            style={{
              width: '100%', padding: '11px 14px', borderRadius: 10,
              backgroundColor: '#0e0919', border: '1px solid #3a3050',
              color: '#fff', fontSize: 15, outline: 'none', boxSizing: 'border-box',
            }}
          />
          {acc.buyPrice > 0 && parseFloat(price) > 0 && (
            <div style={{ marginTop: 8, fontSize: 13, color: parseFloat(price) >= acc.buyPrice ? '#4ade80' : '#f87171' }}>
              Lucro: R$ {(parseFloat(price) - acc.buyPrice).toFixed(2)}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={handleConfirm}
            disabled={!parseFloat(price)}
            style={{
              flex: 1, padding: '11px 0', borderRadius: 10, border: 'none',
              backgroundColor: parseFloat(price) > 0 ? '#16a34a' : '#1a1025',
              color: parseFloat(price) > 0 ? '#fff' : '#4b5563',
              fontWeight: 700, fontSize: 14, cursor: parseFloat(price) > 0 ? 'pointer' : 'not-allowed',
            }}
          >Confirmar venda</button>
          <button onClick={onClose}
            style={{
              padding: '11px 18px', borderRadius: 10, fontSize: 14, cursor: 'pointer',
              backgroundColor: '#1a1025', border: '1px solid #3a3050', color: '#9ca3af',
            }}
          >Cancelar</button>
        </div>
      </div>
    </div>
  )
}

function AccountCard({ acc, onEdit, onDelete, onClone, onAnnounce, onSell }) {
  const [outfitIdx, setOutfitIdx] = useState(0)
  const [pickerOpen, setPickerOpen] = useState(false)
  const profit = acc.sellPrice - acc.buyPrice
  const bg = VOCATION_BG[acc.vocation] ?? 'linear-gradient(135deg, #1a1025 0%, #3b0764 100%)'
  const vColor = VOCATION_COLORS[acc.vocation] ?? '#6b7280'

  const hasSkills = acc.skills && Object.values(acc.skills).some(v => v > 0)
  const passes = (acc.battlePass ?? []).filter(bp => bp.points > 0 || bp.deluxe)
  const hasProgress = acc.charmPoints || acc.bosstiaryPoints || acc.huntingTaskPoints || acc.vipDays || acc.loyaltySkill || passes.length
  const exclusives = getExclusives(acc)

  // Outfits com imagem disponível
  const outfitNames = acc.outfits ?? []
  const outfitsWithUrl = outfitNames
    .map(name => ({ name, url: OUTFIT_URL[name] }))
    .filter(o => o.url)

  const selected = outfitsWithUrl[outfitIdx] ?? null
  const displayUrl = selected?.url ?? VOCATION_OUTFIT[acc.vocation]
  const displayName = selected?.name ?? acc.vocation

  return (
    <div className="rounded-xl overflow-hidden flex flex-col transition-shadow duration-200"
      style={{
        backgroundColor: '#2a2035',
        border: `1px solid ${vColor}44`,
        boxShadow: `0 4px 24px ${vColor}11`,
      }}>

      {/* Header */}
      {acc.screenshot
        ? <img src={acc.screenshot} alt="char" className="w-full h-36 object-cover" />
        : (
          <div className="relative">
            {/* Outfit display */}
            <div
              className="h-36 flex items-center justify-center relative overflow-hidden"
              style={{ background: bg, cursor: outfitsWithUrl.length > 0 ? 'pointer' : 'default' }}
              onClick={() => outfitsWithUrl.length > 0 && setPickerOpen(o => !o)}
              title={outfitsWithUrl.length > 0 ? 'Clique para selecionar outfit' : undefined}
            >
              <div className="absolute inset-0 opacity-10"
                style={{ backgroundImage: 'radial-gradient(circle at 70% 40%, #ffffff 0%, transparent 60%)' }} />
              {displayUrl && (
                <img src={displayUrl} alt={displayName}
                  className="h-28 w-auto relative z-10"
                  style={{ imageRendering: 'pixelated' }}
                  onError={e => { e.currentTarget.style.display = 'none' }} />
              )}
              <span className="absolute top-2 left-2 text-xs font-bold px-2 py-0.5 rounded-full"
                style={{ backgroundColor: '#00000066', color: vColor }}>
                Lv {acc.level}
              </span>
              {outfitsWithUrl.length > 0 && (
                <span className="absolute top-2 right-2 text-[10px] px-1.5 py-0.5 rounded-full"
                  style={{ backgroundColor: '#00000066', color: '#ffffff99' }}>
                  {displayName}
                </span>
              )}
              {outfitsWithUrl.length > 1 && (
                <div className="absolute bottom-2 left-0 right-0 flex justify-center gap-1 z-10">
                  {outfitsWithUrl.map((_, i) => (
                    <div key={i} className="w-1.5 h-1.5 rounded-full transition-colors"
                      style={{ backgroundColor: i === outfitIdx ? '#fff' : '#ffffff44' }} />
                  ))}
                </div>
              )}
            </div>

            {/* Outfit picker panel */}
            {pickerOpen && outfitsWithUrl.length > 0 && (
              <div className="absolute top-full left-0 right-0 z-30 p-2 shadow-2xl"
                style={{ backgroundColor: '#1a1025', border: '1px solid #3a3050', borderTop: 'none' }}>
                <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-1.5 px-1">Selecionar outfit</div>
                <div className="flex flex-wrap gap-1.5">
                  {outfitsWithUrl.map((o, i) => (
                    <button
                      key={o.name} type="button"
                      onClick={() => { setOutfitIdx(i); setPickerOpen(false) }}
                      className="flex flex-col items-center gap-0.5 p-1 rounded-lg transition-all"
                      style={{
                        backgroundColor: i === outfitIdx ? '#7c3aed33' : '#2a2035',
                        border: `1px solid ${i === outfitIdx ? '#7c3aed' : '#3a3050'}`,
                        minWidth: 52,
                      }}
                      title={o.name}
                    >
                      <img src={o.url} alt={o.name}
                        className="w-10 h-10"
                        style={{ imageRendering: 'pixelated' }}
                        onError={e => { e.currentTarget.style.display = 'none' }} />
                      <span className="text-[9px] text-gray-400 leading-tight text-center max-w-[52px] truncate">
                        {o.name.split(' ').slice(0, 2).join(' ')}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )
      }

      <div className="p-4 flex flex-col gap-3 flex-1">

        {/* Name + server + badges */}
        <div className="space-y-1">
          <div className="flex items-start justify-between gap-2">
            <div>
              {acc.charName && (
                <div className="text-white font-bold text-sm leading-tight">{acc.charName}</div>
              )}
              <div className="text-gray-500 text-xs">{acc.server}</div>
              {acc.email && (
                <div className="text-xs mt-0.5 font-mono" style={{ color: '#a78bfa' }}>{acc.email}</div>
              )}
            </div>
            <StatusBadge status={acc.status} />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <VocBadge vocation={acc.vocation} />
            {!acc.charName && (
              <span className="text-gray-400 text-xs font-semibold">Lv {acc.level}</span>
            )}
          </div>
        </div>

        {/* Skills */}
        {hasSkills && <SkillRow skills={acc.skills} />}

        {/* Progression */}
        {hasProgress && (
          <div className="flex flex-wrap gap-1.5">
            {acc.charmPoints       > 0 && <StatChip label="Charm"    value={acc.charmPoints}       color="#f472b6" />}
            {acc.bosstiaryPoints   > 0 && <StatChip label="Boss"     value={acc.bosstiaryPoints}   color="#fb923c" />}
            {acc.huntingTaskPoints > 0 && <StatChip label="Tasks"    value={acc.huntingTaskPoints} color="#34d399" />}
            {acc.vipDays           > 0 && <StatChip label="VIP dias" value={acc.vipDays}           color="#fbbf24" />}
            {acc.loyaltySkill      > 0 && <StatChip label={`Loyalty +${getLoyaltyBonus(acc.loyaltySkill)}`} value={acc.loyaltySkill} color="#c084fc" />}
            {passes.map(bp => (
              <StatChip key={bp.season} label={`Passe S${bp.season}${bp.deluxe ? ' ★' : ''}`} value={bp.points} color={bp.deluxe ? '#facc15' : '#9ca3af'} />
            ))}
          </div>
        )}

        {/* Exclusivos do servidor */}
        {exclusives.all.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {exclusives.all.map((name, i) => (
              <span key={i} className="px-1.5 py-0.5 rounded text-[11px] font-medium"
                style={{ backgroundColor: '#78350f22', color: '#facc15', border: '1px solid #78350f55' }}>🌟 {name}</span>
            ))}
          </div>
        )}

        {/* Auras */}
        {acc.auras?.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {acc.auras.map((name, i) => (
              <span key={i} className="px-1.5 py-0.5 rounded text-[11px]"
                style={{ backgroundColor: '#1e1b4b', color: '#a78bfa', border: '1px solid #4c1d95' }}>🔮 {name}</span>
            ))}
          </div>
        )}

        {/* Outfits */}
        {acc.outfits?.length > 0 && (
          <div>
            <div className="text-[10px] text-gray-600 uppercase tracking-wider mb-1">Outfits</div>
            <div className="flex flex-wrap gap-1">
              {acc.outfits.slice(0, 6).map((name, i) => {
                const url = OUTFIT_URL[name]
                return (
                  <div key={i} title={name}
                    className="relative w-10 h-10 rounded-lg flex items-center justify-center"
                    style={{ backgroundColor: '#1a1025', border: '1px solid #3a3050' }}>
                    {url
                      ? <img src={url} alt={name} className="w-9 h-9"
                          style={{ imageRendering: 'pixelated' }}
                          onError={e => { e.currentTarget.style.display = 'none' }} />
                      : <span className="text-[10px] text-gray-600 text-center leading-tight px-0.5">{name.split(' ')[0]}</span>
                    }
                  </div>
                )
              })}
              {acc.outfits.length > 6 && (
                <div className="w-10 h-10 rounded-lg flex items-center justify-center text-xs text-gray-500"
                  style={{ backgroundColor: '#1a1025', border: '1px solid #3a3050' }}>
                  +{acc.outfits.length - 6}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Mounts */}
        {acc.mounts?.length > 0 && (
          <div>
            <div className="text-[10px] text-gray-600 uppercase tracking-wider mb-1">Montarias</div>
            <div className="flex flex-wrap gap-1">
              {acc.mounts.slice(0, 6).map((name, i) => {
                const url = MOUNT_URL[name]
                return (
                  <div key={i} title={name}
                    className="w-10 h-10 rounded-lg flex items-center justify-center"
                    style={{ backgroundColor: '#1a1025', border: '1px solid #3a3050' }}>
                    {url
                      ? <img src={url} alt={name} className="w-9 h-9"
                          style={{ imageRendering: 'pixelated' }}
                          onError={e => { e.currentTarget.style.display = 'none' }} />
                      : <span className="text-[10px] text-gray-600 text-center leading-tight px-0.5">{name.split(' ')[0]}</span>
                    }
                  </div>
                )
              })}
              {acc.mounts.length > 6 && (
                <div className="w-10 h-10 rounded-lg flex items-center justify-center text-xs text-gray-500"
                  style={{ backgroundColor: '#1a1025', border: '1px solid #3a3050' }}>
                  +{acc.mounts.length - 6}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Notable items */}
        {acc.notableItems?.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {acc.notableItems.slice(0, 5).map((it, i) => (
              <span key={i} className="px-1.5 py-0.5 rounded text-[11px]"
                style={{ backgroundColor: '#1a1025', color: '#9ca3af', border: '1px solid #3a3050' }}>{it}</span>
            ))}
            {acc.notableItems.length > 5 && (
              <span className="text-xs text-gray-600">+{acc.notableItems.length - 5}</span>
            )}
          </div>
        )}

        {acc.notes && (
          <div className="text-xs text-gray-500 italic">{acc.notes}</div>
        )}

        {/* Price section */}
        <div className="rounded-lg px-3 py-2 mt-auto" style={{ backgroundColor: '#1a1025', border: '1px solid #3a3050' }}>
          <div className="flex items-center justify-between text-sm">
            <div className="space-y-0.5">
              <div className="text-gray-500 text-[10px]">Compra</div>
              <div className="text-gray-300 font-medium">{formatCurrency(acc.buyPrice)}</div>
            </div>
            <div className="text-center">
              <div className="text-gray-500 text-[10px]">Lucro</div>
              <div className="font-bold text-sm" style={{ color: profit >= 0 ? '#4ade80' : '#f87171' }}>
                {formatCurrency(profit)}
              </div>
            </div>
            <div className="text-right space-y-0.5">
              <div className="text-gray-500 text-[10px]">Venda</div>
              <div className="font-bold text-white">{formatCurrency(acc.sellPrice)}</div>
            </div>
          </div>
          {acc.dateSold && (
            <div className="text-[10px] text-gray-600 text-center mt-1">Vendida em {formatDate(acc.dateSold)}</div>
          )}
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <button onClick={onEdit}
            className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-medium transition-colors"
            style={{ backgroundColor: '#3b0764', border: '1px solid #6d28d9', color: '#c084fc' }}
          ><Pencil size={12} /> Editar</button>
          {acc.status !== 'vendida' && (
            <div style={{ position: 'relative' }} className="group">
              <button onClick={onSell}
                className="py-1.5 px-3 rounded-lg text-xs transition-colors"
                style={{ backgroundColor: '#14532d', border: '1px solid #16a34a', color: '#4ade80' }}
              ><DollarSign size={13} /></button>
              <div className="group-hover:flex hidden" style={{
                position: 'absolute', bottom: '110%', left: '50%', transform: 'translateX(-50%)',
                backgroundColor: '#14532d', border: '1px solid #16a34a', color: '#4ade80',
                fontSize: 10, fontWeight: 600, whiteSpace: 'nowrap',
                padding: '3px 8px', borderRadius: 6, pointerEvents: 'none', zIndex: 50,
              }}>Marcar como vendida</div>
            </div>
          )}
          <div style={{ position: 'relative' }} className="group">
            <button onClick={onAnnounce}
              className="py-1.5 px-3 rounded-lg text-xs transition-colors"
              style={{ backgroundColor: '#1e3a5f', border: '1px solid #1e40af', color: '#60a5fa' }}
            ><Megaphone size={13} /></button>
            <div className="group-hover:flex hidden" style={{
              position: 'absolute', bottom: '110%', left: '50%', transform: 'translateX(-50%)',
              backgroundColor: '#1e3a5f', border: '1px solid #1e40af', color: '#60a5fa',
              fontSize: 10, fontWeight: 600, whiteSpace: 'nowrap',
              padding: '3px 8px', borderRadius: 6, pointerEvents: 'none', zIndex: 50,
            }}>Faça seu anúncio</div>
          </div>
          <button onClick={onClone} title="Duplicar conta"
            className="py-1.5 px-3 rounded-lg text-xs transition-colors"
            style={{ backgroundColor: '#1a1025', border: '1px solid #3a3050', color: '#9ca3af' }}
          ><Copy size={12} /></button>
          <button onClick={onDelete}
            className="py-1.5 px-3 rounded-lg text-xs transition-colors"
            style={{ backgroundColor: '#1a1025', border: '1px solid #3a3050', color: '#ef4444' }}
          ><Trash2 size={12} /></button>
        </div>
      </div>
    </div>
  )
}

function AccountListRow({ acc, onEdit, onDelete, onClone, onAnnounce, onSell }) {
  const profit = acc.sellPrice - acc.buyPrice
  const vColor = VOCATION_COLORS[acc.vocation] ?? '#6b7280'
  const exclusives = getExclusives(acc)

  return (
    <div className="flex items-center gap-3 px-3 py-2 rounded-lg flex-wrap"
      style={{ backgroundColor: '#2a2035', border: `1px solid ${vColor}44` }}>

      <span className="text-xs font-bold px-2 py-0.5 rounded-full shrink-0" style={{ backgroundColor: '#00000066', color: vColor }}>
        Lv {acc.level}
      </span>
      <VocBadge vocation={acc.vocation} />

      <div className="min-w-0" style={{ width: 170 }}>
        <div className="text-white text-sm font-semibold truncate">{acc.charName || '—'}</div>
        <div className="text-gray-500 text-xs truncate">{acc.server}</div>
      </div>

      <StatusBadge status={acc.status} />

      <div className="flex flex-wrap gap-1 flex-1 min-w-32">
        {acc.charmPoints       > 0 && <StatChip label="Charm" value={acc.charmPoints} color="#f472b6" />}
        {acc.loyaltySkill      > 0 && <StatChip label={`Loyalty +${getLoyaltyBonus(acc.loyaltySkill)}`} value={acc.loyaltySkill} color="#c084fc" />}
        {acc.vipDays           > 0 && <StatChip label="VIP dias" value={acc.vipDays} color="#fbbf24" />}
        {exclusives.all.length  > 0 && <StatChip label="Exclusivos" value={exclusives.all.length} color="#facc15" />}
      </div>

      <div className="flex items-center gap-3 text-xs shrink-0">
        <div className="text-center">
          <div className="text-gray-500 text-[10px]">Compra</div>
          <div className="text-gray-300 font-medium">{formatCurrency(acc.buyPrice)}</div>
        </div>
        <div className="text-center">
          <div className="text-gray-500 text-[10px]">Lucro</div>
          <div className="font-bold" style={{ color: profit >= 0 ? '#4ade80' : '#f87171' }}>{formatCurrency(profit)}</div>
        </div>
        <div className="text-center">
          <div className="text-gray-500 text-[10px]">Venda</div>
          <div className="font-bold text-white">{formatCurrency(acc.sellPrice)}</div>
        </div>
      </div>

      <div className="flex gap-1.5 shrink-0">
        <button onClick={onEdit} title="Editar"
          className="p-1.5 rounded-lg transition-colors"
          style={{ backgroundColor: '#3b0764', border: '1px solid #6d28d9', color: '#c084fc' }}
        ><Pencil size={12} /></button>
        {acc.status !== 'vendida' && (
          <button onClick={onSell} title="Marcar como vendida"
            className="p-1.5 rounded-lg transition-colors"
            style={{ backgroundColor: '#14532d', border: '1px solid #16a34a', color: '#4ade80' }}
          ><DollarSign size={13} /></button>
        )}
        <button onClick={onAnnounce} title="Faça seu anúncio"
          className="p-1.5 rounded-lg transition-colors"
          style={{ backgroundColor: '#1e3a5f', border: '1px solid #1e40af', color: '#60a5fa' }}
        ><Megaphone size={13} /></button>
        <button onClick={onClone} title="Duplicar conta"
          className="p-1.5 rounded-lg transition-colors"
          style={{ backgroundColor: '#1a1025', border: '1px solid #3a3050', color: '#9ca3af' }}
        ><Copy size={12} /></button>
        <button onClick={onDelete} title="Excluir"
          className="p-1.5 rounded-lg transition-colors"
          style={{ backgroundColor: '#1a1025', border: '1px solid #3a3050', color: '#ef4444' }}
        ><Trash2 size={12} /></button>
      </div>
    </div>
  )
}

function EmailLookup() {
  const { accounts } = useApp()
  const [search, setSearch] = useState('')
  const [copiedId, setCopiedId] = useState(null)

  const withEmail = useMemo(() => accounts.filter(a => a.email), [accounts])

  const filtered = useMemo(() => {
    const q = search.toLowerCase()
    if (!q) return withEmail
    return withEmail.filter(a =>
      (a.email ?? '').toLowerCase().includes(q) ||
      (a.charName ?? '').toLowerCase().includes(q) ||
      (a.server ?? '').toLowerCase().includes(q)
    )
  }, [withEmail, search])

  const copyEmail = (acc) => {
    navigator.clipboard.writeText(acc.email)
    setCopiedId(acc.id)
    setTimeout(() => setCopiedId(null), 1500)
  }

  return (
    <div className="space-y-4">
      <div className="relative max-w-md">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
        <input
          type="text" value={search} placeholder="Buscar por personagem, email ou servidor..."
          className="w-full pl-8 pr-3 py-2 rounded-lg text-sm text-white outline-none"
          style={{ backgroundColor: '#2a2035', border: '1px solid #3a3050' }}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-500">
          {withEmail.length === 0 ? 'Nenhuma conta com e-mail cadastrado.' : `Nenhuma conta encontrada para "${search}".`}
        </div>
      ) : (
        <div className="rounded-lg overflow-hidden" style={{ border: '1px solid #3a3050' }}>
          {filtered.map((acc, i) => (
            <div key={acc.id}
              className="flex items-center gap-3 px-4 py-2.5 flex-wrap"
              style={{
                backgroundColor: i % 2 === 0 ? '#1a1025' : '#201830',
                borderTop: i === 0 ? 'none' : '1px solid #2a2035',
              }}>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full shrink-0"
                style={{ backgroundColor: '#00000066', color: VOCATION_COLORS[acc.vocation] ?? '#6b7280' }}>
                Lv {acc.level}
              </span>
              <div className="min-w-0" style={{ width: 180 }}>
                <div className="text-white text-sm font-semibold truncate">{acc.charName || '—'}</div>
                <div className="text-gray-500 text-xs truncate">{acc.server}</div>
              </div>
              <StatusBadge status={acc.status} />
              <div className="flex-1 min-w-0 font-mono text-sm" style={{ color: '#a78bfa' }}>
                {acc.email}
              </div>
              <button onClick={() => copyEmail(acc)}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs shrink-0 transition-colors"
                style={{
                  backgroundColor: copiedId === acc.id ? '#14532d' : '#1a1025',
                  border: '1px solid ' + (copiedId === acc.id ? '#16a34a' : '#3a3050'),
                  color: copiedId === acc.id ? '#4ade80' : '#9ca3af',
                }}>
                {copiedId === acc.id ? <><Check size={12} /> Copiado</> : <><Copy size={12} /> Copiar</>}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

const SORT_OPTIONS = [
  { value: 'loyalty-desc', label: 'Loyalty ↓' },
  { value: 'loyalty-asc',  label: 'Loyalty ↑' },
  { value: 'level-desc',   label: 'Level ↓' },
  { value: 'level-asc',    label: 'Level ↑' },
  { value: 'sell-desc',    label: 'Venda ↓' },
  { value: 'sell-asc',     label: 'Venda ↑' },
  { value: 'profit-desc',  label: 'Lucro ↓' },
  { value: 'profit-asc',   label: 'Lucro ↑' },
]

export default function AccountsModule() {
  const { accounts, settings, addAccount, updateAccount, deleteAccount, accountsTab, setAccountsTab } = useApp()
  const activeTab = accountsTab
  const setActiveTab = setAccountsTab
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [announcing, setAnnouncing] = useState(null)
  const [selling, setSelling] = useState(null)
  const [filters, setFilters] = useState({ vocation: '', server: '', status: '' })
  const [search, setSearch] = useState('')
  const [sortVal, setSortVal] = useState('loyalty-desc')
  const [viewMode, setViewMode] = useState(() => sessionStorage.getItem('rubinot_accounts_view') ?? 'grid')
  const setView = (v) => { setViewMode(v); sessionStorage.setItem('rubinot_accounts_view', v) }

  const setFilter = (k, v) => setFilters(f => ({ ...f, [k]: v }))

  const handleClone = (acc) => {
    addAccount({
      ...acc,
      charName: acc.charName ? acc.charName + ' (cópia)' : '',
      status: 'disponível',
      dateSold: null,
      dateEntry: new Date().toISOString(),
    })
  }

  const filtered = useMemo(() => {
    const q = search.toLowerCase()
    return accounts
      .filter(a => {
        if (filters.vocation && a.vocation !== filters.vocation) return false
        if (filters.server && a.server !== filters.server) return false
        if (filters.status && a.status !== filters.status) return false
        if (q) {
          const haystack = [
            a.charName, a.vocation, a.server,
            ...(a.notableItems ?? []),
          ].join(' ').toLowerCase()
          if (!haystack.includes(q)) return false
        }
        return true
      })
      .sort((a, b) => {
        const aSold = a.status === 'vendida' ? 1 : 0
        const bSold = b.status === 'vendida' ? 1 : 0
        if (aSold !== bSold) return aSold - bSold
        // Vendidas: sempre por data de venda mais recente primeiro
        if (aSold === 1) {
          const dA = a.dateSold ? new Date(a.dateSold).getTime() : 0
          const dB = b.dateSold ? new Date(b.dateSold).getTime() : 0
          return dB - dA
        }
        // Não-vendidas: segue o seletor de ordenação
        const [key, dir] = sortVal.split('-')
        const mul = dir === 'asc' ? 1 : -1
        if (key === 'loyalty') return mul * (getLoyaltyBonus(a.loyaltySkill) - getLoyaltyBonus(b.loyaltySkill))
        if (key === 'level')   return mul * (a.level - b.level)
        if (key === 'sell')    return mul * (a.sellPrice - b.sellPrice)
        if (key === 'profit')  return mul * ((a.sellPrice - a.buyPrice) - (b.sellPrice - b.buyPrice))
        return 0
      })
  }, [accounts, filters, search, sortVal])

  const SELECT = 'px-3 py-2 rounded-lg text-sm text-white'
  const SELECT_STYLE = { backgroundColor: '#2a2035', border: '1px solid #3a3050' }

  const stats = {
    available:   accounts.filter(a => a.status === 'disponível').length,
    negotiating: accounts.filter(a => a.status === 'em negociação').length,
    sold:        accounts.filter(a => a.status === 'vendida').length,
    totalProfit: accounts.filter(a => a.status === 'vendida')
      .reduce((s, a) => s + (a.sellPrice - a.buyPrice), 0),
  }

  return (
    <div className={activeTab === 'loyalty' ? 'loyalty-page p-3 sm:p-5 space-y-3' : 'p-3 sm:p-6 space-y-5'}>
      {/* Page title */}
      <h1 className={activeTab === 'loyalty' ? 'sr-only' : 'text-2xl font-bold text-white'}>Contas</h1>

      {/* Tab switcher */}
      <div className="flex gap-1 p-1 rounded-xl" style={{ backgroundColor: '#1a1025', border: '1px solid #3a3050', width: 'fit-content' }}>
        {[
          { id: 'contas',  label: 'Contas' },
          { id: 'email',   label: '📧 Email' },
          { id: 'loyalty', label: '⭐ Loyalty' },
        ].map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)}
            className="px-2 sm:px-4 py-2 rounded-lg text-sm font-semibold transition-all"
            style={{
              backgroundColor: activeTab === tab.id ? '#7c3aed' : 'transparent',
              color: activeTab === tab.id ? '#fff' : '#6b7280',
            }}>
            {tab.label}
          </button>
        ))}
      </div>

      {/* Loyalty tab */}
      {activeTab === 'loyalty' && <LoyaltyModule />}

      {/* Email tab */}
      {activeTab === 'email' && <EmailLookup />}

      {/* Contas tab content below */}
      {activeTab === 'contas' && <>

      {/* Stats + add button */}
      <div className="flex items-center justify-between">
        <p className="text-xs text-gray-500">
          {stats.available} disponíveis · {stats.negotiating} em negociação · {stats.sold} vendidas · lucro total {formatCurrency(stats.totalProfit)}
        </p>
        <button onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white"
          style={{ backgroundColor: '#7c3aed' }}
        ><Plus size={16} /> Nova conta</button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-40">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
          <input
            type="text" value={search} placeholder="Buscar por nome, vocação, item..."
            className="w-full pl-8 pr-3 py-2 rounded-lg text-sm text-white outline-none"
            style={{ backgroundColor: '#2a2035', border: '1px solid #3a3050' }}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <select className={SELECT} style={SELECT_STYLE} value={filters.vocation} onChange={e => setFilter('vocation', e.target.value)}>
          <option value="">Todas vocações</option>
          {VOCATIONS.map(v => <option key={v}>{v}</option>)}
        </select>
        <select className={SELECT} style={SELECT_STYLE} value={filters.server} onChange={e => setFilter('server', e.target.value)}>
          <option value="">Todos servidores</option>
          {settings.servers.map(s => <option key={s}>{s}</option>)}
        </select>
        <select className={SELECT} style={SELECT_STYLE} value={filters.status} onChange={e => setFilter('status', e.target.value)}>
          <option value="">Todos status</option>
          {STATUSES.map(s => <option key={s}>{s}</option>)}
        </select>
        <select className={SELECT} style={SELECT_STYLE} value={sortVal} onChange={e => setSortVal(e.target.value)}>
          {SORT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <div className="flex gap-1 p-1 rounded-lg" style={{ backgroundColor: '#2a2035', border: '1px solid #3a3050' }}>
          <button type="button" onClick={() => setView('grid')} title="Visualização em grade"
            className="p-1.5 rounded transition-colors"
            style={{ backgroundColor: viewMode === 'grid' ? '#7c3aed' : 'transparent', color: viewMode === 'grid' ? '#fff' : '#6b7280' }}
          ><LayoutGrid size={15} /></button>
          <button type="button" onClick={() => setView('list')} title="Visualização em lista"
            className="p-1.5 rounded transition-colors"
            style={{ backgroundColor: viewMode === 'list' ? '#7c3aed' : 'transparent', color: viewMode === 'list' ? '#fff' : '#6b7280' }}
          ><List size={15} /></button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-500">Nenhuma conta encontrada.</div>
      ) : (() => {
        const forSale = filtered.filter(a => a.status !== 'vendida')
        const sold    = filtered.filter(a => a.status === 'vendida')
        const rowProps = (acc) => ({
          key: acc.id,
          acc,
          onEdit: () => setEditing(acc),
          onClone: () => handleClone(acc),
          onAnnounce: () => setAnnouncing(acc),
          onSell: () => setSelling(acc),
          onDelete: () => { if (confirm(`Excluir conta ${acc.charName || acc.vocation + ' Lv' + acc.level}?`)) deleteAccount(acc.id) },
        })
        const renderCard = (acc) => <AccountCard {...rowProps(acc)} />
        const renderRow  = (acc) => <AccountListRow {...rowProps(acc)} />
        const listOf = (accs) => viewMode === 'grid'
          ? <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">{accs.map(renderCard)}</div>
          : <div className="flex flex-col gap-2">{accs.map(renderRow)}</div>
        return (
          <div className="space-y-8">
            {forSale.length > 0 && (
              <div>
                <div className="flex items-center gap-3 mb-4">
                  <span className="text-xs font-semibold px-3 py-1 rounded-full"
                    style={{ backgroundColor: '#3b076422', color: '#a78bfa', border: '1px solid #7c3aed33' }}>
                    Para Venda · {forSale.length}
                  </span>
                  <div className="flex-1 h-px" style={{ backgroundColor: '#2a2035' }} />
                </div>
                {listOf(forSale)}
              </div>
            )}

            {sold.length > 0 && (
              <div>
                <div className="flex items-center gap-3 mb-4">
                  <div className="flex-1 h-px" style={{ backgroundColor: '#1f2937' }} />
                  <span className="text-xs font-semibold px-3 py-1 rounded-full"
                    style={{ backgroundColor: '#14532d22', color: '#4ade80', border: '1px solid #16a34a33' }}>
                    Vendidas · {sold.length}
                  </span>
                  <div className="flex-1 h-px" style={{ backgroundColor: '#1f2937' }} />
                </div>
                <div className="opacity-70">{listOf(sold)}</div>
              </div>
            )}
          </div>
        )
      })()}

      {showForm && (
        <Modal title="Adicionar conta" onClose={() => setShowForm(false)} wide>
          <AccountForm
            servers={settings.servers}
            onSubmit={(data) => { addAccount(data); setShowForm(false) }}
            onClose={() => setShowForm(false)}
          />
        </Modal>
      )}

      {editing && (
        <Modal title={`Editar — ${editing.charName || editing.vocation + ' Lv' + editing.level}`} onClose={() => setEditing(null)} wide>
          <AccountForm
            initial={editing}
            servers={settings.servers}
            onSubmit={(data) => { updateAccount(editing.id, data); setEditing(null) }}
            onClose={() => setEditing(null)}
          />
        </Modal>
      )}

      {announcing && (
        <SalesTextModal acc={announcing} onClose={() => setAnnouncing(null)} />
      )}

      {selling && (
        <SellModal
          acc={selling}
          onClose={() => setSelling(null)}
          onConfirm={(price) => {
            updateAccount(selling.id, {
              status: 'vendida',
              sellPrice: price,
              dateSold: new Date().toISOString(),
            })
            setSelling(null)
          }}
        />
      )}

      </>}
    </div>
  )
}
