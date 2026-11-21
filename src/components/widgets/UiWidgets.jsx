// Arayüz widget'ları (2026-11-13, Gökay: "opsiyonla ve ödeme yap, mesajlaşma, abonelik
// ve kontör kartları, kredi kartı ile abonelik, step by step bar, resim ekleme, döküman
// ekleme, tarih, zaman, saat, rezervasyon tarihi, iki tarih arası seçimler, data table").
// Widget Kütüphanesi W52–W63 (bkz. registry.jsx).
//
// Hepsi çalışır (seçim, yükleme önizlemesi, sıralama…) ama HİÇBİR VERİYİ SUNUCUYA
// GÖNDERMEZ: bir sayfaya eklenirken `onSubmit` / `onChange` gibi prop'larla bağlanır.
// Kart formu (W56) gerçek ödeme almaz; canlıda PayTR'nin kendi ödeme sayfası/iframe'i kullanılır.
import { useEffect, useMemo, useRef, useState } from "react"
import {
    Timer, CreditCard, Send, Paperclip, Check, ChevronLeft, ChevronRight, ImagePlus, Star, Trash2,
    FileText, Upload, X, CalendarDays, Clock, CalendarCheck, CalendarRange, Table2, Search, ArrowUpDown, ArrowUp, ArrowDown,
    Lock, ShieldCheck, Coins, Crown, Download, Wallet,
} from "lucide-react"
import { WidgetShell } from "@/components/widgets/WidgetShell.jsx"

const TL = n => `${Number(n || 0).toLocaleString("tr-TR")} ₺`
const btn = "h-10 rounded-md flex items-center justify-center gap-1.5 text-meta font-bold transition-colors disabled:opacity-40"
const yellow = `${btn} bg-brand hover:bg-brand-hover text-ink shadow-[inset_0_-2px_0_rgba(0,0,0,.12)]`
const ghost = `${btn} border border-gray-200 hover:bg-gray-50 text-ink`
const darkBg = "bg-[linear-gradient(160deg,var(--color-header)_45%,var(--color-header-line)_100%)]"
const inputCls = "w-full h-10 rounded-md border border-gray-200 bg-white px-3 text-body text-gray-900 placeholder:text-gray-400 outline-none focus:border-header focus:ring-4 focus:ring-header/10"

/* ───────── tarih yardımcıları (Pazartesi başlangıçlı, Türkçe) ───────── */
const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"]
const DAYS = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"]
const DAY_LONG = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"]
const sod = d => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const same = (a, b) => !!a && !!b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
const fmtDate = d => d ? `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` : "—"
const fmtShort = d => d ? `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}` : "—"
const TODAY = sod(new Date())

/** Ortak takvim. dayState(d) → { selected, edge, inRange, disabled, dot } */
function Calendar({ month, onMonth, onPick, dayState = () => ({}) }) {
    const first = new Date(month.getFullYear(), month.getMonth(), 1)
    const start = addDays(first, -((first.getDay() + 6) % 7))
    const days = Array.from({ length: 42 }, (_, i) => addDays(start, i))
    return (
        <div className="select-none">
            <div className="flex items-center justify-between mb-2">
                <button type="button" onClick={() => onMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} aria-label="Önceki ay"
                        className="w-8 h-8 rounded-md hover:bg-gray-100 flex items-center justify-center text-gray-600"><ChevronLeft size={16} /></button>
                <b className="text-body font-semibold text-gray-900">{MONTHS[month.getMonth()]} {month.getFullYear()}</b>
                <button type="button" onClick={() => onMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} aria-label="Sonraki ay"
                        className="w-8 h-8 rounded-md hover:bg-gray-100 flex items-center justify-center text-gray-600"><ChevronRight size={16} /></button>
            </div>
            <div className="grid grid-cols-7 text-center text-label font-semibold text-gray-400 mb-1">{DAYS.map(d => <span key={d}>{d}</span>)}</div>
            <div className="grid grid-cols-7 gap-y-0.5" role="grid">
                {days.map(d => {
                    const s = dayState(d)
                    const out = d.getMonth() !== month.getMonth()
                    const today = same(d, TODAY)
                    return (
                        <span key={d.toISOString()} className={`relative flex justify-center ${s.inRange ? "bg-brand-soft" : ""} ${s.edge === "start" ? "rounded-l-full" : ""} ${s.edge === "end" ? "rounded-r-full" : ""}`}>
                            <button type="button" disabled={s.disabled} onClick={() => onPick(d)}
                                    aria-label={fmtDate(d)} aria-pressed={!!s.selected}
                                    className={`relative w-9 h-9 rounded-full text-meta tabular-nums transition-colors ${
                                        s.selected ? "bg-ink text-brand font-bold"
                                            : s.disabled ? "text-gray-300 line-through cursor-not-allowed"
                                                : out ? "text-gray-300 hover:bg-gray-100"
                                                    : "text-gray-800 hover:bg-gray-100"} ${today && !s.selected ? "ring-1 ring-inset ring-header font-bold" : ""}`}>
                                {d.getDate()}
                                {s.dot && !s.selected && <span className={`absolute left-1/2 -translate-x-1/2 bottom-1 w-1 h-1 rounded-full ${s.dot === "busy" ? "bg-gray-300" : "bg-green-500"}`} />}
                            </button>
                        </span>
                    )
                })}
            </div>
        </div>
    )
}

