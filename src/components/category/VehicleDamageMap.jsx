import { useState } from "react"

// Görsel Araç Hasar Haritası — "Parça/Bileşen Durumu" (component_status) alan
// tipi için İKİNCİ bir görünüm modu (field.display_mode === "visual_car").
// Admin repodaki VehicleDamageMap.jsx (components/categories/) İLE BİREBİR
// AYNI görsel/mantık — bu repoların manuel ikili bakım geleneğine uyar (bkz.
// CascadePreview.jsx/CascadeField AYNI desen notu).
//
// Gökay'ın kendi yüklediği car.svg (SAP UI5 "damage selector" demosunun araç
// kaplama/wrap şablonu, 13 gerçek <path> parçası) incelendi ve Gökay'ın
// onayladığı eşleştirmeye göre GERÇEK path geometrileri (kırpılmış/basitleş-
// tirilmiş DEĞİL — orijinal "d" verisi, doğrudan car.svg'den) doğrudan
// tıklanabilir <path> olarak render ediliyor. Aradan geçen bir "üstten
// görünüm + tablo" denemesi ("svg resmi hiç olmamış" geri bildirimiyle)
// terk edildi ve bu gerçek-path sürümüne DÖNÜLDÜ (2026-08-16, üçüncü
// revizyon) — TEK fark: Gökay'ın "araç yönü değişmiş olsun" isteğine göre
// hem orta bant hem alt bant artık ters yönde (öndeki tampon/çamurluk SAĞDA,
// arkadaki SOLDA) render ediliyor — bkz. MiddleDiagram'daki scaleX(-1) sarmalı
// ve SideDiagram'daki `mirrored = side === "sag"` (önceden "sol" idi).
// VERİ FORMATI DEĞİŞMEDİ — hâlâ field.key altında TEK bir obje:
// { [parçaKey]: durumValue }.
//
// Orta bant (5 gerçek path): Ön Tampon / Kaput / Tavan / Bagaj / Arka Tampon
// — TEK diyagram, taraf ayrımı yok (paylaşılan alanlar).
// Alt bant (4 gerçek path): Ön Çamurluk / Ön Kapı / Arka Kapı / Arka
// Çamurluk — kapı/çamurluk sol-sağ ayrımını AYNI ANDA gösteremediği için
// aynı 4 şekil İKİ KEZ —biri olduğu gibi "Sağ", biri CSS ile yatayda
// aynalanmış "Sol" olarak— render ediliyor (bkz. SIDE_ZONES). Diyagramda
// karşılığı olmayan parçalar (ör. "Direkler") altta ayrı bir liste olarak
// gösterilir — hiçbir veri kaybolmaz, sadece görselleşmez.
const SHARED_KEYS = {
  front_bumper: ["on_tampon"],
  hood: ["kaput", "on_kaput"],
  roof: ["tavan"],
  trunk: ["bagaj"],
  rear_bumper: ["arka_tampon"],
}

