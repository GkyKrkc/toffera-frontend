// ─────────────────────────────────────────────────────────────
// /tasarim/anasayfa — anasayfanın yeni tasarım sistemiyle demosu
// (2026-10-17). Gerçek veriler (son talepler, kategoriler, il sayıları)
// canlı API'den; düğmeler demo amaçlı, canlı sayfaya dokunmaz.
// ─────────────────────────────────────────────────────────────
import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { Search, MapPin, Plus, ArrowRight, Radar, Store, FileText, Inbox, Handshake, Home, Car, MailOpen, Mail, ChevronRight } from "lucide-react"
import DesignShell, { DsHeader, DsFooter } from "./DesignShell"
import { DemandRowDs } from "./StyleGuidePage"
import { Button, Select, Segmented, Badge, Card, Skeleton } from "@/components/ds"
import { getCategories } from "@/lib/apiCache"
import { usePageTitle } from "@/hooks/usePageTitle"
import api from "@/lib/axios"

function timeLeft(iso) {
    if (!iso) return "Süresiz"
    const h = Math.max(0, (new Date(iso) - Date.now()) / 36e5)
    return h < 24 ? `${Math.ceil(h)} saat kaldı` : `${Math.ceil(h / 24)} gün kaldı`
}
const isRealEstate = slug => /emlak|gayrimenkul/.test(slug || "")

