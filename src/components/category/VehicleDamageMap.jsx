import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Check } from "lucide-react"
import vehicleMoldImg from "./assets/vehicle-mold.png"

// Görsel Araç Hasar Haritası — "Parça/Bileşen Durumu" (component_status) alan
// tipi için İKİNCİ bir görünüm modu (field.display_mode === "visual_car").
// Admin repodaki VehicleDamageMap.jsx (components/categories/) İLE BİREBİR
// AYNI görsel/mantık — bu repoların manuel ikili bakım geleneğine uyar (bkz.
// CascadePreview.jsx/CascadeField AYNI desen notu). DEFAULT_STATUS_COLORS
// burada admin/ComponentStatusEditor.jsx ile AYNI sabit değerlerle yerel
// olarak tanımlı (frontend admin'i import edemez).
//
// 2026-08-16 GÜNCELLEME (Gökay'ın "tamam bu haliyle oldu" sonrası 4 ek
// isteği): 1) diyagram ~%20 büyütüldü (md:w-[190px] → md:w-[228px]);
// 2) buna karşılık sağdaki tablo (başlık/etiket/buton) küçültüldü;
// 3) en alta "Aracın tüm parçaları orijinaldir" toplu sıfırlama onay kutusu
// eklendi; 4) yeni "readOnly" prop'u — true verildiğinde "+" işaretçileri
// hiç render edilmiyor ve tüm tıklama etkileşimleri kapanıyor (müşteri
// tarafından vitrin ilanı / teklif incelemesinde artı işaretleri
// gözükmesin isteğine göre — bkz. admin/VehicleDamageMap.jsx dosya başı
// notu, bu repoda henüz hiçbir sayfa bu bileşeni salt-okunur çağırmıyor,
// prop yalnızca hazırlık amaçlı eklendi, varsayılanı false).
//
// ALTINCI tasarım (önceki not, hâlâ geçerli): bir önceki sürümde SADECE tek
// bir yandan-görünüm şeridi vardı (o da "sol_*" anahtarlarına bağlıydı) —
// Gökay bunun yetersiz olduğunu gösterdi: sadece bir tarafı yeniden
// ETİKETLEMEK yetmiyor, HER İKİ taraf da diyagramda GERÇEKTEN görünüp
// tıklanabilmeli. Çözüm: car.svg'nin gerçek çamurluk/kapı şekilleri
// (SIDE_SHAPES) artık İKİ KEZ render ediliyor — biri "Sol" (olduğu gibi),
// biri "Sağ" (aynı şekiller, orijinal SVG uzayında DİKEY olarak aynalanıp
// saat yönündeki 90° döndürmeyle birleşince nihai görünümde YATAY ayna
// oluyor — bkz. <g transform={`translate(0,${ORIGINAL_HEIGHT}) scale(1,-1)`}>).
//
// TÜM diyagram (fotoğraf + path'ler) tek bir SVG
// <g transform="translate(H,0) rotate(90)"> sarmalıyla saat yönünde 90°
// döndürülüyor — path'lerin "d" verisi DEĞİŞMEDİ (car.svg'den aynen),
// sadece render sırasında döndürülüyor. VERİ FORMATI DEĞİŞMEDİ — hâlâ
// field.key altında TEK bir obje: { [parçaKey]: durumValue }.
const ORIGINAL_WIDTH = 367.35999
const ORIGINAL_HEIGHT = 272.64001
const ROTATED_VIEWBOX = `0 0 ${ORIGINAL_HEIGHT} ${ORIGINAL_WIDTH}`

const DEFAULT_STATUS_COLORS = ["#d1d5db", "#fbbf24", "#c084fc", "#f87171", "#60a5fa", "#34d399"]