// Orta bant — car.svg path11/path10/path9/path8/path6 (ham koordinatlarda
// soldan sağa; render sırasında MiddleDiagram scaleX(-1) ile ayna alıp
// yönü ters çeviriyor).
const MIDDLE_ZONES = [
  {
    keys: SHARED_KEYS.front_bumper,
    d: "M 22.716797 87.515625 C 22.296634 87.522598 21.333968 87.660863 20.349609 88.650391 C 18.91418 90.093358 19.253906 91.267578 19.253906 91.267578 L 19.335938 177.63477 C 19.335938 177.63477 19.448577 178.70584 20.216797 179.66211 C 21.039875 180.68636 21.951172 180.67969 21.951172 180.67969 L 36.386719 180.67969 C 36.386719 180.67969 37.523747 180.34715 38.123047 179.48242 C 38.624777 178.75847 38.697266 177.44336 38.697266 177.44336 L 38.837891 90.621094 C 38.837891 90.621094 38.755873 89.872097 37.779297 88.794922 C 36.706881 87.612035 36.023438 87.666016 36.023438 87.666016 L 22.9375 87.525391 C 22.9375 87.525391 22.856851 87.513301 22.716797 87.515625 z M 25.505859 94.095703 C 25.598184 94.09356 25.694486 94.098364 25.792969 94.109375 C 27.085788 94.253927 29.44209 94.004073 31.59375 96.056641 C 33.238942 97.626066 33.419922 99.626953 33.419922 99.626953 L 33.630859 113.98047 C 33.630859 113.98047 33.622256 114.9193 33.265625 114.93945 C 32.179552 115.00075 31.873047 114.75391 31.873047 114.75391 C 31.873047 114.75391 27.182479 112.31792 25.787109 111.06445 C 24.415057 109.83192 23.570312 107.29688 23.570312 107.29688 L 23.429688 95.546875 C 23.429688 95.546875 24.120994 94.127857 25.505859 94.095703 z M 32.515625 155.22266 C 33.299725 155.25354 33.490234 156.05469 33.490234 156.05469 L 33.560547 170.54883 C 33.560547 170.54883 33.140974 173.10912 31.376953 174.57031 C 29.875493 175.81401 27.270581 176.18103 26.34375 176.27734 C 23.558501 176.56678 23.535156 174.98047 23.535156 174.98047 L 23.675781 163.01953 C 23.675781 163.01953 23.895145 160.70174 25.552734 159.52539 C 26.51302 158.8439 29.310117 157.02741 31.041016 155.80469 C 31.680208 155.35316 32.159216 155.20862 32.515625 155.22266 z ",
  },
  {
    keys: SHARED_KEYS.hood,
    d: "m 117.92046,86.540673 c 0,0 -27.053425,1.880421 -36.892985,2.644471 -13.060508,1.01416 -22.067244,2.843475 -22.067244,2.843475 0,0 -10.741363,7.973941 -10.764815,42.637111 -0.02345,34.66318 10.483382,43.05927 10.483382,43.05927 0,0 7.22345,2.25146 18.785659,3.16612 9.89172,0.7825 40.596723,2.60325 40.596723,2.60325 0,0 -8.1719,-17.84824 -7.63248,-48.07884 0.53941,-30.23061 7.49176,-48.874857 7.49176,-48.874857 z",
  },
  {
    keys: SHARED_KEYS.roof,
    d: "m 189.9486,103.18318 0.0995,63.38253 c 0,0 15.19058,-0.96185 22.83562,-0.94527 7.64504,0.0166 23.03462,1.04477 23.03462,1.04477 l 0.19901,-63.28304 c 0,0 -15.38958,1.02819 -23.08438,0.99502 -7.69479,-0.0332 -23.08437,-1.19401 -23.08437,-1.19401 z",
  },
  {
    keys: SHARED_KEYS.trunk,
    d: "m 280.30735,91.887902 c 0,0 5.17133,-1.254722 7.91531,-1.653419 2.74397,-0.398697 8.54853,-0.738762 8.54853,-0.738762 0,0 8.76334,18.904069 8.51335,45.873599 -0.26826,28.94071 -8.37264,45.02929 -8.37264,45.02929 0,0 -4.78044,0.25228 -8.05779,-0.2551 -3.86275,-0.598 -8.40604,-1.99637 -8.40604,-1.99637 0,0 6.79778,-20.31105 6.96547,-42.84819 0.16456,-22.11684 -7.10619,-43.411048 -7.10619,-43.411048 z",
  },
  {
    keys: SHARED_KEYS.rear_bumper,
    d: "M 319.28516 89.496094 L 317.17578 91.607422 L 317.31641 178.42773 L 319.84961 180.67969 L 335.46875 180.53906 L 337.4375 178.28711 L 337.4375 92.029297 L 335.04688 89.636719 L 319.28516 89.496094 z M 326.84961 93.277344 C 330.73104 93.283207 331.10547 97.023438 331.10547 97.023438 L 331.14062 107.29688 C 331.14062 107.29687 330.49654 110.9903 326.79688 110.9375 C 323.09721 110.88473 322.45117 107.40234 322.45117 107.40234 L 322.38086 96.777344 C 322.38086 96.777344 322.96817 93.271444 326.84961 93.277344 z M 326.81445 159.25586 C 330.29719 159.31449 331.17578 162.98438 331.17578 162.98438 L 331.10547 173.39844 C 331.10547 173.39844 330.10961 176.71671 326.74414 176.75781 C 323.37867 176.79885 322.52148 173.43359 322.52148 173.43359 L 322.31055 162.84375 C 322.31055 162.84375 323.33172 159.19726 326.81445 159.25586 z ",
  },
]
const MIDDLE_VIEWBOX = "15 82 327 105"