export default function HomeDemoPage() {
    usePageTitle("Anasayfa demosu")
    const [demands, setDemands] = useState(null)
    const [tree, setTree] = useState([])
    const [stats, setStats] = useState(null)
    const [tab, setTab] = useState("")

    useEffect(() => { getCategories().then(t => setTree(t || [])).catch(() => {}) }, [])
    useEffect(() => { api.get("/demands/stats/city").then(r => setStats(r.data)).catch(() => {}) }, [])
    useEffect(() => {
        setDemands(null)
        api.get("/demands", { params: { per_page: 6, ...(tab ? { durum: tab } : {}) } })
            .then(r => setDemands(r.data?.data || [])).catch(() => setDemands([]))
    }, [tab])

    const cities = Object.entries(stats?.district_counts || {}).slice(0, 8)
    const rootCount = r => {
        const c = stats?.category_counts || {}
        const sum = n => (c[n.id] || 0) + (n.children || []).reduce((a, x) => a + sum(x), 0)
        return sum(r)
    }

    return (
        <DesignShell>
            <DsHeader />

            {/* Hero */}
            <section className="bg-(--tm-surface) border-b border-(--tm-border)">
                <div className="max-w-[1200px] mx-auto px-4 py-10 sm:py-14 grid grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] gap-10 items-center">
                    <div>
                        <Badge tone="accent">Türkiye'nin talep odaklı alım platformu</Badge>
                        <h1 className="mt-4 text-[30px] leading-[38px] sm:text-[40px] sm:leading-[48px] font-bold tracking-tight text-(--tm-ink)">
                            Ne aradığınızı yazın,<br /><span className="text-(--tm-primary)">satıcılar size teklif versin.</span>
                        </h1>
                        <p className="mt-4 text-[16px] leading-[26px] text-(--tm-ink-2) max-w-xl">Aracınızı ya da evinizi tek tek ilan arayarak değil; onaylı galeri, emlak ofisi ve satıcıların size gönderdiği tekliflerle bulun. Ücretsiz, bütçeniz gizli.</p>

                        <Card className="mt-6 p-3 sm:p-3 shadow-(--tm-shadow-lg)">
                            <div className="flex flex-col sm:flex-row gap-2">
                                <div className="relative flex-1">
                                    <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-(--tm-muted)" />
                                    <input placeholder="Ne arıyorsunuz? ör. passat, 3+1 daire" className="w-full h-12 pl-10 pr-3 rounded-(--tm-radius-sm) bg-(--tm-subtle) border border-transparent focus:bg-(--tm-surface) focus:border-(--tm-primary) outline-none text-[15px]" />
                                </div>
                                <Button size="lg" icon={Plus} className="h-12">Ücretsiz talep oluştur</Button>
                            </div>
                        </Card>
                        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-(--tm-ink-2)">
                            <span><b className="text-(--tm-ink) tabular-nums">{stats?.active ?? "–"}</b> aktif talep</span>
                            <span><b className="text-(--tm-ink) tabular-nums">{stats?.today_added ?? "–"}</b> bugün eklenen</span>
                            <span><b className="text-(--tm-ink) tabular-nums">{Object.keys(stats?.district_counts || {}).length || "–"}</b> ilde talep</span>
                        </div>
                    </div>

                    {/* Kategori kısayolları */}
                    <div className="grid grid-cols-2 gap-3">
                        {tree.slice(0, 2).map(root => {
                            const RE = isRealEstate(root.slug)
                            return (
                                <Card key={root.id} className="p-4 hover:shadow-(--tm-shadow-lg) transition-shadow">
                                    <span className="w-11 h-11 rounded-(--tm-radius-sm) bg-(--tm-primary-soft) text-(--tm-primary) flex items-center justify-center">{RE ? <Home size={20} /> : <Car size={20} />}</span>
                                    <p className="mt-3 text-[18px] font-semibold">{root.name}</p>
                                    <p className="text-[13px] text-(--tm-muted)">{rootCount(root)} aktif talep</p>
                                    <ul className="mt-3 space-y-1">
                                        {(root.children || []).slice(0, 4).map(ch => (
                                            <li key={ch.id} className="flex items-center justify-between text-[14px] text-(--tm-ink-2) hover:text-(--tm-primary) cursor-pointer">
                                                <span className="truncate">{ch.name}</span><ChevronRight size={15} className="text-(--tm-border-strong)" />
                                            </li>
                                        ))}
                                    </ul>
                                </Card>
                            )
                        })}
                        {!tree.length && [0, 1].map(i => <Skeleton key={i} className="h-56" />)}
                    </div>
                </div>
            </section>

            <main className="max-w-[1200px] mx-auto px-4">
                {/* Nasıl çalışır */}
                <section className="py-12">
                    <p className="text-[12px] font-semibold tracking-[0.12em] uppercase text-(--tm-primary)">Nasıl çalışır?</p>
                    <h2 className="mt-2 text-[22px] leading-[30px] sm:text-[28px] sm:leading-[36px] font-bold">Üç adımda doğru teklife ulaşın</h2>
                    <div className="mt-6 grid md:grid-cols-3 gap-4">
                        {[[FileText, "Talebinizi yazın", "Kategori, marka, konum seçin; bütçenizi girin. Bütçeniz satıcılardan gizlenir."],
                          [Inbox, "Teklifler gelsin", "Talebinize uyan onaylı satıcılar size teklif gönderir; uyum yüzdesini görürsünüz."],
                          [Handshake, "En iyisini seçin", "Teklifleri karşılaştırın, mesajlaşın, beğendiğinizi kabul edin."]].map(([I, t, d], i) => (
                            <Card key={t} className="relative">
                                <span className="absolute top-4 right-5 text-[40px] font-extrabold text-(--tm-subtle) leading-none">{i + 1}</span>
                                <span className="w-11 h-11 rounded-(--tm-radius-sm) bg-(--tm-accent-soft) text-(--tm-ink) flex items-center justify-center"><I size={20} /></span>
                                <p className="mt-4 text-[18px] font-semibold">{t}</p>
                                <p className="mt-1 text-[14px] leading-[22px] text-(--tm-ink-2)">{d}</p>
                            </Card>
                        ))}
                    </div>
                </section>

                {/* Son talepler + yan sütun */}
                <section className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6 pb-4">
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                            <h2 className="text-[22px] leading-[30px] font-semibold">Son talepler</h2>
                            <div className="flex items-center gap-3">
                                <Segmented value={tab} onChange={setTab} options={[{ value: "", label: "Aktif", icon: MailOpen }, { value: "sonuclanan", label: "Sonuçlanan", icon: Mail }]} />
                                <Button variant="link" iconRight={ArrowRight} className="hidden sm:inline-flex">Tümü</Button>
                            </div>
                        </div>
                        <div className="space-y-2.5">
                            {demands === null
                                ? [0, 1, 2, 3].map(i => <Skeleton key={i} className="h-[74px]" />)
                                : demands.length === 0
                                    ? <Card><p className="text-[14px] text-(--tm-muted)">Gösterilecek talep yok.</p></Card>
                                    : demands.map(d => (
                                        <DemandRowDs key={d.id} title={d.title} cat={d.category?.name || "Talep"} icon={isRealEstate(d.category?.slug) ? Home : Car}
                                                     place={[d.ilce || d.features?.ilce, d.il || d.features?.il].filter(Boolean).join(", ") || "Türkiye"}
                                                     offers={d.offers_count ?? 0} left={tab ? "Sonuçlandı" : timeLeft(d.expires_at)} />
                                    ))}
                        </div>
                    </div>

                    <aside className="space-y-4 min-w-0">
                        <Card>
                            <p className="text-[16px] font-semibold flex items-center gap-2"><MapPin size={17} className="text-(--tm-primary)" /> Şehrine göre keşfet</p>
                            <div className="mt-3 flex flex-wrap gap-2">
                                {cities.length ? cities.map(([il, n]) => (
                                    <span key={il} className="h-8 px-3 inline-flex items-center gap-1.5 rounded-full border border-(--tm-border) text-[13px] text-(--tm-ink-2) hover:border-(--tm-primary) hover:text-(--tm-primary) cursor-pointer">
                                        {il}<span className="text-(--tm-muted) tabular-nums">{n}</span>
                                    </span>
                                )) : <Skeleton className="h-8 w-full" />}
                            </div>
                            <Select className="mt-4" options={cities.map(([il]) => il)} placeholder="Tüm iller…" />
                        </Card>
                        <Card className="bg-(--tm-primary) border-transparent text-white">
                            <Radar size={22} />
                            <p className="mt-3 text-[18px] font-semibold">Radar</p>
                            <p className="text-[14px] text-white/85 mt-1">İlgilendiğiniz şehir ve kategoride yeni talep ya da ilan çıkınca haber verelim.</p>
                            <Button variant="accent" size="sm" className="mt-4">Radar kur</Button>
                        </Card>
                        <Card>
                            <span className="w-10 h-10 rounded-(--tm-radius-sm) bg-(--tm-accent-soft) flex items-center justify-center"><Store size={19} /></span>
                            <p className="mt-3 text-[16px] font-semibold">Satıcı mısınız?</p>
                            <p className="text-[14px] text-(--tm-ink-2) mt-1">Galeri, emlak ofisi ya da bireysel satıcı olarak alıcıların taleplerine teklif verin.</p>
                            <Button variant="outline" size="sm" className="mt-4" iconRight={ArrowRight}>İlan ver</Button>
                        </Card>
                    </aside>
                </section>
            </main>

            <DsFooter />
            <p className="text-center text-[12px] text-(--tm-muted) py-4"><Link to="/tasarim" className="hover:underline">← Stil rehberine dön</Link></p>
        </DesignShell>
    )
}