/* ═════════════ W52 Opsiyonla ve ödeme yap ═════════════ */
export function OptionPayWidget({ data }) {
    const d = data || { title: "2020 Toyota Corolla 1.6 Vision", seller: "Ege Oto", price: 1185000, fee: 0 }
    const [mode, setMode] = useState("option")
    const [agree, setAgree] = useState(false)
    return (
        <WidgetShell icon={Wallet} title="Teklifi kabul et">
            <div className="rounded-md bg-gray-100 p-2.5">
                <b className="block text-meta font-semibold text-gray-900 truncate">{d.title}</b>
                <span className="text-label text-gray-500">{d.seller}</span>
            </div>
            <div role="radiogroup" aria-label="Kabul şekli" className="mt-2.5 grid grid-cols-2 gap-1.5">
                {[["option", Timer, "Opsiyonla", "7 gün ayır"], ["pay", CreditCard, "Ödeme yap", "Satışı tamamla"]].map(([k, I, t, s]) => (
                    <button key={k} type="button" role="radio" aria-checked={mode === k} onClick={() => setMode(k)}
                            className={`rounded-lg border-2 p-2.5 text-left transition-colors ${mode === k ? "border-ink bg-brand-soft" : "border-gray-200 hover:border-gray-300"}`}>
                        <I size={16} className="text-ink" aria-hidden="true" />
                        <b className="block mt-1 text-meta font-bold text-gray-900">{t}</b>
                        <span className="text-label text-gray-500">{s}</span>
                    </button>
                ))}
            </div>
            <dl className="mt-3 space-y-1 text-meta">
                <div className="flex justify-between"><dt className="text-gray-500">Teklif tutarı</dt><dd className="font-semibold tabular-nums text-gray-900">{TL(d.price)}</dd></div>
                <div className="flex justify-between"><dt className="text-gray-500">Hizmet bedeli</dt><dd className="font-semibold tabular-nums text-green-700">{d.fee ? TL(d.fee) : "Ücretsiz"}</dd></div>
                <div className="flex justify-between pt-1.5 border-t border-gray-100"><dt className="font-semibold text-gray-900">{mode === "option" ? "Şimdi ödenecek" : "Toplam"}</dt>
                    <dd className="text-emph font-extrabold tabular-nums text-gray-900">{mode === "option" ? "0 ₺" : TL(d.price + d.fee)}</dd></div>
            </dl>
            <p className="mt-2 text-label text-gray-500 leading-relaxed">
                {mode === "option" ? "Ürün 7 gün sizin için ayrılır, diğer teklifler askıya alınır. Bu sürede aracı görüp ekspertiz yaptırabilirsiniz."
                    : "Ödeme, satış onayından sonra güvenli ödeme ile satıcıya aktarılır."}
            </p>
            <label className="mt-2 flex items-start gap-2 text-label text-gray-700">
                <input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} className="mt-0.5 accent-ink" />
                Ön bilgilendirme ve opsiyon koşullarını okudum.
            </label>
            <button type="button" disabled={!agree} className={`${yellow} w-full mt-2.5`}>
                {mode === "option" ? <><Timer size={14} aria-hidden="true" /> 7 gün opsiyonla</> : <><Lock size={14} aria-hidden="true" /> Güvenli ödeme yap</>}
            </button>
        </WidgetShell>
    )
}

/* ═════════════ W53 Mesajlaşma ═════════════ */
export function ChatWidget({ data }) {
    const d = data || {
        peer: "Ege Oto", context: "Teklif · 2020 Corolla 1.6 Vision",
        messages: [
            { me: false, t: "Merhaba, teklifimizi incelediniz mi? Araç showroomda, istediğiniz gün bakabilirsiniz.", at: "14:02" },
            { me: true, t: "Merhaba, cumartesi öğleden sonra uygun musunuz?", at: "14:05" },
            { me: false, t: "Cumartesi 14:00 olur. Ekspertiz için de yanınızda gelebiliriz.", at: "14:06" },
        ],
    }
    const [msgs, setMsgs] = useState(d.messages)
    const [text, setText] = useState("")
    const endRef = useRef(null)
    useEffect(() => { endRef.current?.scrollIntoView({ block: "nearest" }) }, [msgs])
    const send = t => {
        const v = (t ?? text).trim(); if (!v) return
        const now = new Date()
        setMsgs(m => [...m, { me: true, t: v, at: `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}` }])
        setText("")
    }
    return (
        <section className="bg-white rounded-lg shadow-sm overflow-hidden flex flex-col h-[440px]" aria-label="Mesajlaşma">
            <header className={`${darkBg} text-white px-3.5 py-2.5 flex items-center gap-2.5`}>
                <span className="relative w-9 h-9 rounded-xl bg-white/10 text-brand flex items-center justify-center text-meta font-extrabold">
                    {d.peer.slice(0, 2).toLocaleUpperCase("tr-TR")}
                    <span className="absolute -right-0.5 -bottom-0.5 w-2.5 h-2.5 rounded-full bg-green-500 ring-2 ring-header" />
                </span>
                <span className="min-w-0">
                    <b className="block text-meta font-semibold">{d.peer}</b>
                    <span className="block text-label text-white/60 truncate">{d.context}</span>
                </span>
            </header>
            <ol className="flex-1 overflow-y-auto px-3 py-3 space-y-2 bg-gray-50">
                <li className="text-center"><span className="text-label text-gray-400 bg-white rounded-full px-2 py-0.5 shadow-sm">Bugün</span></li>
                {msgs.map((m, i) => (
                    <li key={i} className={`flex ${m.me ? "justify-end" : "justify-start"}`}>
                        <span className={`max-w-[80%] rounded-2xl px-3 py-2 text-meta leading-relaxed shadow-sm ${m.me ? "bg-brand text-ink rounded-br-md" : "bg-white text-gray-800 rounded-bl-md"}`}>
                            {m.t}
                            <span className={`block text-right text-[10px] mt-0.5 ${m.me ? "text-ink/55" : "text-gray-400"}`}>{m.at}{m.me && " ✓✓"}</span>
                        </span>
                    </li>
                ))}
                <li ref={endRef} />
            </ol>
            <div className="px-3 pt-2 flex gap-1.5 overflow-x-auto hide-scrollbar bg-white">
                {["Uygunum", "Konum atar mısınız?", "Ekspertiz raporu var mı?"].map(q => (
                    <button key={q} type="button" onClick={() => send(q)} className="shrink-0 h-7 px-2.5 rounded-full border border-gray-200 text-label font-semibold text-gray-700 hover:border-ink">{q}</button>
                ))}
            </div>
            <form onSubmit={e => { e.preventDefault(); send() }} className="p-2.5 flex items-center gap-1.5 bg-white">
                <button type="button" aria-label="Dosya ekle" className="w-9 h-9 rounded-md text-gray-400 hover:text-ink hover:bg-gray-100 flex items-center justify-center"><Paperclip size={16} /></button>
                <label htmlFor="chat-w-input" className="sr-only">Mesaj</label>
                <input id="chat-w-input" value={text} onChange={e => setText(e.target.value)} placeholder="Mesaj yazın…" autoComplete="off"
                       className="flex-1 min-w-0 h-9 rounded-full bg-gray-100 px-3.5 text-meta outline-none focus:ring-2 focus:ring-header/20" />
                <button type="submit" disabled={!text.trim()} aria-label="Gönder" className="w-9 h-9 rounded-full bg-ink text-brand flex items-center justify-center disabled:opacity-40"><Send size={15} /></button>
            </form>
        </section>
    )
}

