import { useState } from "react"
import { Plus } from "lucide-react"

// Görsel Araç Hasar Haritası — "Parça/Bileşen Durumu" (component_status) alan
// tipi için İKİNCİ bir görünüm modu (field.display_mode === "visual_car").
// Admin repodaki VehicleDamageMap.jsx (components/categories/) İLE BİREBİR
// AYNI görsel/mantık — bu repoların manuel ikili bakım geleneğine uyar (bkz.
// CascadePreview.jsx/CascadeField AYNI desen notu).
//
// ÜÇÜNCÜ ve GÜNCEL tasarım (2026-08-16): Gökay'ın gönderdiği referans ekran
// görüntüsündeki desene birebir uyarlandı — SOLDA jenerik/sade, ÜSTTEN
// GÖRÜNÜM bir araç şeması ("+" işaretçili, tıklanan parçayı vurgular),
// SAĞDA tüm parçaları ve durumları TEK bir tabloda (satır=parça, sütun=
// durum, hücre=radyo düğmesi) gösteren bir görünüm. Önceki iki revizyon
// (kırpılmış raster görsel + tahmini dikdörtgenler, sonra car.svg'nin
// GERÇEK ama dağınık/asimetrik wrap-şablonu path şekilleri) referans
// görselle karşılaştırıldığında "dağınık" bulundu — bu yüzden car.svg'nin
// path geometrisi TAMAMEN bırakıldı, yerine elle çizilmiş, sade/şematik bir
// üstten-görünüm araç illüstrasyonu kullanılıyor. VERİ FORMATI DEĞİŞMEDİ —
// hâlâ field.key altında TEK bir obje: { [parçaKey]: durumValue }.
//
// Üstten görünüm sol/sağ ayrımını AYNI ANDA gösterebildiği için (yandan
// görünümün aksine) artık mirror/aynalama YOK — TEK diyagram, sol
// taraftaki işaretçiler "Sol", sağ taraftaki işaretçiler "Sağ" parçalara
// bağlı (araç kuzeye/öne bakacak şekilde yukarıdan bakıldığında sağ el
// tarafı = görselin sağı).
const MARKERS = [
  { keys: ["on_tampon"], pos: { left: 50, top: 6.4 } },
  { keys: ["kaput", "on_kaput"], pos: { left: 50, top: 22.6 } },
  { keys: ["tavan"], pos: { left: 50, top: 50 } },
  { keys: ["bagaj"], pos: { left: 50, top: 77.4 } },
  { keys: ["arka_tampon"], pos: { left: 50, top: 93.6 } },
  { keys: ["sag_on_camurluk"], pos: { left: 76, top: 22.6 } },
  { keys: ["sag_on_kapi"], pos: { left: 76, top: 41 } },
  { keys: ["sag_arka_kapi"], pos: { left: 76, top: 59 } },
  { keys: ["sag_arka_camurluk"], pos: { left: 76, top: 77.4 } },
  { keys: ["sol_on_camurluk"], pos: { left: 24, top: 22.6 } },
  { keys: ["sol_on_kapi"], pos: { left: 24, top: 41 } },
  { keys: ["sol_arka_kapi"], pos: { left: 24, top: 59 } },
  { keys: ["sol_arka_camurluk"], pos: { left: 24, top: 77.4 } },
]

// Tailwind JIT tarayıcısı çalışma anında türetilen class string'lerini
// TESPİT EDEMEDİĞİ için (bkz. bu dosyanın önceki sürümlerindeki AYNI not)
// tüm bg sınıfları TAM, sabit string olarak yazılı — index 0 (varsayılan/
// sorunsuz durum) nötr gri.
const ZONE_BG_CLASSES = ["bg-gray-300", "bg-amber-400", "bg-purple-400", "bg-red-400", "bg-blue-400", "bg-emerald-400"]

function findPart(keys, parts) {
  return parts.find(p => keys.includes(p.key)) || null
}

