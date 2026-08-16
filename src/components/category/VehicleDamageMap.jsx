import { useState } from "react"
import vehicleSideImg from "./assets/vehicle-side.png"

// Görsel Araç Hasar Haritası — "Parça/Bileşen Durumu" (component_status) alan
// tipi için İKİNCİ bir görünüm modu (field.display_mode === "visual_car").
// Admin repodaki VehicleDamageMap.jsx (components/categories/) İLE BİREBİR
// AYNI görsel/mantık — bu repoların manuel ikili bakım geleneğine uyar (bkz.
// CascadePreview.jsx/CascadeField AYNI desen notu). Gökay'ın kendi yüklediği
// car.svg (bir araç kaplama/wrap şablonu) incelenip alttaki TEMİZ yandan-
// görünüm silueti kırpıldı (bkz. assets/vehicle-side.png — SADECE kırpma,
// çizim YENİDEN ÇİZİLMEDİ, dosyanın kendisi). VERİ FORMATI DEĞİŞMEDİ — hâlâ
// field.key altında TEK bir obje: { [parçaKey]: durumValue }.
//
// Yandan görünüm TEK bir tarafı (kapı/çamurluk sol/sağ ayrımını) aynı anda
// GÖSTEREMEDİĞİ için aynı görsel İKİ KEZ —biri olduğu gibi "Sağ", biri CSS
// ile yatayda aynalanmış "Sol" olarak— gösteriliyor; sadece kapı/çamurluk
// bölgeleri tarafa göre farklı parça anahtarına bağlanıyor (bkz.
// SIDE_ALIASES). Tampon/kaput/tavan/bagaj HER İKİ tarafta da AYNI
// (paylaşılan) alana yazıyor — kopya değil, aynı state. "Tavan" görselde
// ayrı bir düz bölge olarak ayırt edilemediği için küçük bir İĞNE (pin)
// işaretçisi olarak çatı tepesine yerleştirildi. Diyagramda karşılığı
// olmayan parçalar (ör. "Direkler") altta ayrı bir liste olarak gösterilir.
const SHARED_ALIASES = {
  front_bumper: ["on_tampon"],
  hood: ["kaput", "on_kaput"],
  trunk: ["bagaj"],
  rear_bumper: ["arka_tampon"],
}
const ROOF_ALIASES = ["tavan"]
const SIDE_ALIASES = {
  sag: { door_f: ["sag_on_kapi"], door_r: ["sag_arka_kapi"], fender_f: ["sag_on_camurluk"], fender_r: ["sag_arka_camurluk"] },
  sol: { door_f: ["sol_on_kapi"], door_r: ["sol_arka_kapi"], fender_f: ["sol_on_camurluk"], fender_r: ["sol_arka_camurluk"] },
}

// Yüzde tabanlı (görsele göreceli) dikdörtgen bölgeler — assets/vehicle-side.png
// üzerinde elle kalibre edildi (ön tampon ucu / kaput-çamurluk sınırı / ön
// kapı / arka kapı / bagaj-çamurluk sınırı / arka tampon ucu).
const ZONE_LAYOUT = [
  { zone: "front_bumper", x: 0, y: 42, w: 6, h: 58 },
  { zone: "hood", x: 6, y: 0, w: 24, h: 56 },
  { zone: "fender_f", x: 6, y: 56, w: 24, h: 44 },
  { zone: "door_f", x: 30, y: 0, w: 22, h: 100 },
  { zone: "door_r", x: 52, y: 0, w: 21, h: 100 },
  { zone: "trunk", x: 73, y: 0, w: 21, h: 56 },
  { zone: "fender_r", x: 73, y: 56, w: 21, h: 44 },
  { zone: "rear_bumper", x: 94, y: 42, w: 6, h: 58 },
]

// Tailwind JIT tarayıcısı çalışma anında türetilen class string'lerini
// TESPİT EDEMEDİĞİ için opsiyonel opaklık varyantlı ("/50") sınıflar da
// TAM, sabit string olarak yazılı — index 0 (varsayılan/sorunsuz durum)
// boş bırakılır (dinlenme halinde renk yok, sadece hover/aktif çerçevesi
// görünür).
const ZONE_TINT_CLASSES = ["", "bg-amber-300/50", "bg-purple-400/50", "bg-red-400/50", "bg-blue-400/50", "bg-emerald-400/50"]
const ZONE_BG_CLASSES = ["bg-gray-200", "bg-amber-300", "bg-purple-400", "bg-red-400", "bg-blue-400", "bg-emerald-400"]

function findPart(keys, parts) {
  return parts.find(p => keys.includes(p.key)) || null
}