// Paylaşılan (taraf ayrımı olmayan) 5 zon — orta sütun.
const SHARED_ZONES = [
  {
    keys: ["on_tampon"],
    marker: [29.0, 134.1],
    d: "M 22.716797 87.515625 C 22.296634 87.522598 21.333968 87.660863 20.349609 88.650391 C 18.91418 90.093358 19.253906 91.267578 19.253906 91.267578 L 19.335938 177.63477 C 19.335938 177.63477 19.448577 178.70584 20.216797 179.66211 C 21.039875 180.68636 21.951172 180.67969 21.951172 180.67969 L 36.386719 180.67969 C 36.386719 180.67969 37.523747 180.34715 38.123047 179.48242 C 38.624777 178.75847 38.697266 177.44336 38.697266 177.44336 L 38.837891 90.621094 C 38.837891 90.621094 38.755873 89.872097 37.779297 88.794922 C 36.706881 87.612035 36.023438 87.666016 36.023438 87.666016 L 22.9375 87.525391 C 22.9375 87.525391 22.856851 87.513301 22.716797 87.515625 z M 25.505859 94.095703 C 25.598184 94.09356 25.694486 94.098364 25.792969 94.109375 C 27.085788 94.253927 29.44209 94.004073 31.59375 96.056641 C 33.238942 97.626066 33.419922 99.626953 33.419922 99.626953 L 33.630859 113.98047 C 33.630859 113.98047 33.622256 114.9193 33.265625 114.93945 C 32.179552 115.00075 31.873047 114.75391 31.873047 114.75391 C 31.873047 114.75391 27.182479 112.31792 25.787109 111.06445 C 24.415057 109.83192 23.570312 107.29688 23.570312 107.29688 L 23.429688 95.546875 C 23.429688 95.546875 24.120994 94.127857 25.505859 94.095703 z M 32.515625 155.22266 C 33.299725 155.25354 33.490234 156.05469 33.490234 156.05469 L 33.560547 170.54883 C 33.560547 170.54883 33.140974 173.10912 31.376953 174.57031 C 29.875493 175.81401 27.270581 176.18103 26.34375 176.27734 C 23.558501 176.56678 23.535156 174.98047 23.535156 174.98047 L 23.675781 163.01953 C 23.675781 163.01953 23.895145 160.70174 25.552734 159.52539 C 26.51302 158.8439 29.310117 157.02741 31.041016 155.80469 C 31.680208 155.35316 32.159216 155.20862 32.515625 155.22266 z ",
  },
  {
    keys: ["kaput", "on_kaput"],
    marker: [83.15, 135.0],
    d: "m 117.92046,86.540673 c 0,0 -27.053425,1.880421 -36.892985,2.644471 -13.060508,1.01416 -22.067244,2.843475 -22.067244,2.843475 0,0 -10.741363,7.973941 -10.764815,42.637111 -0.02345,34.66318 10.483382,43.05927 10.483382,43.05927 0,0 7.22345,2.25146 18.785659,3.16612 9.89172,0.7825 40.596723,2.60325 40.596723,2.60325 0,0 -8.1719,-17.84824 -7.63248,-48.07884 0.53941,-30.23061 7.49176,-48.874857 7.49176,-48.874857 z",
  },
  {
    keys: ["tavan"],
    marker: [213.0, 134.95],
    d: "m 189.9486,103.18318 0.0995,63.38253 c 0,0 15.19058,-0.96185 22.83562,-0.94527 7.64504,0.0166 23.03462,1.04477 23.03462,1.04477 l 0.19901,-63.28304 c 0,0 -15.38958,1.02819 -23.08438,0.99502 -7.69479,-0.0332 -23.08437,-1.19401 -23.08437,-1.19401 z",
  },
  {
    keys: ["bagaj"],
    marker: [292.8, 135.0],
    d: "m 280.30735,91.887902 c 0,0 5.17133,-1.254722 7.91531,-1.653419 2.74397,-0.398697 8.54853,-0.738762 8.54853,-0.738762 0,0 8.76334,18.904069 8.51335,45.873599 -0.26826,28.94071 -8.37264,45.02929 -8.37264,45.02929 0,0 -4.78044,0.25228 -8.05779,-0.2551 -3.86275,-0.598 -8.40604,-1.99637 -8.40604,-1.99637 0,0 6.79778,-20.31105 6.96547,-42.84819 0.16456,-22.11684 -7.10619,-43.411048 -7.10619,-43.411048 z",
  },
  {
    keys: ["arka_tampon"],
    marker: [327.3, 135.1],
    d: "M 319.28516 89.496094 L 317.17578 91.607422 L 317.31641 178.42773 L 319.84961 180.67969 L 335.46875 180.53906 L 337.4375 178.28711 L 337.4375 92.029297 L 335.04688 89.636719 L 319.28516 89.496094 z M 326.84961 93.277344 C 330.73104 93.283207 331.10547 97.023438 331.10547 97.023438 L 331.14062 107.29688 C 331.14062 107.29687 330.49654 110.9903 326.79688 110.9375 C 323.09721 110.88473 322.45117 107.40234 322.45117 107.40234 L 322.38086 96.777344 C 322.38086 96.777344 322.96817 93.271444 326.84961 93.277344 z M 326.81445 159.25586 C 330.29719 159.31449 331.17578 162.98438 331.17578 162.98438 L 331.10547 173.39844 C 331.10547 173.39844 330.10961 176.71671 326.74414 176.75781 C 323.37867 176.79885 322.52148 173.43359 322.52148 173.43359 L 322.31055 162.84375 C 322.31055 162.84375 323.33172 159.19726 326.81445 159.25586 z ",
  },
]

