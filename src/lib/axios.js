import axios from "axios"
import { bootRequestStart, bootRequestEnd } from "./bootSplash"

const api = axios.create({
  baseURL: "/api",
  headers: {
    "Content-Type": "application/json",
    "Accept": "application/json",
    "X-Requested-With": "XMLHttpRequest",
  },
  withCredentials: false,
})

// Her istekte token ekle — SADECE kendi backend'imize (göreli, baseURL
// üzerinden çözülen ya da kendi origin'imize giden) isteklerde. Dinamik
// form alanları artık admin'in serbestçe tanımladığı HARİCİ API'lere de
// (ör. il/ilçe/mahalle için turkiyeapi.dev — bkz. CascadeField'in
// mutlak URL'li "api" kaynak tipi) istek atabiliyor; bu kontrol olmadan
// kullanıcının oturum token'ı üçüncü parti bir sunucuya sızardı.
api.interceptors.request.use(config => {
  // açılış logosu: ilk veriler gelene kadar istekler sayılır (bkz. lib/bootSplash.js)
  config.__tmBoot = true
  bootRequestStart()
  // 2026-11-27: dosya yüklemelerinde (FormData) varsayılan "application/json" başlığı kaldırılır.
  // Kalırsa axios FormData'yı JSON'a çevirir, dosya yolda kaybolur ve sunucu "file alanı zorunludur"
  // der (portföy formundaki dosya alanı bu yüzden yüklenmiyordu). Tarayıcı doğru multipart
  // başlığını (boundary ile) kendisi koyar.
  if (typeof FormData !== "undefined" && config.data instanceof FormData) {
    config.headers.delete?.("Content-Type")
  }
  const isAbsolute = /^https?:\/\//i.test(config.url || "")
  const isOwnOrigin = !isAbsolute || (typeof window !== "undefined" && config.url.startsWith(window.location.origin))
  if (isOwnOrigin) {
    const token = localStorage.getItem("token")
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
  }
  return config
})

// 401 gelirse oturumu kapat
api.interceptors.response.use(
  response => { if (response.config?.__tmBoot) bootRequestEnd(); return response },
  error => {
    if (error.config?.__tmBoot) bootRequestEnd()
    if (error.response?.status === 401) {
      localStorage.removeItem("token")
      localStorage.removeItem("user")
      window.location.href = "/"
    }
    return Promise.reject(error)
  }
)

// ── 2026-11-25, Gökay: "yenilemede sayfa ışık hızında açılmalı" ──────────────────────────
// Herkese açık GET yanıtları tarayıcıda kısa süre saklanır (stale-while-revalidate): yenilemede
// veri ANINDA gelir, aynı anda arka planda sunucudan tazelenip saklanan kopya güncellenir.
// Kişisel uçlar (/me, /buyer/*, /agent/*, /my-portfolio/*, mesajlar…) ASLA saklanmaz. Anahtar
// oturum tokenına göre ayrışır (hesap değişince eski veri görünmez). Süreler kısa tutuldu.
const SWR_RULES = [
  [/^\/demands$/, 60e3],                       // talep listesi (filtre/sayfa parametreleriyle)
  [/^\/demands\/stats\/[a-z]+$/, 120e3],     // harita / sayaçlar
  [/^\/demands\/\d+$/, 60e3],                // talep detayı (herkese açık görünüm)
  [/^\/categories$/, 600e3],
  [/^\/site-settings$/, 600e3],
  [/^\/page-widgets\/[\w-]+$/, 600e3],
  [/^\/ads$/, 300e3],
  [/^\/portfolio\/featured$/, 300e3],
]
const SWR_PREFIX = "tm_swr:"
const swrTtl = config => {
  if ((config.method || "get").toLowerCase() !== "get" || /^https?:/i.test(config.url || "")) return 0
  const path = (config.url || "").split("?")[0]
  const rule = SWR_RULES.find(([re]) => re.test(path))
  return rule ? rule[1] : 0
}
const swrKey = config => {
  const tok = (() => { try { return (localStorage.getItem("token") || "").slice(-12) } catch { return "" } })()
  return SWR_PREFIX + tok + "|" + config.url + "|" + JSON.stringify(config.params || {})
}
const swrRead = key => { try { return JSON.parse(localStorage.getItem(key) || "null") } catch { return null } }
const swrWrite = (key, res) => {
  try {
    if (res.status !== 200 || typeof res.data !== "string" || res.data.length > 200000) return
    localStorage.setItem(key, JSON.stringify({ t: Date.now(), d: res.data, ct: res.headers?.["content-type"] || "application/json" }))
    // en fazla 40 kayıt: en eskileri sil
    const keys = Object.keys(localStorage).filter(k => k.startsWith(SWR_PREFIX))
    if (keys.length > 40) keys.map(k => [k, swrRead(k)?.t || 0]).sort((a, b) => a[1] - b[1]).slice(0, keys.length - 40).forEach(([k]) => localStorage.removeItem(k))
  } catch { /* depolama dolu ya da kapalı — yok say */ }
}
const baseAdapter = axios.getAdapter(api.defaults.adapter || axios.defaults.adapter)
api.defaults.adapter = async config => {
  const ttl = swrTtl(config)
  if (!ttl) return baseAdapter(config)
  const key = swrKey(config)
  const hit = swrRead(key)
  if (hit && Date.now() - hit.t < ttl) {
    // saklanan kopya hemen; arka planda tazele
    baseAdapter({ ...config }).then(res => swrWrite(key, res)).catch(() => {})
    return { data: hit.d, status: 200, statusText: "OK", headers: { "content-type": hit.ct }, config, request: null }
  }
  const res = await baseAdapter(config)
  swrWrite(key, res)
  return res
}

export default api