/* ═════════════ W54 Abonelik paketleri ═════════════ */
export function PlanCardsWidget({ data }) {
    const plans = data?.plans || [
        { key: "free", name: "Bireysel", price: 0, desc: "Ara sıra satanlar için", features: ["3 ilan", "Ayda 5 teklif", "Radar (3 takip)"] },
        { key: "pro", name: "Galeri Pro", price: 1490, desc: "Galeri ve emlak ofisleri", features: ["50 ilan", "Sınırsız teklif", "Eşleşme bildirimi", "Onaylı uzman rozeti"], hot: true },
        { key: "corp", name: "Kurumsal", price: 3990, desc: "Çok şubeli işletmeler", features: ["Sınırsız ilan", "Sınırsız teklif", "5 kullanıcı", "Öncelikli destek"] },
    ]
    const [yearly, setYearly] = useState(false)
    const [sel, setSel] = useState("pro")
    const price = p => yearly ? Math.round(p.price * 12 * 0.8) : p.price
    return (
        <section className="bg-white rounded-lg shadow-sm p-3.5" aria-label="Abonelik paketleri">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h3 className="flex items-center gap-2 text-emph font-semibold text-gray-900"><Crown size={16} aria-hidden="true" /> Abonelik paketleri</h3>
                <div role="radiogroup" aria-label="Dönem" className="flex p-0.5 rounded-lg bg-gray-100">
                    {[[false, "Aylık"], [true, "Yıllık · %20 indirim"]].map(([v, l]) => (
                        <button key={l} type="button" role="radio" aria-checked={yearly === v} onClick={() => setYearly(v)}
                                className={`h-7 px-2.5 rounded-md text-label font-semibold ${yearly === v ? "bg-header text-white" : "text-gray-600"}`}>{l}</button>
                    ))}
                </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {plans.map(p => {
                    const on = sel === p.key
                    return (
                        <button key={p.key} type="button" onClick={() => setSel(p.key)} aria-pressed={on}
                                className={`relative text-left rounded-lg border-2 overflow-hidden transition-all ${on ? "border-ink shadow-lg -translate-y-0.5" : "border-gray-200 hover:border-gray-300"}`}>
                            {p.hot && <span className="absolute top-2 right-2 rounded-full bg-brand text-ink text-[10px] font-extrabold px-2 py-0.5">En çok tercih</span>}
                            <span className={`block p-3 ${p.hot ? `${darkBg} text-white` : "bg-gray-50"}`}>
                                <b className="block text-emph font-bold">{p.name}</b>
                                <span className={`block text-label ${p.hot ? "text-white/65" : "text-gray-500"}`}>{p.desc}</span>
                                <span className="mt-2 flex items-end gap-1">
                                    <b className={`text-[24px] font-extrabold leading-none tabular-nums ${p.hot ? "text-brand" : "text-gray-900"}`}>{p.price ? TL(price(p)) : "Ücretsiz"}</b>
                                    {p.price > 0 && <span className={`text-label pb-0.5 ${p.hot ? "text-white/60" : "text-gray-500"}`}>/{yearly ? "yıl" : "ay"}</span>}
                                </span>
                            </span>
                            <ul className="p-3 space-y-1.5">
                                {p.features.map(f => <li key={f} className="flex items-center gap-1.5 text-meta text-gray-700"><Check size={13} strokeWidth={3} className="text-green-600 shrink-0" aria-hidden="true" />{f}</li>)}
                            </ul>
                        </button>
                    )
                })}
            </div>
            <button type="button" className={`${yellow} w-full mt-3`}>{plans.find(p => p.key === sel)?.name} paketine geç</button>
        </section>
    )
}

/* ═════════════ W55 Kontör paketleri ═════════════ */
export function CreditPacksWidget({ data }) {
    const packs = data?.packs || [{ n: 10, price: 250 }, { n: 25, price: 550 }, { n: 50, price: 950, best: true }, { n: 100, price: 1690 }]
    const balance = data?.balance ?? 7
    const [sel, setSel] = useState(2)
    return (
        <WidgetShell icon={Coins} title="Teklif kontörü">
            <div className="flex items-center justify-between rounded-md bg-gray-100 px-3 py-2 mb-2.5">
                <span className="text-meta text-gray-600">Mevcut bakiye</span>
                <b className="text-emph font-extrabold text-gray-900 tabular-nums">{balance} kontör</b>
            </div>
            <div role="radiogroup" aria-label="Kontör paketi" className="grid grid-cols-2 gap-1.5">
                {packs.map((p, i) => (
                    <button key={p.n} type="button" role="radio" aria-checked={sel === i} onClick={() => setSel(i)}
                            className={`relative rounded-lg border-2 p-2.5 text-left transition-colors ${sel === i ? "border-ink bg-brand-soft" : "border-gray-200 hover:border-gray-300"}`}>
                        {p.best && <span className="absolute -top-2 right-2 rounded-full bg-ink text-brand text-[10px] font-extrabold px-1.5 py-px">Avantajlı</span>}
                        <b className="block text-title font-extrabold text-gray-900 tabular-nums leading-none">{p.n}</b>
                        <span className="text-label text-gray-500">teklif</span>
                        <span className="block mt-1.5 text-meta font-bold text-gray-900 tabular-nums">{TL(p.price)}</span>
                        <span className="text-label text-gray-400 tabular-nums">tanesi {TL(Math.round(p.price / p.n))}</span>
                    </button>
                ))}
            </div>
            <button type="button" className={`${yellow} w-full mt-2.5`}>{packs[sel].n} kontör al · {TL(packs[sel].price)}</button>
            <p className="mt-1.5 text-label text-gray-500 text-center">Kontörler süresizdir; kabul edilmeyen teklifin kontörü iade edilir.</p>
        </WidgetShell>
    )
}