// 2026-12-03, Gökay: ön cam / arka cam — tıklayınca "Orijinal" ↔ "Orijinal değişim" (cam değişimi
// boya/değişen sayılmaz; yalnızca bilgi). Değer aynı objede: { on_cam: "orijinal_degisim" }.
export const GLASS_PARTS = [
  { key: "on_cam", label: "Ön Cam", d: "M 121.5 91 L 187 104.5 L 187 165.5 L 121.5 179.5 C 118.5 158 118.5 112 121.5 91 z", marker: [154, 135] },
  { key: "arka_cam", label: "Arka Cam", d: "M 238.5 104 L 277.5 93 C 281 115 281 156 277.5 177.5 L 238.5 166 z", marker: [258, 135] },
]
export const GLASS_STATES = [
  { value: "orijinal", label: "Orijinal" },
  { value: "orijinal_degisim", label: "Orijinal değişim" },
]
const GLASS_COLOR = "#34d399"

function GlassZone({ part, value, onToggle, readOnly }) {
  const changed = value[part.key] === "orijinal_degisim"
  return (
    <path d={part.d} onClick={readOnly ? undefined : e => { e.stopPropagation(); onToggle(part.key) }}
          style={{ fill: changed ? GLASS_COLOR : "transparent", fillOpacity: 0.6 }}
          className={`transition-colors ${readOnly ? "" : "cursor-pointer hover:stroke-slate-500 hover:stroke-[1.5]"} stroke-transparent`}>
      <title>{part.label}: {changed ? "Orijinal değişim" : "Orijinal"}{readOnly ? "" : " (değiştirmek için tıklayın)"}</title>
    </path>
  )
}

