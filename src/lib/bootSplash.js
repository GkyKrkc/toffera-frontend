// 2026-11-25, Gökay: açılış logosu (index.html #tm-boot) sayfanın İLK VERİLERİ de gelene kadar kalır.
// Sunucuya giden istekler (lib/axios) burada sayılır; sayfa çizildikten sonra açık istek
// kalmayınca logo solarak kalkar — süre sınırı yok (yalnızca takılan istek için index.html'de 20 sn
// sigorta). Logo ilk kareden opaktır; çubuk aşamalara göre dolar. Anasayfaya ilk gelişte tanıtım
// (ters logo → düzelir) bitmeden kalkmaz.
let inflight = 0
let done = false

export const bootRequestStart = () => { if (!done) inflight++ }
export const bootRequestEnd = () => { if (!done && inflight > 0) inflight-- }

const progress = v => { try { window.__tmBoot?.set(v) } catch { /* yok say */ } }
const progressCap = v => { try { window.__tmBoot?.cap(v) } catch { /* yok say */ } }

function hide() {
    if (done) return
    done = true
    progress(100)
    const b = document.getElementById("tm-boot")
    if (!b) return
    // ilk ziyaret tanıtımı sürüyorsa onun bitmesini bekle; çubuğun %100'e dolduğu görünsün, sonra sol
    const intro = (typeof window !== "undefined" && window.__tmBoot?.introDone) || Promise.resolve()
    intro.then(() => { b.classList.add("tmb-out"); setTimeout(() => b.remove(), 300) })
}

/** İlk sayfa çizildi: açık istekler bitince (ya da süre dolunca) logoyu kaldır. */
export function bootRouteReady() {
    if (done) return
    progress(70)        // sayfa çizildi
    progressCap(95)     // veriler beklenirken 95'e kadar yavaşça ilerle
    const tick = () => {
        if (done) return
        if (inflight === 0) return hide()
        setTimeout(tick, 50)
    }
    setTimeout(tick, 60) // sayfanın ilk efektleri isteklerini başlatabilsin
}