/* ═════════════ W56 Kredi kartı ile abonelik ═════════════ */
const brandOf = n => /^4/.test(n) ? "VISA" : /^(5[1-5]|2[2-7])/.test(n) ? "Mastercard" : /^9792/.test(n) ? "Troy" : /^3[47]/.test(n) ? "Amex" : ""
export function CardPaymentWidget({ data }) {
    const plan = data || { name: "Galeri Pro · Aylık", price: 1490 }
    const [num, setNum] = useState(""), [name, setName] = useState(""), [exp, setExp] = useState(""), [cvc, setCvc] = useState("")
    const [flip, setFlip] = useState(false)
    const digits = num.replace(/\D/g, "")
    const ok = digits.length >= 15 && name.trim().length > 3 && /^(0[1-9]|1[0-2])\/\d{2}$/.test(exp) && cvc.length >= 3
    return (
        <WidgetShell icon={CreditCard} tone="slate" title="Kartla abone ol">
            <div className="[perspective:900px] mb-3">
                <div className={`relative h-[150px] transition-transform duration-500 [transform-style:preserve-3d] ${flip ? "[transform:rotateY(180deg)]" : ""}`}>
                    <div className={`absolute inset-0 rounded-xl ${darkBg} text-white p-3.5 flex flex-col justify-between shadow-lg [backface-visibility:hidden]`}>
                        <span className="flex justify-between items-start">
                            <span className="w-9 h-7 rounded bg-brand/90" aria-hidden="true" />
                            <b className="text-meta font-extrabold italic">{brandOf(digits) || "KART"}</b>
                        </span>
                        <span className="text-[17px] font-semibold tracking-[0.12em] tabular-nums">{(digits.padEnd(16, "•").match(/.{1,4}/g) || []).join(" ")}</span>
                        <span className="flex justify-between text-label uppercase">
                            <span className="truncate max-w-[70%]">{name || "AD SOYAD"}</span><span className="tabular-nums">{exp || "AA/YY"}</span>
                        </span>
                    </div>
                    <div className="absolute inset-0 rounded-xl bg-header text-white shadow-lg [backface-visibility:hidden] [transform:rotateY(180deg)] overflow-hidden">
                        <span className="block h-9 bg-ink mt-5" />
                        <span className="mt-3 mx-3.5 h-8 rounded bg-white text-ink flex items-center justify-end px-2 text-meta font-bold tabular-nums">{cvc || "•••"}</span>
                    </div>
                </div>
            </div>
            <form onSubmit={e => e.preventDefault()} className="space-y-2">
                <label className="block"><span className="text-label font-medium text-gray-700">Kart numarası</span>
                    <input inputMode="numeric" autoComplete="cc-number" value={(digits.match(/.{1,4}/g) || []).join(" ")} onChange={e => setNum(e.target.value.replace(/\D/g, "").slice(0, 16))} onFocus={() => setFlip(false)} placeholder="0000 0000 0000 0000" className={`${inputCls} tabular-nums`} /></label>
                <label className="block"><span className="text-label font-medium text-gray-700">Kart üzerindeki ad</span>
                    <input autoComplete="cc-name" value={name} onChange={e => setName(e.target.value.toLocaleUpperCase("tr-TR"))} onFocus={() => setFlip(false)} placeholder="AD SOYAD" className={inputCls} /></label>
                <div className="grid grid-cols-2 gap-2">
                    <label className="block"><span className="text-label font-medium text-gray-700">Son kullanma</span>
                        <input inputMode="numeric" autoComplete="cc-exp" value={exp} placeholder="AA/YY" onFocus={() => setFlip(false)} className={`${inputCls} tabular-nums`}
                               onChange={e => { const v = e.target.value.replace(/\D/g, "").slice(0, 4); setExp(v.length > 2 ? `${v.slice(0, 2)}/${v.slice(2)}` : v) }} /></label>
                    <label className="block"><span className="text-label font-medium text-gray-700">CVC</span>
                        <input inputMode="numeric" autoComplete="cc-csc" value={cvc} onChange={e => setCvc(e.target.value.replace(/\D/g, "").slice(0, 4))} onFocus={() => setFlip(true)} onBlur={() => setFlip(false)} placeholder="•••" className={`${inputCls} tabular-nums`} /></label>
                </div>
                <div className="flex justify-between items-center rounded-md bg-gray-100 px-3 py-2 text-meta">
                    <span className="text-gray-600">{plan.name}</span><b className="tabular-nums text-gray-900">{TL(plan.price)}</b>
                </div>
                <button type="submit" disabled={!ok} className={`${yellow} w-full`}><Lock size={14} aria-hidden="true" /> 3D Secure ile öde</button>
                <p className="flex items-center justify-center gap-1.5 text-label text-gray-500"><ShieldCheck size={12} aria-hidden="true" /> Kart bilgileri bizde saklanmaz; ödeme PayTR altyapısıyla alınır.</p>
            </form>
        </WidgetShell>
    )
}