function SideView({ side, sideLabel, parts, statuses, value, activeKey, onZoneClick, showRoofPin }) {
  const mirrored = side === "sol"
  const defaultVal = statuses[0]?.value
  const statusIdx = v => Math.max(0, statuses.findIndex(s => s.value === v))

  return (
    <div className="flex flex-col gap-1">
      <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 px-0.5">{sideLabel}</span>
      <div className="relative w-full" style={mirrored ? { transform: "scaleX(-1)" } : undefined}>
        <img src={vehicleSideImg} alt="" className="w-full h-auto block select-none pointer-events-none" draggable={false} />
        {ZONE_LAYOUT.map(z => {
          const keys = SHARED_ALIASES[z.zone] || SIDE_ALIASES[side][z.zone]
          const part = findPart(keys, parts)
          if (!part) return null
          const current = value[part.key] || defaultVal
          const idx = statusIdx(current)
          const isActive = activeKey === part.key
          return (
            <button
              key={z.zone}
              type="button"
              onClick={() => onZoneClick(part.key)}
              title={part.label}
              className={`absolute rounded-sm cursor-pointer transition-colors ${ZONE_TINT_CLASSES[idx % ZONE_TINT_CLASSES.length]} ${
                isActive ? "ring-2 ring-inset ring-[#5a189a]" : "hover:ring-2 hover:ring-inset hover:ring-slate-400"
              }`}
              style={{ left: `${z.x}%`, top: `${z.y}%`, width: `${z.w}%`, height: `${z.h}%` }}
            />
          )
        })}
      </div>
      {showRoofPin &&
        (() => {
          const roofPart = findPart(ROOF_ALIASES, parts)
          if (!roofPart) return null
          const current = value[roofPart.key] || defaultVal
          const idx = statusIdx(current)
          const isActive = activeKey === roofPart.key
          return (
            <button
              type="button"
              onClick={() => onZoneClick(roofPart.key)}
              className={`self-center -mt-2.5 flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold border transition-colors ${
                isActive ? "border-[#5a189a] bg-purple-50 text-[#5a189a]" : "border-slate-200 bg-white text-slate-500 hover:border-slate-300"
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${ZONE_BG_CLASSES[idx % ZONE_BG_CLASSES.length]}`} />
              {roofPart.label}
            </button>
          )
        })()}
    </div>
  )
}

export default function VehicleDamageMap({ parts = [], statuses = [], value = {}, onSet }) {
  const [activeKey, setActiveKey] = useState(null)
  const defaultVal = statuses[0]?.value

  if (!parts.length || !statuses.length) return null

  // Diyagramda temsil edilen TÜM key'ler (paylaşılan + iki taraf) — geri
  // kalanı ("Direkler" gibi) leftoverParts'a düşer.
  const mappedKeys = new Set()
  Object.values(SHARED_ALIASES).forEach(keys => keys.forEach(k => mappedKeys.add(k)))
  ROOF_ALIASES.forEach(k => mappedKeys.add(k))
  Object.values(SIDE_ALIASES).forEach(sideMap => Object.values(sideMap).forEach(keys => keys.forEach(k => mappedKeys.add(k))))
  const leftoverParts = parts.filter(p => !mappedKeys.has(p.key))
  const activePart = parts.find(p => p.key === activeKey) || null

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <SideView side="sag" sideLabel="Sağ Yan" parts={parts} statuses={statuses} value={value} activeKey={activeKey} onZoneClick={setActiveKey} showRoofPin />
        <SideView side="sol" sideLabel="Sol Yan" parts={parts} statuses={statuses} value={value} activeKey={activeKey} onZoneClick={setActiveKey} />
      </div>

      <div className="flex flex-col gap-3">
        {activePart ? (
          <div className="flex flex-col gap-1.5 p-3 rounded-lg bg-purple-50/60 border border-purple-100">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#5a189a]">{activePart.label}</span>
              <button type="button" onClick={() => setActiveKey(null)} className="text-[10px] font-bold text-slate-400 hover:text-slate-600">
                Kapat
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {statuses.map((s, i) => {
                const sel = (value[activePart.key] || defaultVal) === s.value
                return (
                  <button
                    key={s.value}
                    type="button"
                    onClick={() => onSet(activePart.key, s.value)}
                    className={`px-2.5 py-1.5 rounded-md text-[11px] font-bold border transition-colors ${
                      sel ? `${ZONE_BG_CLASSES[i % ZONE_BG_CLASSES.length]} border-transparent text-slate-800` : "bg-white border-slate-200 text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    {s.label}
                  </button>
                )
              })}
            </div>
          </div>
        ) : (
          <p className="text-[11px] font-medium text-slate-400 italic">Durumunu değiştirmek için diyagramdan bir parçaya dokun.</p>
        )}

        <div className="flex flex-wrap gap-x-3 gap-y-1">
          {statuses.map((s, i) => (
            <div key={s.value} className="flex items-center gap-1.5">
              <div className={`w-2.5 h-2.5 rounded-full ${ZONE_BG_CLASSES[i % ZONE_BG_CLASSES.length]}`} />
              <span className="text-[9px] font-bold text-slate-500">{s.label}</span>
            </div>
          ))}
        </div>

        {leftoverParts.length > 0 && (
          <div className="flex flex-col gap-1 pt-2 border-t border-slate-100">
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Diyagramda Yok</span>
            {leftoverParts.map(p => {
              const current = value[p.key] || defaultVal
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setActiveKey(p.key)}
                  className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-[11px] font-bold text-left transition-colors ${
                    activeKey === p.key ? "bg-purple-50 text-[#5a189a]" : "bg-slate-50 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {p.label}
                  <span className="text-[10px] font-normal text-slate-400">{statuses.find(s => s.value === current)?.label}</span>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