// Taraf başına 4'er zon (çamurluk/kapı/kapı/çamurluk) — car.svg path12-15,
// TEK bir gerçek yandan-görünüm şeridi. "role" ile parça anahtarının SOL_
// ya da SAĞ_ öneki dışındaki kısmı eşleşir.
const SIDE_SHAPES = [
  {
    role: "on_camurluk",
    marker: [68.95, 241.8],
    d: "m 56.715924,229.64974 c 0,0 -1.562522,3.38 -2.001987,5.0964 -0.439466,1.7164 -0.634806,5.20202 -0.634806,5.20202 l -3.582058,1.39302 v 10.14917 l 2.537291,5e-5 0.02488,2.46267 17.393943,0.0746 c 0,0 -0.06663,-7.92463 4.907906,-14.15442 6.178222,-7.73723 12.051085,-9.07921 12.051085,-9.07921 v -1.14427 z",
  },
  {
    role: "on_kapi",
    marker: [146.7, 219.45],
    d: "M 192.13672 184.77539 C 192.13672 184.77539 171.05745 185.38659 142.26172 198.65039 C 118.0444 209.8053 101.29297 229.94922 101.29297 229.94922 C 101.29297 229.94922 110.38806 232.23282 115.23047 238.91602 C 120.07287 245.5992 120.79492 253.92773 120.79492 253.92773 L 178.60547 254.12695 C 178.60547 254.12695 182.03294 231.26402 184.24414 219.93164 C 186.54368 208.1465 192.13672 184.77539 192.13672 184.77539 z M 187.95898 188.25781 L 181.58984 217.41016 L 120.35938 217 C 120.35938 217 136.92234 204.37693 153.97852 197.89258 C 174.31971 190.15934 187.95898 188.25781 187.95898 188.25781 z ",
  },
  {
    role: "arka_kapi",
    marker: [217.25, 219.25],
    d: "M 194.52539 184.57617 C 194.52539 184.57617 189.15748 207.17706 186.87109 218.52734 C 184.51408 230.22824 180.5957 253.72852 180.5957 253.72852 L 230.54492 253.92773 C 230.54492 253.92773 230.62943 244.00261 237.41211 237.40234 C 244.1948 230.80208 253.92773 229.25195 253.92773 229.25195 L 253.92773 226.66406 L 236.2168 184.57617 L 194.52539 184.57617 z M 197.41211 187.85938 L 233.23242 187.95898 L 245.27148 217.3125 L 190.84375 217.01367 L 197.41211 187.85938 z ",
  },
  {
    role: "arka_camurluk",
    marker: [284.65, 241.8],
    d: "m 264.96038,229.59999 -0.0124,1.29352 c 0,0 7.3661,2.58006 12.27131,9.03071 4.90521,6.45066 4.9176,14.05367 4.9176,14.05367 l 15.89538,0.0497 c 0,0 -0.0236,-2.34918 2.10745,-3.88316 2.13099,-1.53399 4.23578,-1.76356 4.23578,-1.76356 l -0.0995,-7.38799 -5.07458,-4.87558 v -6.46761 z",
  },
]

// Renkler admin'in ComponentStatusEditor'daki renk kutusundan BAĞIMSIZ
// olarak belirlediği status.color'dan (hex) geliyor — atanmamış durumlar
// için DEFAULT_STATUS_COLORS'tan pozisyona göre düşer. Tailwind'in sabit
// paletine sığmayan keyfi hex değerler olabileceği için TÜM renkli render
// inline style ile yapılıyor. İLK durum (index 0, "varsayılan/sorunsuz")
// diyagramda HER ZAMAN şeffaf gösterilir.
function statusColor(statuses, i) {
  return statuses[i]?.color || DEFAULT_STATUS_COLORS[i % DEFAULT_STATUS_COLORS.length]
}

function findPart(keys, parts) {
  return parts.find(p => keys.includes(p.key)) || null
}

function Marker({ cx, cy, active, onClick, onContextMenu }) {
  return (
    <g onClick={onClick} onContextMenu={onContextMenu} className="cursor-pointer">
      <circle cx={cx} cy={cy} r="6.5" className={`transition-colors ${active ? "fill-white stroke-[#5a189a]" : "fill-white stroke-blue-400 hover:stroke-[#5a189a]"}`} strokeWidth="1.5" />
      <line x1={cx - 3} y1={cy} x2={cx + 3} y2={cy} className={active ? "stroke-[#5a189a]" : "stroke-blue-400"} strokeWidth="1.5" />
      <line x1={cx} y1={cy - 3} x2={cx} y2={cy + 3} className={active ? "stroke-[#5a189a]" : "stroke-blue-400"} strokeWidth="1.5" />
    </g>
  )
}

function Zone({ zoneKeys, d, marker, parts, statuses, value, activeKey, onZoneClick, onZoneMenu, readOnly }) {
  const part = findPart(zoneKeys, parts)
  if (!part) return null
  const defaultVal = statuses[0]?.value
  const current = value[part.key] || defaultVal
  const idx = Math.max(0, statuses.findIndex(s => s.value === current))
  const isActive = activeKey === part.key
  // 2026-12-03, Gökay: tıklayınca (sağ tık da olur) parçanın durum menüsü açılır
  const ctx = readOnly || !onZoneMenu ? undefined : e => { e.preventDefault(); e.stopPropagation(); onZoneMenu(part.key, e.clientX, e.clientY) }
  return (
    <>
      <path
        d={d}
        fillRule="evenodd"
        onClick={ctx}
        onContextMenu={ctx}
        style={{ fill: idx === 0 ? "transparent" : statusColor(statuses, idx), fillOpacity: idx === 0 ? 1 : 0.7 }}
        className={`transition-colors ${readOnly ? "" : "cursor-pointer"} ${
          isActive && !readOnly ? "stroke-[#5a189a] stroke-[2]" : `stroke-transparent ${readOnly ? "" : "hover:stroke-slate-500 hover:stroke-[1.5]"}`
        }`}
      >
        <title>{part.label}</title>
      </path>
      {!readOnly && <Marker cx={marker[0]} cy={marker[1]} active={isActive} onClick={ctx} onContextMenu={ctx} />}
    </>
  )
}