/* ═════════════ W57 Adım adım çubuğu ═════════════ */
export function StepperWidget({ data }) {
    const steps = data?.steps || ["Kategori", "Detaylar", "Konum", "Fotoğraf", "Önizleme"]
    const [cur, setCur] = useState(1)
    return (
        <section className="bg-white rounded-lg shadow-sm p-3.5" aria-label="Adımlar">
            <div className="flex items-center justify-between mb-2 sm:hidden">
                <b className="text-meta font-semibold text-gray-900">{steps[cur]}</b><span className="text-label text-gray-500 tabular-nums">Adım {cur + 1}/{steps.length}</span>
            </div>
            <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden sm:hidden"><span className="block h-full bg-brand-hover transition-all" style={{ width: `${((cur + 1) / steps.length) * 100}%` }} /></div>
            <ol className="hidden sm:flex items-start">
                {steps.map((s, i) => {
                    const done = i < cur, on = i === cur
                    return (
                        <li key={s} className="flex-1 flex flex-col items-center relative">
                            {i > 0 && <span aria-hidden="true" className={`absolute top-4 right-1/2 w-full h-1 -translate-y-1/2 ${i <= cur ? "bg-header" : "bg-gray-200"}`} />}
                            <button type="button" onClick={() => i <= cur && setCur(i)} aria-current={on ? "step" : undefined}
                                    className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center text-meta font-extrabold transition-all ${
                                        done ? "bg-header text-white" : on ? "bg-brand text-ink ring-4 ring-brand-soft scale-110" : "bg-white border-2 border-gray-200 text-gray-400"}`}>
                                {done ? <Check size={14} strokeWidth={3} aria-hidden="true" /> : i + 1}
                            </button>
                            <span className={`mt-1.5 text-label text-center ${on ? "font-bold text-gray-900" : done ? "font-semibold text-gray-700" : "text-gray-400"}`}>{s}</span>
                        </li>
                    )
                })}
            </ol>
            <div className="mt-4 flex justify-between gap-2">
                <button type="button" disabled={cur === 0} onClick={() => setCur(c => c - 1)} className={`${ghost} px-4`}><ChevronLeft size={14} aria-hidden="true" /> Geri</button>
                <button type="button" onClick={() => setCur(c => Math.min(steps.length - 1, c + 1))} className={`${yellow} px-4`}>
                    {cur === steps.length - 1 ? "Yayınla" : "Devam"} {cur < steps.length - 1 && <ChevronRight size={14} aria-hidden="true" />}
                </button>
            </div>
        </section>
    )
}

/* ═════════════ W58 Resim ekleme ═════════════ */
const SAMPLE_IMGS = [
    { id: "s1", sample: "linear-gradient(135deg,var(--color-header),var(--color-ink))", name: "on.jpg" },
    { id: "s2", sample: "linear-gradient(135deg,var(--color-brand),var(--color-brand-hover))", name: "yan.jpg" },
    { id: "s3", sample: "linear-gradient(135deg,var(--color-gray-400),var(--color-gray-600))", name: "ic.jpg" },
]
export function ImageUploadWidget({ max = 10, onChange }) {
    const [imgs, setImgs] = useState(SAMPLE_IMGS)
    const [drag, setDrag] = useState(false)
    const inputRef = useRef(null)
    useEffect(() => () => imgs.forEach(i => i.url && URL.revokeObjectURL(i.url)), []) // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => { onChange?.(imgs) }, [imgs, onChange])
    const add = files => {
        const list = [...files].filter(f => f.type.startsWith("image/")).slice(0, max - imgs.length)
        setImgs(cur => [...cur, ...list.map(f => ({ id: `${f.name}-${f.size}-${Math.random()}`, url: URL.createObjectURL(f), name: f.name, file: f }))])
    }
    const remove = id => setImgs(cur => { const x = cur.find(i => i.id === id); x?.url && URL.revokeObjectURL(x.url); return cur.filter(i => i.id !== id) })
    const cover = id => setImgs(cur => [cur.find(i => i.id === id), ...cur.filter(i => i.id !== id)])
    return (
        <WidgetShell icon={ImagePlus} title="Fotoğraflar">
            <div onDragOver={e => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)}
                 onDrop={e => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files) }}
                 onClick={() => inputRef.current?.click()} role="button" tabIndex={0} onKeyDown={e => (e.key === "Enter" || e.key === " ") && inputRef.current?.click()}
                 className={`rounded-lg border-2 border-dashed p-4 text-center cursor-pointer transition-colors ${drag ? "border-brand-hover bg-brand-soft" : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"}`}>
                <ImagePlus size={22} className="mx-auto text-gray-400" aria-hidden="true" />
                <b className="block mt-1 text-meta font-semibold text-gray-900">Fotoğrafları sürükleyin ya da seçin</b>
                <span className="text-label text-gray-500">JPG / PNG · en fazla {max} fotoğraf · {imgs.length}/{max}</span>
                <input ref={inputRef} type="file" accept="image/*" multiple hidden onChange={e => { add(e.target.files); e.target.value = "" }} />
            </div>
            {imgs.length > 0 && (
                <ul className="mt-2.5 grid grid-cols-3 gap-1.5">
                    {imgs.map((im, i) => (
                        <li key={im.id} className="relative aspect-[4/3] rounded-md overflow-hidden group bg-gray-100" style={im.sample ? { background: im.sample } : undefined}>
                            {im.url && <img src={im.url} alt={im.name} className="w-full h-full object-cover" />}
                            {i === 0 && <span className="absolute left-1 top-1 rounded bg-brand text-ink text-[10px] font-extrabold px-1.5 py-px">Kapak</span>}
                            <span className="absolute inset-x-0 bottom-0 flex justify-end gap-1 p-1 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                                {i > 0 && <button type="button" onClick={() => cover(im.id)} aria-label="Kapak yap" className="w-6 h-6 rounded bg-white/90 text-ink flex items-center justify-center"><Star size={12} /></button>}
                                <button type="button" onClick={() => remove(im.id)} aria-label="Sil" className="w-6 h-6 rounded bg-white/90 text-red-600 flex items-center justify-center"><Trash2 size={12} /></button>
                            </span>
                        </li>
                    ))}
                </ul>
            )}
            <p className="mt-2 text-label text-gray-500">İlk fotoğraf kapak olur. Fotoğraflar yayından önce kontrol edilir.</p>
        </WidgetShell>
    )
}

/* ═════════════ W59 Döküman ekleme ═════════════ */
const kb = b => b > 1048576 ? `${(b / 1048576).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(b / 1024))} KB`
export function DocumentUploadWidget({ accept = ".pdf,.jpg,.jpeg,.png", maxMb = 10, onChange }) {
    const [docs, setDocs] = useState([{ id: "d1", name: "Ekspertiz raporu.pdf", size: 1258291, progress: 100 }, { id: "d2", name: "Ruhsat.jpg", size: 412000, progress: 100 }])
    const [drag, setDrag] = useState(false)
    const [err, setErr] = useState("")
    const inputRef = useRef(null)
    useEffect(() => { onChange?.(docs) }, [docs, onChange])
    const add = files => {
        setErr("")
        const ok = [...files].filter(f => { if (f.size > maxMb * 1048576) { setErr(`${f.name} ${maxMb} MB'tan büyük.`); return false } return true })
        ok.forEach(f => {
            const id = `${f.name}-${Math.random()}`
            setDocs(d => [...d, { id, name: f.name, size: f.size, progress: 0, file: f }])
            let p = 0
            const t = setInterval(() => { p += 20; setDocs(d => d.map(x => x.id === id ? { ...x, progress: Math.min(100, p) } : x)); if (p >= 100) clearInterval(t) }, 180)
        })
    }
    return (
        <WidgetShell icon={FileText} tone="slate" title="Belgeler">
            <div onDragOver={e => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)} onDrop={e => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files) }}
                 className={`rounded-lg border-2 border-dashed px-3 py-3 flex items-center gap-3 transition-colors ${drag ? "border-brand-hover bg-brand-soft" : "border-gray-200"}`}>
                <span className="w-9 h-9 rounded-md bg-gray-100 text-gray-500 flex items-center justify-center shrink-0"><Upload size={16} aria-hidden="true" /></span>
                <span className="flex-1 min-w-0">
                    <b className="block text-meta font-semibold text-gray-900">Belge sürükleyin</b>
                    <span className="text-label text-gray-500">PDF, JPG, PNG · en fazla {maxMb} MB</span>
                </span>
                <button type="button" onClick={() => inputRef.current?.click()} className="h-8 px-3 rounded-md bg-ink text-white text-label font-bold hover:bg-gray-800">Seç</button>
                <input ref={inputRef} type="file" accept={accept} multiple hidden onChange={e => { add(e.target.files); e.target.value = "" }} />
            </div>
            {err && <p className="mt-1.5 text-label text-red-600" role="alert">{err}</p>}
            <ul className="mt-2 divide-y divide-gray-100">
                {docs.map(d => {
                    const pdf = /\.pdf$/i.test(d.name)
                    return (
                        <li key={d.id} className="flex items-center gap-2.5 py-2">
                            <span className={`w-8 h-9 rounded flex items-center justify-center text-[9px] font-extrabold shrink-0 ${pdf ? "bg-red-50 text-red-600" : "bg-gray-100 text-gray-600"}`}>{(d.name.split(".").pop() || "").toUpperCase().slice(0, 4)}</span>
                            <span className="flex-1 min-w-0">
                                <span className="block text-meta font-semibold text-gray-900 truncate">{d.name}</span>
                                {d.progress < 100
                                    ? <span className="mt-1 block h-1 rounded bg-gray-100 overflow-hidden"><span className="block h-full bg-brand-hover transition-all" style={{ width: `${d.progress}%` }} /></span>
                                    : <span className="flex items-center gap-1 text-label text-gray-500">{kb(d.size)} · <Check size={11} className="text-green-600" aria-hidden="true" /> Yüklendi</span>}
                            </span>
                            <button type="button" onClick={() => setDocs(x => x.filter(y => y.id !== d.id))} aria-label={`${d.name} sil`} className="w-7 h-7 rounded-md text-gray-400 hover:text-red-600 hover:bg-gray-100 flex items-center justify-center"><X size={14} /></button>
                        </li>
                    )
                })}
            </ul>
        </WidgetShell>
    )
}

/* ═════════════ W60 Tarih ve saat ═════════════ */
const slotsBetween = (from = 9, to = 18, step = 30) => {
    const out = []
    for (let m = from * 60; m < to * 60; m += step) out.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`)
    return out
}
export function DateTimeWidget({ onChange }) {
    const [month, setMonth] = useState(new Date(TODAY.getFullYear(), TODAY.getMonth(), 1))
    const [date, setDate] = useState(addDays(TODAY, 2))
    const [time, setTime] = useState("14:30")
    useEffect(() => { onChange?.({ date, time }) }, [date, time, onChange])
    const [h, m] = time.split(":").map(Number)
    const setHM = (hh, mm) => setTime(`${String((hh + 24) % 24).padStart(2, "0")}:${String((mm + 60) % 60).padStart(2, "0")}`)
    return (
        <WidgetShell icon={CalendarDays} title="Tarih ve saat">
            <Calendar month={month} onMonth={setMonth} onPick={setDate} dayState={d => ({ selected: same(d, date), disabled: d < TODAY })} />
            <div className="mt-3 flex items-center gap-3">
                <Clock size={16} className="text-gray-400 shrink-0" aria-hidden="true" />
                <div className="flex items-center gap-1" aria-label="Saat seçimi">
                    {[[h, v => setHM(v, m), "Saat"], [m, v => setHM(h, v), "Dakika"]].map(([val, set, l], i) => (
                        <span key={l} className="flex items-center gap-1">
                            {i === 1 && <b className="text-title text-gray-400">:</b>}
                            <span className="flex flex-col items-center rounded-md border border-gray-200">
                                <button type="button" onClick={() => set(val + (i ? 15 : 1))} aria-label={`${l} arttır`} className="w-11 h-5 text-gray-400 hover:text-ink"><ChevronLeft size={12} className="mx-auto rotate-90" /></button>
                                <b className="text-title font-extrabold tabular-nums text-gray-900 leading-tight">{String(val).padStart(2, "0")}</b>
                                <button type="button" onClick={() => set(val - (i ? 15 : 1))} aria-label={`${l} azalt`} className="w-11 h-5 text-gray-400 hover:text-ink"><ChevronLeft size={12} className="mx-auto -rotate-90" /></button>
                            </span>
                        </span>
                    ))}
                </div>
                <span className="flex-1 text-right text-label text-gray-500">24 saat</span>
            </div>
            <p className="mt-3 rounded-md bg-brand-soft px-3 py-2 text-meta text-gray-900">
                <b>{fmtDate(date)}</b>, {DAY_LONG[date.getDay()]} · saat <b className="tabular-nums">{time}</b>
            </p>
        </WidgetShell>
    )
}

/* ═════════════ W61 Rezervasyon (randevu) ═════════════ */
export function ReservationWidget({ data, onBook }) {
    const title = data?.title || "Ekspertiz randevusu · Bornova Oto Ekspertiz"
    const [month, setMonth] = useState(new Date(TODAY.getFullYear(), TODAY.getMonth(), 1))
    const [date, setDate] = useState(null)
    const [slot, setSlot] = useState(null)
    // Örnek doluluk: pazar kapalı, her günün bazı saatleri dolu (gerçekte sunucudan gelir).
    const closed = d => d.getDay() === 0 || d < TODAY || d > addDays(TODAY, 45)
    const busySlots = useMemo(() => date ? slotsBetween(9, 18, 60).filter((_, i) => (date.getDate() + i) % 3 === 0) : [], [date])
    const done = date && slot
    return (
        <WidgetShell icon={CalendarCheck} tone="slate" title="Randevu al">
            <p className="text-label text-gray-500 -mt-1 mb-2 truncate">{title}</p>
            <Calendar month={month} onMonth={setMonth} onPick={d => { setDate(d); setSlot(null) }}
                      dayState={d => ({ selected: same(d, date), disabled: closed(d), dot: closed(d) ? null : (d.getDate() % 5 === 0 ? "busy" : "free") })} />
            <p className="mt-1.5 flex items-center gap-3 text-label text-gray-500">
                <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-green-500" />Müsait</span>
                <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-gray-300" />Az yer</span>
                <span>Pazar kapalı</span>
            </p>
            {date && (
                <div className="mt-3">
                    <b className="block text-meta font-semibold text-gray-900 mb-1.5">{fmtDate(date)} · saat seçin</b>
                    <div className="grid grid-cols-3 gap-1.5">
                        {slotsBetween(9, 18, 60).map(s => {
                            const busy = busySlots.includes(s)
                            return (
                                <button key={s} type="button" disabled={busy} onClick={() => setSlot(s)} aria-pressed={slot === s}
                                        className={`h-8 rounded-md text-meta font-semibold tabular-nums transition-colors ${
                                            slot === s ? "bg-ink text-brand" : busy ? "bg-gray-100 text-gray-300 line-through" : "border border-gray-200 text-gray-800 hover:border-ink"}`}>{s}</button>
                            )
                        })}
                    </div>
                </div>
            )}
            <button type="button" disabled={!done} onClick={() => onBook?.({ date, slot })} className={`${yellow} w-full mt-3`}>
                {done ? `${fmtShort(date)} · ${slot} randevusunu onayla` : "Gün ve saat seçin"}
            </button>
        </WidgetShell>
    )
}

/* ═════════════ W62 İki tarih arası ═════════════ */
export function DateRangeWidget({ onChange }) {
    const [month, setMonth] = useState(new Date(TODAY.getFullYear(), TODAY.getMonth(), 1))
    const [range, setRange] = useState({ from: addDays(TODAY, -9), to: TODAY })
    useEffect(() => { onChange?.(range) }, [range, onChange])
    const pick = d => setRange(r => (!r.from || r.to) ? { from: d, to: null } : d < r.from ? { from: d, to: r.from } : { from: r.from, to: d })
    const end = range.to
    const lo = range.from && end && end < range.from ? end : range.from
    const hi = range.from && end && end < range.from ? range.from : end
    const days = range.from && range.to ? Math.round((range.to - range.from) / 86400000) + 1 : null
    const presets = [["Son 7 gün", -6, 0], ["Son 30 gün", -29, 0], ["Bu ay", "m", 0], ["Gelecek 7 gün", 0, 6]]
    const applyPreset = ([, a, b]) => {
        if (a === "m") { setRange({ from: new Date(TODAY.getFullYear(), TODAY.getMonth(), 1), to: TODAY }); setMonth(new Date(TODAY.getFullYear(), TODAY.getMonth(), 1)); return }
        setRange({ from: addDays(TODAY, a), to: addDays(TODAY, b) })
    }
    return (
        <WidgetShell icon={CalendarRange} title="Tarih aralığı">
            <div className="flex flex-wrap gap-1.5 mb-2.5">
                {presets.map(p => <button key={p[0]} type="button" onClick={() => applyPreset(p)} className="h-7 px-2.5 rounded-full border border-gray-200 text-label font-semibold text-gray-700 hover:border-ink">{p[0]}</button>)}
            </div>
            <div>
                <Calendar month={month} onMonth={setMonth} onPick={pick}
                          dayState={d => {
                              const isLo = same(d, lo), isHi = same(d, hi)
                              const inR = lo && hi && d > lo && d < hi
                              return { selected: isLo || isHi, inRange: inR || ((isLo || isHi) && lo && hi && !same(lo, hi)), edge: isLo ? "start" : isHi ? "end" : null }
                          }} />
            </div>
            <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center">
                <span className="rounded-md bg-gray-100 py-1.5"><span className="block text-label text-gray-500">Başlangıç</span><b className="text-meta text-gray-900">{fmtShort(range.from)}</b></span>
                <ArrowRightThin />
                <span className="rounded-md bg-gray-100 py-1.5"><span className="block text-label text-gray-500">Bitiş</span><b className="text-meta text-gray-900">{range.to ? fmtShort(range.to) : "seçin"}</b></span>
            </div>
            {days && <p className="mt-2 text-center text-label text-gray-500"><b className="text-gray-900 tabular-nums">{days}</b> gün seçildi</p>}
        </WidgetShell>
    )
}
const ArrowRightThin = () => <ChevronRight size={16} className="text-gray-400" aria-hidden="true" />

/* ═════════════ W63 Veri tablosu ═════════════ */
const ROWS = [
    ["T-1048", "BMW 3.20i, 2018+", "İstanbul", "Otomobil", 3, "active", "2026-11-12"],
    ["T-1047", "Kiralık 3+1, Çankaya", "Ankara", "Kiralık Daire", 0, "active", "2026-11-12"],
    ["T-1046", "Toyota Corolla Hybrid", "İzmir", "Otomobil", 5, "matched", "2026-11-11"],
    ["T-1045", "Satılık 2+1, deniz manzaralı", "Antalya", "Satılık Daire", 1, "active", "2026-11-10"],
    ["T-1044", "Ford Transit Custom", "Konya", "Ticari Araç", 2, "completed", "2026-11-09"],
    ["T-1043", "Satılık arsa, Urla", "İzmir", "Arsa", 4, "completed", "2026-11-08"],
    ["T-1042", "Honda PCX 125", "Bursa", "Motosiklet", 6, "expired", "2026-11-05"],
    ["T-1041", "Renault Clio 1.0 TCe", "Bursa", "Otomobil", 2, "active", "2026-11-04"],
    ["T-1040", "Kiralık 1+1, Kadıköy", "İstanbul", "Kiralık Daire", 7, "completed", "2026-11-02"],
    ["T-1039", "Fiat Egea Cross", "Kocaeli", "Otomobil", 0, "cancelled", "2026-10-30"],
    ["T-1038", "Devremülk, Kuşadası", "Aydın", "Devremülk", 1, "active", "2026-10-29"],
].map(([id, title, il, cat, offers, status, date]) => ({ id, title, il, cat, offers, status, date }))
const ST = { active: ["Aktif", "bg-green-50 text-green-700"], matched: ["Ön anlaşma", "bg-brand-soft text-ink"], completed: ["Tamamlandı", "bg-header text-white"], expired: ["Süresi doldu", "bg-gray-100 text-gray-500"], cancelled: ["İptal", "bg-gray-100 text-gray-500"] }
const COLS = [["id", "No"], ["title", "Talep"], ["il", "İl"], ["cat", "Kategori"], ["offers", "Teklif"], ["status", "Durum"], ["date", "Tarih"]]
export function DataTableWidget({ rows = ROWS, pageSize = 6 }) {
    const [q, setQ] = useState("")
    const [status, setStatus] = useState("")
    const [sort, setSort] = useState({ key: "date", dir: "desc" })
    const [page, setPage] = useState(0)
    const [sel, setSel] = useState(() => new Set())
    const norm = t => String(t).toLocaleLowerCase("tr-TR")
    const filtered = useMemo(() => rows
        .filter(r => (!status || r.status === status) && (!q || [r.id, r.title, r.il, r.cat].some(v => norm(v).includes(norm(q)))))
        .sort((a, b) => { const x = a[sort.key], y = b[sort.key]; const c = typeof x === "number" ? x - y : String(x).localeCompare(String(y), "tr"); return sort.dir === "asc" ? c : -c }),
    [rows, q, status, sort]) // eslint-disable-line react-hooks/exhaustive-deps
    const pages = Math.max(1, Math.ceil(filtered.length / pageSize))
    const p = Math.min(page, pages - 1)
    const shown = filtered.slice(p * pageSize, p * pageSize + pageSize)
    const allOn = shown.length > 0 && shown.every(r => sel.has(r.id))
    const toggle = id => setSel(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })
    const toggleAll = () => setSel(s => { const n = new Set(s); shown.forEach(r => allOn ? n.delete(r.id) : n.add(r.id)); return n })
    const sortBy = key => setSort(s => ({ key, dir: s.key === key && s.dir === "asc" ? "desc" : "asc" }))
    return (
        <section className="bg-white rounded-lg shadow-sm overflow-hidden" aria-label="Veri tablosu">
            <header className="flex flex-wrap items-center gap-2 px-3.5 py-3 border-b border-gray-100">
                <h3 className="flex items-center gap-2 text-emph font-semibold text-gray-900 mr-auto">
                    <span className="w-7 h-7 rounded-md bg-header text-white flex items-center justify-center"><Table2 size={14} aria-hidden="true" /></span> Talepler
                </h3>
                <label className="relative">
                    <span className="sr-only">Tabloda ara</span>
                    <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
                    <input value={q} onChange={e => { setQ(e.target.value); setPage(0) }} placeholder="Ara…" className="h-8 w-40 pl-8 pr-2 rounded-md border border-gray-200 text-meta outline-none focus:border-header" />
                </label>
                <select value={status} onChange={e => { setStatus(e.target.value); setPage(0) }} aria-label="Durum" className="h-8 rounded-md border border-gray-200 px-2 text-meta bg-white">
                    <option value="">Tüm durumlar</option>
                    {Object.entries(ST).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
                </select>
                <button type="button" disabled={!sel.size} className="h-8 px-2.5 rounded-md bg-ink text-white text-label font-bold flex items-center gap-1 disabled:opacity-30"><Download size={12} aria-hidden="true" /> Dışa aktar{sel.size ? ` (${sel.size})` : ""}</button>
            </header>
            <div className="overflow-x-auto">
                <table className="w-full text-meta min-w-[680px]">
                    <thead className="bg-gray-50 text-label text-gray-500">
                        <tr>
                            <th className="w-10 px-3.5 py-2 text-left"><input type="checkbox" checked={allOn} onChange={toggleAll} aria-label="Sayfadakilerin hepsini seç" className="accent-ink" /></th>
                            {COLS.map(([k, l]) => (
                                <th key={k} className={`px-2 py-2 font-semibold ${k === "offers" ? "text-right" : "text-left"}`} aria-sort={sort.key === k ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
                                    <button type="button" onClick={() => sortBy(k)} className={`inline-flex items-center gap-1 hover:text-ink ${sort.key === k ? "text-ink" : ""}`}>
                                        {l}{sort.key === k ? (sort.dir === "asc" ? <ArrowUp size={11} /> : <ArrowDown size={11} />) : <ArrowUpDown size={11} className="opacity-40" />}
                                    </button>
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                        {shown.map(r => (
                            <tr key={r.id} className={`transition-colors ${sel.has(r.id) ? "bg-brand-soft" : "hover:bg-gray-50"}`}>
                                <td className="px-3.5 py-2"><input type="checkbox" checked={sel.has(r.id)} onChange={() => toggle(r.id)} aria-label={`${r.id} seç`} className="accent-ink" /></td>
                                <td className="px-2 py-2 tabular-nums text-gray-500">{r.id}</td>
                                <td className="px-2 py-2 font-semibold text-gray-900 max-w-[220px] truncate">{r.title}</td>
                                <td className="px-2 py-2 text-gray-700">{r.il}</td>
                                <td className="px-2 py-2 text-gray-700">{r.cat}</td>
                                <td className="px-2 py-2 text-right tabular-nums font-bold text-gray-900">{r.offers}</td>
                                <td className="px-2 py-2"><span className={`rounded-full text-label font-semibold px-2 py-px whitespace-nowrap ${ST[r.status][1]}`}>{ST[r.status][0]}</span></td>
                                <td className="px-2 py-2 tabular-nums text-gray-500 whitespace-nowrap">{new Date(r.date).toLocaleDateString("tr-TR")}</td>
                            </tr>
                        ))}
                        {shown.length === 0 && <tr><td colSpan={8} className="px-3.5 py-8 text-center text-gray-500">Eşleşen kayıt yok.</td></tr>}
                    </tbody>
                </table>
            </div>
            <footer className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-t border-gray-100 text-label text-gray-500">
                <span className="tabular-nums">{filtered.length ? `${p * pageSize + 1}–${Math.min(filtered.length, (p + 1) * pageSize)} / ${filtered.length}` : "0 kayıt"}</span>
                <span className="flex items-center gap-1">
                    <button type="button" disabled={p === 0} onClick={() => setPage(p - 1)} aria-label="Önceki sayfa" className="w-7 h-7 rounded-md border border-gray-200 flex items-center justify-center disabled:opacity-30"><ChevronLeft size={13} /></button>
                    {Array.from({ length: pages }, (_, i) => (
                        <button key={i} type="button" onClick={() => setPage(i)} aria-current={i === p ? "page" : undefined}
                                className={`w-7 h-7 rounded-md tabular-nums font-semibold ${i === p ? "bg-header text-white" : "hover:bg-gray-100 text-gray-700"}`}>{i + 1}</button>
                    ))}
                    <button type="button" disabled={p >= pages - 1} onClick={() => setPage(p + 1)} aria-label="Sonraki sayfa" className="w-7 h-7 rounded-md border border-gray-200 flex items-center justify-center disabled:opacity-30"><ChevronRight size={13} /></button>
                </span>
            </footer>
        </section>
    )
}
