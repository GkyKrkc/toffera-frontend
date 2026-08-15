import { useState } from "react"

// Görsel Araç Hasar Haritası — "Parça/Bileşen Durumu" (component_status) alan
// tipi için İKİNCİ bir görünüm modu (field.display_mode === "visual_car").
// Admin repodaki VehicleDamageMap.jsx (components/categories/) İLE BİREBİR
// AYNI görsel/mantık — bu repoların manuel ikili bakım geleneğine uyar (bkz.
// CascadePreview.jsx/CascadeField AYNI desen notu). VERİ FORMATI DEĞİŞMEDİ —
// hâlâ field.key altında TEK bir obje: { [parçaKey]: durumValue }, "set"
// fonksiyonu ComponentStatusField'daki (aşağıda) İLE AYNI (ilk durum =
// varsayılan, seçilirse objeden silinir).
//
// Diyagram SADECE önceden tanımlı 13 araç gövde parçasını (ön/arka tampon,
// kaput, tavan, bagaj, 4 çamurluk, 4 kapı — bkz. ZONE_ALIASES) görsel bölge
// olarak gösterir. Admin'in tanımladığı BAŞKA/özel parçalar (ör.
// "Direkler") diyagramda yer almaz — altta küçük bir liste halinde
// ("Diyagramda Yok") gösterilir, hiçbir veri kaybolmaz, sadece görselleşmez.
const ZONE_ALIASES = {
  front_bumper: ["on_tampon"],
  hood: ["kaput", "on_kaput"],
  fender_fl: ["sol_on_camurluk"],
  fender_fr: ["sag_on_camurluk"],
  door_fl: ["sol_on_kapi"],
  door_fr: ["sag_on_kapi"],
  roof: ["tavan"],
  door_rl: ["sol_arka_kapi"],
  door_rr: ["sag_arka_kapi"],
  trunk: ["bagaj"],
  fender_rl: ["sol_arka_camurluk"],
  fender_rr: ["sag_arka_camurluk"],
  rear_bumper: ["arka_tampon"],
}

// Üstten görünüm, ön TEPEDE — 200x424 viewBox'ta 13 bölge boşluksuz
// döşenir (ör. "roof" hem sol hem sağ kapı satırlarının ortasını kaplar).
const ZONE_LAYOUT = [
  { zone: "front_bumper", x: 48, y: 8, w: 104, h: 28 },
  { zone: "hood", x: 48, y: 36, w: 104, h: 88 },
  { zone: "fender_fl", x: 8, y: 36, w: 40, h: 88 },
  { zone: "fender_fr", x: 152, y: 36, w: 40, h: 88 },
  { zone: "door_fl", x: 8, y: 124, w: 40, h: 88 },
  { zone: "door_fr", x: 152, y: 124, w: 40, h: 88 },
  { zone: "roof", x: 48, y: 124, w: 104, h: 176 },
  { zone: "door_rl", x: 8, y: 212, w: 40, h: 88 },
  { zone: "door_rr", x: 152, y: 212, w: 40, h: 88 },
  { zone: "trunk", x: 48, y: 300, w: 104, h: 88 },
  { zone: "fender_rl", x: 8, y: 300, w: 40, h: 88 },
  { zone: "fender_rr", x: 152, y: 300, w: 40, h: 88 },
  { zone: "rear_bumper", x: 48, y: 388, w: 104, h: 28 },
]

// Tailwind JIT tarayıcısı çalışma anında türetilen class string'lerini
// TESPİT EDEMEDİĞİ için (bkz. bu dosyadaki COMPONENT_STATUS_PALETTE AYNI
// not) fill/bg çiftleri BURADA iki ayrı, TAM sabit class listesi — birbirinden
// türetilmiyor.
const ZONE_FILL_CLASSES = ["fill-gray-200", "fill-amber-300", "fill-purple-400", "fill-red-400", "fill-blue-400", "fill-emerald-400"]
const ZONE_BG_CLASSES = ["bg-gray-200", "bg-amber-300", "bg-purple-400", "bg-red-400", "bg-blue-400", "bg-emerald-400"]

function findPartForZone(zone, parts) {
  const aliases = ZONE_ALIASES[zone] || []
  return parts.find(p => aliases.includes(p.key)) || null
}

export default function VehicleDamageMap({ parts = [], statuses = [], value = {}, onSet }) {
  const [activeKey, setActiveKey] = useState(null)
  const defaultVal = statuses[0]?.value

  if (!parts.length || !statuses.length) return null

  const zones = ZONE_LAYOUT.map(z => ({ ...z, part: findPartForZone(z.zone, parts) }))
  const matchedKeys = new Set(zones.filter(z => z.part).map(z => z.part.key))
  const leftoverParts = parts.filter(p => !matchedKeys.has(p.key))
  const activePart = parts.find(p => p.key === activeKey) || null
  const statusIdx = statusValue => Math.max(0, statuses.findIndex(s => s.value === statusValue))

  return (
    <div className="flex flex-col sm:flex-row gap-4">
      <svg viewBox="0 0 200 424" className="w-full max-w-[200px] mx-auto sm:mx-0 flex-shrink-0">
        <rect x="4" y="4" width="192" height="416" rx="28" className="fill-slate-50 stroke-slate-200" strokeWidth="1.5" />
        {zones.map(z => {
          const current = z.part ? value[z.part.key] || defaultVal : null
          const fillClass = z.part ? ZONE_FILL_CLASSES[statusIdx(current) % ZONE_FILL_CLASSES.length] : "fill-transparent"
          return (
            <rect
              key={z.zone}
              x={z.x}
              y={z.y}
              width={z.w}
              height={z.h}
              rx="5"
              className={`${fillClass} stroke-white transition-colors ${z.part ? "cursor-pointer hover:opacity-80" : "pointer-events-none"}`}
              strokeWidth="3"
              onClick={() => z.part && setActiveKey(z.part.key)}
            />
          )
        })}
        {zones
          .filter(z => z.part && z.part.key === activeKey)
          .map(z => (
            <rect key={`${z.zone}-active`} x={z.x} y={z.y} width={z.w} height={z.h} rx="5" fill="none" stroke="#5a189a" strokeWidth="3.5" pointerEvents="none" />
          ))}
      </svg>

      <div className="flex-1 min-w-0 flex flex-col gap-3">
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
