import api from "@/lib/axios"

// ─────────────────────────────────────────────────────────────
// Sınır verisi yükleyicileri — her dosya bir kez iner (modül düzeyinde
// promise önbelleği), sayfa değişip dönülse de tekrar istenmez.
//   İller    : public/geo/tr-iller.json            (geoBoundaries ADM1, CC BY 4.0)
//   İlçeler  : public/geo/ilceler/{plaka}.json     (geoBoundaries ADM2, ODbL) —
//              il başına ayrı dosya, yalnızca tıklanan il yüklenir. İlçe adları
//              turkiyeapi (sistemin kanonik adları, features.ilce) ile eşlendi.
//   Mahalleler: GET /public/geo/mahalleler         (OSM, sunucuda önbellekli)
// ─────────────────────────────────────────────────────────────
const cache = new Map()

function once(key, loader) {
    if (!cache.has(key)) {
        cache.set(key, loader().catch(err => { cache.delete(key); throw err }))
    }
    return cache.get(key)
}

const getJson = url => fetch(url).then(r => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json() })

export const loadProvinces = () => once("provinces", () => getJson("/geo/tr-iller.json"))

// iso: "TR-46" veya "46"
export const loadDistricts = (iso) => {
    const code = String(iso).replace(/^TR-/, "")
    return once(`districts:${code}`, () => getJson(`/geo/ilceler/${code}.json`))
}

export const loadNeighborhoods = (il, ilce) =>
    once(`mahalle:${il}:${ilce}`, () => api.get("/public/geo/mahalleler", { params: { il, ilce } }).then(r => r.data))

// ── Geometri yardımcıları ──────────────────────────────────────
function pointInRing([x, y], ring) {
    let inside = false
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i], [xj, yj] = ring[j]
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-12) + xi) inside = !inside
    }
    return inside
}

export function pointInFeature(pt, feature) {
    const g = feature.geometry
    const polys = g.type === "MultiPolygon" ? g.coordinates : [g.coordinates]
    return polys.some(poly => pointInRing(pt, poly[0]) && !poly.slice(1).some(h => pointInRing(pt, h)))
}

export function featureBbox(feature) {
    let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity
    const walk = c => {
        if (typeof c[0] === "number") { w = Math.min(w, c[0]); e = Math.max(e, c[0]); s = Math.min(s, c[1]); n = Math.max(n, c[1]) }
        else c.forEach(walk)
    }
    walk(feature.geometry.coordinates)
    return [w, s, e, n]
}

// Noktaları bölgelere dağıtıp bölge başına sayı/ortalama/en az/en fazla fiyat.
// (Örnek veride ve backend'in henüz ilçe bilmediği noktalarda kullanılır.)
export function statsFromPoints(listings, features, nameOf = f => f.properties.name) {
    const boxes = features.map(f => [f, featureBbox(f)])
    const acc = {}
    for (const l of listings) {
        const pt = [l.lng, l.lat]
        const hit = boxes.find(([f, [w, s, e, n]]) => pt[0] >= w && pt[0] <= e && pt[1] >= s && pt[1] <= n && pointInFeature(pt, f))
        if (!hit) continue
        const name = nameOf(hit[0])
        const a = (acc[name] ||= { count: 0, sum: 0, priced: 0, min: null, max: null })
        a.count++
        if (l.price > 0) {
            a.sum += l.price; a.priced++
            a.min = a.min === null ? l.price : Math.min(a.min, l.price)
            a.max = a.max === null ? l.price : Math.max(a.max, l.price)
        }
    }
    return Object.fromEntries(Object.entries(acc).map(([k, a]) => [k, { count: a.count, avg: a.priced ? Math.round(a.sum / a.priced) : null, min: a.min, max: a.max }]))
}

// Baloncuk/etiket noktası: bölgenin en büyük parçasının "en iç" noktası
// (polylabel) — girintili illerde bile nokta sınırın içinde kalır.
import polylabel from "polylabel"

export function labelPoint(feature) {
    const g = feature.geometry
    const polys = g.type === "MultiPolygon" ? g.coordinates : [g.coordinates]
    let best = null, bestArea = -1
    for (const poly of polys) {
        const ring = poly[0]
        let a = 0
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1])
        a = Math.abs(a / 2)
        if (a > bestArea) { bestArea = a; best = poly }
    }
    if (!best) return null
    const [lng, lat] = polylabel(best, Math.max(Math.sqrt(bestArea) / 50, 0.0005))
    return { lng, lat }
}