// Sade, şematik üstten-görünüm araç gövdesi (car.svg'den bağımsız, elle
// çizilmiş) — Gökay'ın referans görseliyle aynı panel bölünmesi (ön tampon /
// kaput+ön cam / tavan / bagaj+arka cam / arka tampon + dört çamurluk).
function CarBody() {
  return (
    <svg viewBox="0 0 300 420" className="w-full h-auto block">
      <rect x="55" y="40" width="35" height="90" rx="12" className="fill-slate-100 stroke-slate-300" strokeWidth="1" />
      <rect x="210" y="40" width="35" height="90" rx="12" className="fill-slate-100 stroke-slate-300" strokeWidth="1" />
      <rect x="55" y="290" width="35" height="90" rx="12" className="fill-slate-100 stroke-slate-300" strokeWidth="1" />
      <rect x="210" y="290" width="35" height="90" rx="12" className="fill-slate-100 stroke-slate-300" strokeWidth="1" />
      <circle cx="72" cy="95" r="16" className="fill-slate-300" />
      <circle cx="228" cy="95" r="16" className="fill-slate-300" />
      <circle cx="72" cy="335" r="16" className="fill-slate-300" />
      <circle cx="228" cy="335" r="16" className="fill-slate-300" />
      <path d="M 95 45 L 205 45 L 220 130 L 80 130 Z" className="fill-slate-100 stroke-slate-300" strokeWidth="1" />
      <rect x="95" y="130" width="110" height="150" className="fill-slate-100 stroke-slate-300" strokeWidth="1" />
      <path d="M 80 280 L 220 280 L 205 375 L 95 375 Z" className="fill-slate-100 stroke-slate-300" strokeWidth="1" />
      <rect x="90" y="10" width="120" height="32" rx="14" className="fill-slate-100 stroke-slate-300" strokeWidth="1" />
      <rect x="90" y="378" width="120" height="32" rx="14" className="fill-slate-100 stroke-slate-300" strokeWidth="1" />
      <ellipse cx="118" cy="26" rx="8" ry="5" className="fill-none stroke-slate-300" strokeWidth="1" />
      <ellipse cx="182" cy="26" rx="8" ry="5" className="fill-none stroke-slate-300" strokeWidth="1" />
      <ellipse cx="118" cy="394" rx="8" ry="5" className="fill-none stroke-slate-300" strokeWidth="1" />
      <ellipse cx="182" cy="394" rx="8" ry="5" className="fill-none stroke-slate-300" strokeWidth="1" />
      <path d="M 130 155 L 170 155 L 175 255 L 125 255 Z" className="fill-none stroke-slate-300" strokeWidth="1" />
    </svg>
  )
}

function MarkerButton({ pos, label, active, onClick }) {
  return (
    <button
      type="button"
      title={label}
      onClick={onClick}
      style={{ left: `${pos.left}%`, top: `${pos.top}%` }}
      className={`absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center transition-colors bg-white border-2 ${
        active ? "border-[#5a189a] text-[#5a189a]" : "border-blue-400 text-blue-500 hover:border-[#5a189a] hover:text-[#5a189a]"
      }`}
    >
      <Plus className="w-3.5 h-3.5" strokeWidth={3} />
    </button>
  )
}

export default function VehicleDamageMap({ parts = [], statuses = [], value = {}, onSet }) {
  const [activeKey, setActiveKey] = useState(null)
  const defaultVal = statuses[0]?.value

  if (!parts.length || !statuses.length) return null

  return (
    <div className="flex flex-col md:flex-row gap-5">
      <div className="relative w-full md:w-[210px] shrink-0 mx-auto md:mx-0">
        <CarBody />
        {MARKERS.map((m, i) => {
          const part = findPart(m.keys, parts)
          if (!part) return null
          return <MarkerButton key={i} pos={m.pos} label={part.label} active={activeKey === part.key} onClick={() => setActiveKey(part.key)} />
        })}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap gap-x-3 gap-y-1 mb-3">
          {statuses.map((s, i) => (
            <div key={s.value} className="flex items-center gap-1.5">
              <div className={`w-2.5 h-2.5 rounded-full ${ZONE_BG_CLASSES[i % ZONE_BG_CLASSES.length]}`} />
              <span className="text-[9px] font-bold text-slate-500">{s.label}</span>
            </div>
          ))}
        </div>

        <div className="overflow-x-auto -mx-1">
          <table className="w-full text-[11px] border-collapse min-w-[420px]">
            <thead>
              <tr>
                <th className="text-left font-bold text-slate-400 uppercase tracking-wider text-[9px] px-2 py-1.5 border-b border-slate-100">Parça</th>
                {statuses.map((s, i) => (
                  <th key={s.value} className="font-bold text-slate-400 uppercase tracking-wider text-[9px] px-2 py-1.5 border-b border-slate-100 text-center whitespace-nowrap">
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {parts.map(p => {
                const current = value[p.key] || defaultVal
                return (
                  <tr
                    key={p.key}
                    onClick={() => setActiveKey(p.key)}
                    className={`cursor-pointer transition-colors ${activeKey === p.key ? "bg-purple-50" : "hover:bg-slate-50"}`}
                  >
                    <td className="px-2 py-1.5 border-b border-slate-100 font-bold text-slate-700 whitespace-nowrap">{p.label}</td>
                    {statuses.map((s, i) => {
                      const selected = current === s.value
                      return (
                        <td key={s.value} className="px-2 py-1.5 border-b border-slate-100 text-center">
                          <button
                            type="button"
                            title={s.label}
                            onClick={e => {
                              e.stopPropagation()
                              onSet(p.key, s.value)
                              setActiveKey(p.key)
                            }}
                            className={`w-4 h-4 rounded-full border-2 transition-colors ${
                              selected ? `${ZONE_BG_CLASSES[i % ZONE_BG_CLASSES.length]} border-transparent` : "bg-white border-slate-300 hover:border-slate-400"
                            }`}
                          />
                        </td>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