export default function VehicleDamageMap({ parts = [], statuses = [], value = {}, onSet, onResetAll, readOnly = false }) {
  const [activeKey, setActiveKey] = useState(null)
  const [menu, setMenu] = useState(null) // { key, x, y }
  const defaultVal = statuses[0]?.value
  const openMenu = (key, x, y) => { setActiveKey(key); setMenu({ key, x, y }) }

  if (!parts.length || !statuses.length) return null

  const allOriginal = parts.every(p => (value[p.key] || defaultVal) === defaultVal) && GLASS_PARTS.every(g => value[g.key] !== "orijinal_degisim")
  // 2026-12-03: tek seferde sıfırlanır (eskiden her parça için ayrı onSet → yalnız sonuncusu kalıyordu)
  const markAllOriginal = () => {
    if (readOnly || allOriginal) return
    if (onResetAll) onResetAll()
    else [...parts, ...GLASS_PARTS].forEach(p => onSet(p.key, defaultVal))
  }
  const toggleGlass = key => onSet(key, value[key] === "orijinal_degisim" ? defaultVal : "orijinal_degisim")

  const menuPart = menu && parts.find(p => p.key === menu.key)
  return (
    <div className="flex flex-col md:flex-row gap-5">
      {menuPart && !readOnly && (
        <PartMenu part={menuPart} x={menu.x} y={menu.y} statuses={statuses} current={value[menuPart.key] || defaultVal}
                  onPick={v => { onSet(menuPart.key, v); setMenu(null) }} onClose={() => setMenu(null)} />
      )}
      <div className="relative w-full md:w-[228px] shrink-0 mx-auto md:mx-0">
        <svg viewBox={ROTATED_VIEWBOX} className="w-full h-auto block">
          <g transform={`translate(${ORIGINAL_HEIGHT},0) rotate(90)`}>
            <image href={vehicleMoldImg} x="0" y="0" width={ORIGINAL_WIDTH} height={ORIGINAL_HEIGHT} preserveAspectRatio="none" />

            {SHARED_ZONES.map((z, i) => (
              <Zone
                key={`shared-${i}`}
                zoneKeys={z.keys}
                d={z.d}
                marker={z.marker}
                parts={parts}
                statuses={statuses}
                value={value}
                activeKey={activeKey}
                onZoneClick={setActiveKey}
                onZoneMenu={openMenu}
                readOnly={readOnly}
              />
            ))}

            {GLASS_PARTS.map(g => <GlassZone key={g.key} part={g} value={value} onToggle={toggleGlass} readOnly={readOnly} />)}

            {/* Sol taraf — olduğu gibi (aynalanmadan). */}
            {SIDE_SHAPES.map((z, i) => (
              <Zone
                key={`sol-${i}`}
                zoneKeys={[`sol_${z.role}`]}
                d={z.d}
                marker={z.marker}
                parts={parts}
                statuses={statuses}
                value={value}
                activeKey={activeKey}
                onZoneClick={setActiveKey}
                onZoneMenu={openMenu}
                readOnly={readOnly}
              />
            ))}

            {/* Sağ taraf — AYNI gerçek şekiller, orijinal SVG uzayında dikey
                aynalanıp (scale(1,-1)) dışarıdaki 90° döndürmeyle birleşince
                nihai görünümde yatay ayna oluşuyor (bkz. dosya başı notu). */}
            <g transform={`translate(0,${ORIGINAL_HEIGHT}) scale(1,-1)`}>
              {SIDE_SHAPES.map((z, i) => (
                <Zone
                  key={`sag-${i}`}
                  zoneKeys={[`sag_${z.role}`]}
                  d={z.d}
                  marker={z.marker}
                  parts={parts}
                  statuses={statuses}
                  value={value}
                  activeKey={activeKey}
                  onZoneClick={setActiveKey}
                  onZoneMenu={openMenu}
                  readOnly={readOnly}
                />
              ))}
            </g>
          </g>
        </svg>
        {!readOnly && <p className="mt-1.5 text-[11px] text-slate-500 text-center">Parçaya tıklayıp durumunu seç; camlarda tıklamak orijinal / orijinal değişim arasında geçer.</p>}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap gap-x-2.5 gap-y-1 mb-2">
          {statuses.map((s, i) => (
            <div key={s.value} className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: statusColor(statuses, i) }} />
              <span className="text-[10px] font-bold text-slate-600">{s.label}</span>
            </div>
          ))}
          <div className="flex items-center gap-1">
            <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: GLASS_COLOR }} />
            <span className="text-[10px] font-bold text-slate-600">Cam: orijinal değişim</span>
          </div>
        </div>

        {/* 2026-12-03, Gökay: yatay kaydırma yok — tablo genişliğe tam sığar, yazılar küçük */}
        <div>
          <table className="w-full table-fixed text-[11px] border-collapse">
            {!readOnly && (
              <colgroup>
                <col style={{ width: "34%" }} />
                {statuses.map(s => <col key={s.value} />)}
              </colgroup>
            )}
            <thead>
              <tr>
                <th className="text-left font-semibold text-slate-600 text-[10px] px-1 py-1 border-b border-slate-100">Parça</th>
                {readOnly ? (
                  <th className="font-semibold text-slate-600 text-[10px] px-1 py-1 border-b border-slate-100 text-left whitespace-nowrap">Durum</th>
                ) : (
                  statuses.map(s => (
                    <th key={s.value} className="font-semibold text-slate-600 text-[9px] leading-tight px-0.5 py-1 border-b border-slate-100 text-center align-bottom break-words">
                      {s.label}
                    </th>
                  ))
                )}
              </tr>
            </thead>
            <tbody>
              {parts.map(p => {
                const current = value[p.key] || defaultVal
                const currentIdx = Math.max(0, statuses.findIndex(s => s.value === current))
                return (
                  <tr
                    key={p.key}
                    onClick={readOnly ? undefined : () => setActiveKey(p.key)}
                    onContextMenu={readOnly ? undefined : e => { e.preventDefault(); openMenu(p.key, e.clientX, e.clientY) }}
                    className={`transition-colors ${readOnly ? "" : "cursor-pointer"} ${activeKey === p.key && !readOnly ? "bg-purple-50" : !readOnly ? "hover:bg-slate-50" : ""}`}
                  >
                    <td className="px-1 py-1 border-b border-slate-100 font-bold text-slate-700 leading-tight break-words">{p.label}</td>
                    {readOnly ? (
                      <td className="px-1 py-1 border-b border-slate-100">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: statusColor(statuses, currentIdx) }} />
                          <span className="font-bold whitespace-nowrap text-slate-800">
                            {statuses[currentIdx]?.label}
                          </span>
                        </span>
                      </td>
                    ) : (
                      statuses.map((s, i) => {
                        const selected = current === s.value
                        return (
                          <td key={s.value} className="px-0.5 py-1 border-b border-slate-100 text-center">
                            <button
                              type="button"
                              title={s.label}
                              onClick={e => {
                                e.stopPropagation()
                                onSet(p.key, s.value)
                                setActiveKey(p.key)
                              }}
                              className="w-3.5 h-3.5 rounded-full border-2 transition-colors"
                              style={selected ? { backgroundColor: statusColor(statuses, i), borderColor: "transparent" } : { backgroundColor: "#ffffff", borderColor: "#cbd5e1" }}
                            />
                          </td>
                        )
                      })
                    )}
                  </tr>
                )
              })}
              {GLASS_PARTS.map(g => {
                const changed = value[g.key] === "orijinal_degisim"
                if (readOnly && !changed) return null
                return (
                  <tr key={g.key}>
                    <td className="px-1 py-1 border-b border-slate-100 font-bold text-slate-700 leading-tight">{g.label}</td>
                    <td colSpan={readOnly ? 1 : statuses.length} className="px-1 py-1 border-b border-slate-100">
                      {readOnly ? (
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: GLASS_COLOR }} />
                          <span className="font-bold text-slate-800">Orijinal değişim</span>
                        </span>
                      ) : (
                        <span className="inline-flex rounded-md bg-slate-100 p-0.5" role="radiogroup" aria-label={g.label}>
                          {GLASS_STATES.map(st => {
                            const on = (st.value === "orijinal_degisim") === changed
                            return (
                              <button key={st.value} type="button" role="radio" aria-checked={on}
                                      onClick={() => onSet(g.key, st.value === "orijinal" ? defaultVal : st.value)}
                                      className={`px-2 h-6 rounded text-[10px] font-semibold ${on ? "bg-white shadow text-slate-900" : "text-slate-500"}`}>
                                {st.label}
                              </button>
                            )
                          })}
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {!readOnly && (
          <label className="flex items-center gap-2 pt-2 mt-2 border-t border-slate-100 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={allOriginal}
              onChange={markAllOriginal}
              className="w-3.5 h-3.5 rounded border-slate-300 text-[#5a189a] focus:ring-[#5a189a] focus:ring-offset-0"
            />
            <span className="text-meta font-bold text-slate-600">Aracın tüm parçaları orijinaldir</span>
          </label>
        )}
      </div>
    </div>
  )
}

// 2026-12-03, Gökay: sağ tık menüsü — fare konumunda açılır, ekran dışına taşmaz;
// dışarı tıklayınca, Esc'e basınca, sayfa kayınca kapanır. Ok tuşlarıyla gezilebilir.
function PartMenu({ part, x, y, statuses, current, onPick, onClose }) {
  const ref = useRef(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const [pos, setPos] = useState({ left: x, top: y })
  useEffect(() => {
    const close = () => closeRef.current()
    const el = ref.current
    if (el) {
      const r = el.getBoundingClientRect()
      setPos({ left: Math.max(8, Math.min(x, window.innerWidth - r.width - 8)), top: Math.max(8, Math.min(y, window.innerHeight - r.height - 8)) })
      el.querySelector("button[aria-checked='true']")?.focus() || el.querySelector("button")?.focus()
    }
    const down = e => { if (!ref.current?.contains(e.target)) close() }
    const key = e => {
      if (e.key === "Escape") close()
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault()
        const btns = [...(ref.current?.querySelectorAll("button") || [])]
        const i = btns.indexOf(document.activeElement)
        btns[(i + (e.key === "ArrowDown" ? 1 : -1) + btns.length) % btns.length]?.focus()
      }
    }
    window.addEventListener("mousedown", down)
    window.addEventListener("keydown", key)
    window.addEventListener("scroll", close, true)
    window.addEventListener("resize", close)
    return () => {
      window.removeEventListener("mousedown", down)
      window.removeEventListener("keydown", key)
      window.removeEventListener("scroll", close, true)
      window.removeEventListener("resize", close)
    }
  }, [x, y])
  return createPortal(
    <div ref={ref} role="menu" aria-label={`${part.label} durumu`} onContextMenu={e => e.preventDefault()}
         className="fixed z-[1000] min-w-[190px] bg-white rounded-lg border border-gray-200 shadow-xl py-1.5"
         style={{ left: pos.left, top: pos.top }}>
      <p className="px-3 pt-0.5 pb-1.5 text-meta font-semibold text-gray-900 border-b border-gray-100">{part.label}</p>
      {statuses.map((st, i) => {
        const on = current === st.value
        return (
          <button key={st.value} type="button" role="menuitemradio" aria-checked={on} onClick={() => onPick(st.value)}
                  className={`w-full flex items-center gap-2.5 px-3 h-9 text-left text-body outline-none hover:bg-gray-50 focus:bg-gray-100 ${on ? "font-semibold text-gray-900" : "text-gray-700"}`}>
            <span className="w-3 h-3 rounded-full shrink-0 border border-black/10" style={{ backgroundColor: statusColor(statuses, i) }} aria-hidden="true" />
            <span className="flex-1">{st.label}</span>
            {on && <Check size={14} className="text-gray-900" aria-hidden="true" />}
          </button>
        )
      })}
    </div>,
    document.body
  )
}
