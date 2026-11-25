// 2026-11-25: Echo + pusher-js (~40 KB gz) ilk açılışın kritik yolundan çıkarıldı. Canlı
// bağlantı sayfa yüklendikten sonra, tarayıcı boşa çıkınca kurulur; kullanıcı fark etmez.
let mod = null
let pending = null

export function loadEcho() {
    if (!pending) {
        pending = new Promise((resolve, reject) => {
            const go = () => import("./echo.js").then(m => { mod = m; resolve(m) }, e => { pending = null; reject(e) })
            const idle = () => (window.requestIdleCallback ? window.requestIdleCallback(go, { timeout: 1500 }) : setTimeout(go, 300))
            if (document.readyState === "complete") idle()
            else window.addEventListener("load", idle, { once: true })
        })
    }
    return pending
}

/** Yüklendiyse Echo örneği, değilse null. */
export const echoNow = () => mod?.default ?? null