// Alt bant — car.svg path12/path13/path14/path15 (ham koordinatlarda soldan
// sağa), taraf başına ayrı anahtar seti (bkz. SIDE_ALIASES deseni).
const SIDE_KEY_SETS = {
  sag: { fender_f: ["sag_on_camurluk"], door_f: ["sag_on_kapi"], door_r: ["sag_arka_kapi"], fender_r: ["sag_arka_camurluk"] },
  sol: { fender_f: ["sol_on_camurluk"], door_f: ["sol_on_kapi"], door_r: ["sol_arka_kapi"], fender_r: ["sol_arka_camurluk"] },
}
const SIDE_SHAPES = [
  {
    role: "fender_f",
    d: "m 56.715924,229.64974 c 0,0 -1.562522,3.38 -2.001987,5.0964 -0.439466,1.7164 -0.634806,5.20202 -0.634806,5.20202 l -3.582058,1.39302 v 10.14917 l 2.537291,5e-5 0.02488,2.46267 17.393943,0.0746 c 0,0 -0.06663,-7.92463 4.907906,-14.15442 6.178222,-7.73723 12.051085,-9.07921 12.051085,-9.07921 v -1.14427 z",
  },
  {
    role: "door_f",
    d: "M 192.13672 184.77539 C 192.13672 184.77539 171.05745 185.38659 142.26172 198.65039 C 118.0444 209.8053 101.29297 229.94922 101.29297 229.94922 C 101.29297 229.94922 110.38806 232.23282 115.23047 238.91602 C 120.07287 245.5992 120.79492 253.92773 120.79492 253.92773 L 178.60547 254.12695 C 178.60547 254.12695 182.03294 231.26402 184.24414 219.93164 C 186.54368 208.1465 192.13672 184.77539 192.13672 184.77539 z M 187.95898 188.25781 L 181.58984 217.41016 L 120.35938 217 C 120.35938 217 136.92234 204.37693 153.97852 197.89258 C 174.31971 190.15934 187.95898 188.25781 187.95898 188.25781 z ",
  },
  {
    role: "door_r",
    d: "M 194.52539 184.57617 C 194.52539 184.57617 189.15748 207.17706 186.87109 218.52734 C 184.51408 230.22824 180.5957 253.72852 180.5957 253.72852 L 230.54492 253.92773 C 230.54492 253.92773 230.62943 244.00261 237.41211 237.40234 C 244.1948 230.80208 253.92773 229.25195 253.92773 229.25195 L 253.92773 226.66406 L 236.2168 184.57617 L 194.52539 184.57617 z M 197.41211 187.85938 L 233.23242 187.95898 L 245.27148 217.3125 L 190.84375 217.01367 L 197.41211 187.85938 z ",
  },
  {
    role: "fender_r",
    d: "m 264.96038,229.59999 -0.0124,1.29352 c 0,0 7.3661,2.58006 12.27131,9.03071 4.90521,6.45066 4.9176,14.05367 4.9176,14.05367 l 15.89538,0.0497 c 0,0 -0.0236,-2.34918 2.10745,-3.88316 2.13099,-1.53399 4.23578,-1.76356 4.23578,-1.76356 l -0.0995,-7.38799 -5.07458,-4.87558 v -6.46761 z",
  },
]
const SIDE_VIEWBOX = "46 180 262 78"

// Tailwind JIT tarayıcısı çalışma anında türetilen class string'lerini
// TESPİT EDEMEDİĞİ için (bkz. bu dosyanın önceki sürümündeki AYNI not) tüm
// fill/bg sınıfları TAM, sabit string olarak yazılı — index 0 (varsayılan/
// sorunsuz durum) nötr gri.
const ZONE_FILL_CLASSES = ["fill-gray-200", "fill-amber-300", "fill-purple-400", "fill-red-400", "fill-blue-400", "fill-emerald-400"]
const ZONE_BG_CLASSES = ["bg-gray-200", "bg-amber-300", "bg-purple-400", "bg-red-400", "bg-blue-400", "bg-emerald-400"]

function findPart(keys, parts) {
  return parts.find(p => keys.includes(p.key)) || null
}

function Zone({ zoneKeys, d, parts, statuses, value, activeKey, onZoneClick }) {
  const part = findPart(zoneKeys, parts)
  if (!part) return null
  const defaultVal = statuses[0]?.value
  const current = value[part.key] || defaultVal
  const idx = Math.max(0, statuses.findIndex(s => s.value === current))
  const isActive = activeKey === part.key
  return (
    <path
      d={d}
      fillRule="evenodd"
      onClick={() => onZoneClick(part.key)}
      className={`cursor-pointer transition-colors ${ZONE_FILL_CLASSES[idx % ZONE_FILL_CLASSES.length]} ${
        isActive ? "stroke-[#5a189a] stroke-[2]" : "stroke-slate-400 stroke-[0.5] hover:stroke-slate-600 hover:stroke-[1.5]"
      }`}
    >
      <title>{part.label}</title>
    </path>
  )
}

function MiddleDiagram({ parts, statuses, value, activeKey, onZoneClick }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 px-0.5">Kaput / Tavan / Bagaj / Tampon</span>
      <div style={{ transform: "scaleX(-1)" }}>
        <svg viewBox={MIDDLE_VIEWBOX} className="w-full h-auto">
          {MIDDLE_ZONES.map((z, i) => (
            <Zone key={i} zoneKeys={z.keys} d={z.d} parts={parts} statuses={statuses} value={value} activeKey={activeKey} onZoneClick={onZoneClick} />
          ))}
        </svg>
      </div>
    </div>
  )
}

function SideDiagram({ side, sideLabel, parts, statuses, value, activeKey, onZoneClick }) {
  // "Araç yönü değişmiş olsun" isteğine göre ayna ataması ters çevrildi:
  // önceden "sol" mirror'lıydı, şimdi "sağ" mirror'lı — ön taraf (çamurluk)
  // artık sağda, arka taraf solda görünüyor.
  const mirrored = side === "sag"
  const keySet = SIDE_KEY_SETS[side]
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 px-0.5">{sideLabel}</span>
      <div style={mirrored ? { transform: "scaleX(-1)" } : undefined}>
        <svg viewBox={SIDE_VIEWBOX} className="w-full h-auto">
          {SIDE_SHAPES.map((z, i) => (
            <Zone key={i} zoneKeys={keySet[z.role]} d={z.d} parts={parts} statuses={statuses} value={value} activeKey={activeKey} onZoneClick={onZoneClick} />
          ))}
        </svg>
      </div>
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
  Object.values(SHARED_KEYS).forEach(keys => keys.forEach(k => mappedKeys.add(k)))
  Object.values(SIDE_KEY_SETS).forEach(set => Object.values(set).forEach(keys => keys.forEach(k => mappedKeys.add(k))))
  const leftoverParts = parts.filter(p => !mappedKeys.has(p.key))
  const activePart = parts.find(p => p.key === activeKey) || null

  return (
    <div className="flex flex-col gap-4">
      <MiddleDiagram parts={parts} statuses={statuses} value={value} activeKey={activeKey} onZoneClick={setActiveKey} />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <SideDiagram side="sag" sideLabel="Sağ Yan" parts={parts} statuses={statuses} value={value} activeKey={activeKey} onZoneClick={setActiveKey} />
        <SideDiagram side="sol" sideLabel="Sol Yan" parts={parts} statuses={statuses} value={value} activeKey={activeKey} onZoneClick={setActiveKey} />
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
