// ─────────────────────────────────────────────────────────────
// /tasarim — stil rehberi ve bileşen vitrini (2026-10-17, Gökay:
// "tek tip tasarım, kurumsal renkler ve fontlar, form elemanları ve
// widget'lar çok önemli"). Tema seçiciyle 3 alternatif karşılaştırılır.
// ─────────────────────────────────────────────────────────────
import { useState } from "react"
import { Search, MapPin, Car, Home, Plus, ArrowRight, Radar, Inbox, Trash2, MailOpen, Mail, SlidersHorizontal, MessageSquare, Clock, ShieldCheck, Image as ImageIcon } from "lucide-react"
import DesignShell from "./DesignShell"
import { THEMES, TYPE_SCALE } from "@/components/ds/theme"
import { Button, Input, Select, Textarea, Checkbox, RadioCards, Switch, Segmented, Badge, Card, Alert, EmptyState, Skeleton, Sheet } from "@/components/ds"
import { usePageTitle } from "@/hooks/usePageTitle"

function Section({ id, title, desc, children }) {
    return (
        <section id={id} className="scroll-mt-16">
            <h2 className="text-[22px] leading-[30px] font-semibold text-(--tm-ink)">{title}</h2>
            {desc && <p className="text-[14px] text-(--tm-muted) mt-1 max-w-2xl">{desc}</p>}
            <div className="mt-5">{children}</div>
        </section>
    )
}

function Swatch({ name, v, ink }) {
    return (
        <div className="rounded-(--tm-radius) overflow-hidden border border-(--tm-border) bg-(--tm-surface)">
            <div className="h-16" style={{ background: `var(${v})` }} />
            <div className="px-3 py-2">
                <p className="text-[13px] font-medium text-(--tm-ink)">{name}</p>
                <p className="text-[11.5px] text-(--tm-muted) font-mono">{v}</p>
            </div>
        </div>
    )
}

// Yeni tasarımdaki talep satırı — il sayfası/anasayfa listesinin karşılığı.
export function DemandRowDs({ title = "2022 BMW 3 Serisi 320i Benzinli Otomatik Arıyorum", cat = "Otomobil", place = "Onikişubat, Kahramanmaraş", offers = 3, left = "3 gün kaldı", icon: Icon = Car, match }) {
    return (
        <div className="group flex items-center gap-3.5 p-3.5 bg-(--tm-surface) border border-(--tm-border) rounded-(--tm-radius) hover:border-(--tm-primary-ring) hover:shadow-(--tm-shadow) transition-all cursor-pointer">
            <span className="w-11 h-11 rounded-(--tm-radius-sm) bg-(--tm-primary-soft) text-(--tm-primary) flex items-center justify-center shrink-0"><Icon size={19} /></span>
            <div className="flex-1 min-w-0">
                <p className="text-[15px] font-semibold text-(--tm-ink) truncate group-hover:text-(--tm-primary)">{title}</p>
                <p className="text-[13px] text-(--tm-muted) mt-0.5 flex items-center gap-x-3 gap-y-0.5 flex-wrap">
                    <span>{cat}</span>
                    <span className="inline-flex items-center gap-1"><MapPin size={13} />{place}</span>
                    <span className="inline-flex items-center gap-1"><Clock size={13} />{left}</span>
                </p>
            </div>
            {match != null && <Badge tone="success">%{match} uyum</Badge>}
            <span className="hidden sm:inline-flex items-center gap-1 text-[13px] text-(--tm-muted) tabular-nums"><MessageSquare size={14} />{offers}</span>
            <Button size="sm" variant="outline" className="hidden sm:inline-flex">İncele</Button>
        </div>
    )
}

export function ListingCardDs({ title = "2021 Honda Civic 1.5 VTEC Eco Elegance", price = "1.390.000", place = "Dulkadiroğlu, Kahramanmaraş", seller = "Yıldız Otomotiv" }) {
    return (
        <div className="bg-(--tm-surface) border border-(--tm-border) rounded-(--tm-radius) overflow-hidden hover:shadow-(--tm-shadow-lg) transition-shadow cursor-pointer">
            <div className="aspect-[4/3] bg-(--tm-subtle) flex items-center justify-center text-(--tm-border-strong)"><ImageIcon size={32} /></div>
            <div className="p-4">
                <p className="text-[18px] font-bold text-(--tm-primary) tabular-nums">{price} ₺</p>
                <p className="text-[14px] font-medium text-(--tm-ink) mt-1 line-clamp-2">{title}</p>
                <p className="text-[13px] text-(--tm-muted) mt-1.5 flex items-center gap-1"><MapPin size={13} />{place}</p>
                <p className="text-[12.5px] text-(--tm-ink-2) mt-3 pt-3 border-t border-(--tm-border) flex items-center gap-1.5"><ShieldCheck size={14} className="text-(--tm-success)" />{seller}</p>
            </div>
        </div>
    )
}

export default function StyleGuidePage() {
    usePageTitle("Tasarım rehberi")
    const [seg, setSeg] = useState("aktif")
    const [chk, setChk] = useState(true)
    const [sw, setSw] = useState(true)
    const [radio, setRadio] = useState("2el")
    const [sheet, setSheet] = useState(false)
    const [alertOpen, setAlertOpen] = useState(true)

    return (
        <DesignShell>
            {theme => (
                <main className="max-w-[1200px] mx-auto px-4 py-10 space-y-14">
                    <header>
                        <Badge tone="primary">Tasarım sistemi · taslak</Badge>
                        <h1 className="mt-3 text-[28px] leading-[36px] sm:text-[36px] sm:leading-[44px] font-bold tracking-tight">Teklif Meydanı stil rehberi</h1>
                        <p className="mt-2 text-[16px] text-(--tm-ink-2) max-w-2xl">Tüm sayfalar bu renkleri, yazı ölçülerini ve bileşenleri kullanacak. Üstteki şeritten 3 tema alternatifini karşılaştırın; seçtiğiniz tema siteye uygulanacak.</p>
                        <Card className="mt-6 max-w-2xl">
                            <p className="text-[13px] font-semibold text-(--tm-primary)">{THEMES[theme].name}</p>
                            <p className="text-[14px] text-(--tm-ink-2) mt-1">{THEMES[theme].note}</p>
                        </Card>
                        <nav className="mt-6 flex flex-wrap gap-2 text-[13px]">
                            {[["renk", "Renkler"], ["yazi", "Yazı"], ["buton", "Butonlar"], ["form", "Form elemanları"], ["secim", "Seçim & sekmeler"], ["kart", "Kartlar & listeler"], ["geri", "Geri bildirim"], ["olcu", "Ölçüler"]].map(([id, l]) => (
                                <a key={id} href={`#${id}`} className="h-8 px-3 inline-flex items-center rounded-full border border-(--tm-border) bg-(--tm-surface) hover:border-(--tm-primary) text-(--tm-ink-2)">{l}</a>
                            ))}
                        </nav>
                    </header>

                    <Section id="renk" title="Renkler" desc="Bir ana renk, bir vurgu rengi, tek bir gri ailesi ve dört durum rengi. Sitedeki 105 farklı renk kodu ve 22 mor tonu bunlara iner.">
                        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                            {[["Ana", "--tm-primary"], ["Ana · koyu", "--tm-primary-hover"], ["Ana · açık", "--tm-primary-soft"], ["Vurgu", "--tm-accent"], ["Vurgu · açık", "--tm-accent-soft"], ["Metin", "--tm-ink"],
                              ["İkincil metin", "--tm-ink-2"], ["Soluk metin", "--tm-muted"], ["Çizgi", "--tm-border"], ["Zemin", "--tm-bg"], ["Başarı", "--tm-success"], ["Uyarı", "--tm-warning"], ["Hata", "--tm-danger"], ["Bilgi", "--tm-info"]].map(([n, v]) => <Swatch key={v} name={n} v={v} />)}
                        </div>
                    </Section>

                    <Section id="yazi" title="Yazı" desc={`Yazı tipi: ${THEMES[theme].font}. Sitedeki 21 farklı yazı boyutu 8 kademeye iner.`}>
                        <Card padded={false} className="divide-y divide-(--tm-border)">
                            {TYPE_SCALE.map(t => (
                                <div key={t.name} className="px-5 py-4 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-6">
                                    <span className="sm:w-40 shrink-0 text-[12px] text-(--tm-muted)"><span className="font-semibold text-(--tm-ink-2)">{t.name}</span> · {t.px}px</span>
                                    <span className={`${t.cls} text-(--tm-ink) flex-1 min-w-0`}>Kahramanmaraş'ta 2. el otomobil arıyorum</span>
                                    <span className="hidden lg:block text-[12px] text-(--tm-muted) w-44 text-right">{t.use}</span>
                                </div>
                            ))}
                        </Card>
                    </Section>

                    <Section id="buton" title="Butonlar" desc="Tek bir buton bileşeni: 6 tür × 3 boy. Sitede şu an her buton ayrı ayrı elle yazılmış (28 farklı yükseklik).">
                        <Card className="space-y-5">
                            <div className="flex flex-wrap items-center gap-3">
                                <Button icon={Plus}>Ücretsiz talep oluştur</Button>
                                <Button variant="accent">Teklif ver</Button>
                                <Button variant="secondary">Radara ekle</Button>
                                <Button variant="outline">Vazgeç</Button>
                                <Button variant="ghost">Daha fazla</Button>
                                <Button variant="danger" icon={Trash2}>Sil</Button>
                                <Button variant="link" iconRight={ArrowRight}>Tümünü gör</Button>
                            </div>
                            <div className="flex flex-wrap items-center gap-3">
                                <Button size="sm">Küçük · 36</Button>
                                <Button size="md">Orta · 40</Button>
                                <Button size="lg">Büyük · 44 (mobil)</Button>
                                <Button loading>Kaydediliyor</Button>
                                <Button disabled>Pasif</Button>
                            </div>
                        </Card>
                    </Section>

                    <Section id="form" title="Form elemanları" desc="Her alan aynı yükseklikte, aynı etiket–yardım–hata düzeninde. Odaklanınca ana renk halkası, hata durumunda kırmızı çerçeve ve açıklama.">
                        <div className="grid lg:grid-cols-2 gap-6">
                            <Card className="space-y-4">
                                <Input label="Talep başlığı" required placeholder="ör. 2022 BMW 3 Serisi arıyorum" help="Seçimlerinizden otomatik oluşturulur, değiştirebilirsiniz." />
                                <div className="grid sm:grid-cols-2 gap-4">
                                    <Select label="Marka" required options={["Audi", "BMW", "Honda", "Hyundai"]} />
                                    <Select label="Model" options={["3 Serisi", "5 Serisi"]} disabled placeholder="Önce marka seçin" />
                                </div>
                                <div className="grid sm:grid-cols-2 gap-4">
                                    <Input label="Bütçe" suffix="₺" inputMode="numeric" placeholder="1.500.000" />
                                    <Input label="Kilometre" error="Kilometre 0'dan küçük olamaz." defaultValue="-10" />
                                </div>
                                <Input label="Konum" icon={MapPin} placeholder="İl, ilçe ya da mahalle" />
                                <Textarea label="Açıklama" placeholder="Aradığınız aracı birkaç cümleyle anlatın…" help="İsteğe bağlı" />
                            </Card>
                            <Card className="space-y-5">
                                <div>
                                    <p className="text-[13px] font-medium text-(--tm-ink) mb-2">Satış tipi</p>
                                    <RadioCards value={radio} onChange={setRadio} options={[{ value: "sifir", label: "Sıfır", description: "Kayıtsız, galeriden" }, { value: "2el", label: "2. el", description: "Kullanılmış araç" }]} />
                                </div>
                                <div className="space-y-3">
                                    <Checkbox checked={chk} onChange={setChk} label="Takasa açığım" description="Kendi aracımı değerlendirmeye verebilirim" />
                                    <Checkbox checked={false} onChange={() => {}} label="Ekspertiz raporu istiyorum" />
                                </div>
                                <div className="pt-4 border-t border-(--tm-border) space-y-4">
                                    <Switch checked={sw} onChange={setSw} label="Günlük e-posta özeti" description="Radarınıza uyan yeni talepler günde bir kez" />
                                    <Switch checked={false} onChange={() => {}} label="SMS bildirimi" />
                                </div>
                                <div className="pt-4 border-t border-(--tm-border) flex gap-3">
                                    <Button variant="outline">Geri</Button>
                                    <Button full iconRight={ArrowRight}>Devam et</Button>
                                </div>
                            </Card>
                        </div>
                    </Section>

                    <Section id="secim" title="Seçim ve sekmeler" desc="Aktif/Sonuçlanan gibi geçişler, arama satırı ve telefonda alttan açılan panel.">
                        <Card className="space-y-5">
                            <div className="flex flex-wrap items-center gap-3">
                                <Segmented value={seg} onChange={setSeg} options={[{ value: "aktif", label: "Aktif", icon: MailOpen, count: 12 }, { value: "sonuc", label: "Sonuçlanan", icon: Mail, count: 4 }]} />
                                <Segmented value="grid" options={[{ value: "grid", label: "Izgara" }, { value: "list", label: "Liste" }]} />
                            </div>
                            <div className="flex gap-2">
                                <Input icon={Search} placeholder="Talep ara…" className="flex-1" />
                                <Select options={["En yeni", "En eski", "En çok teklif"]} placeholder="" className="w-36" />
                                <Button variant="outline" icon={SlidersHorizontal} onClick={() => setSheet(true)}>Filtre</Button>
                            </div>
                            <p className="text-[13px] text-(--tm-muted)">"Filtre" düğmesi telefonda alttan açılan panel, masaüstünde ortada pencere olarak açılır.</p>
                        </Card>
                        <Sheet open={sheet} onClose={() => setSheet(false)} title="Filtreler" footer={<div className="flex gap-3"><Button variant="outline" onClick={() => setSheet(false)}>Temizle</Button><Button full onClick={() => setSheet(false)}>12 talebi göster</Button></div>}>
                            <div className="space-y-4">
                                <Select label="İl" options={["Kahramanmaraş", "Konya"]} />
                                <Select label="İlçe" options={["Onikişubat", "Dulkadiroğlu"]} />
                                <Checkbox checked onChange={() => {}} label="Sadece teklif almamış talepler" />
                            </div>
                        </Sheet>
                    </Section>

                    <Section id="kart" title="Kartlar ve listeler" desc="Talep satırı, ilan kartı ve istatistik kutusu — tüm sayfalarda aynı.">
                        <div className="space-y-2.5">
                            <DemandRowDs />
                            <DemandRowDs title="Onikişubat'ta Satılık 3+1 Daire Arıyorum" cat="Daire" icon={Home} offers={0} left="6 gün kaldı" match={78} />
                        </div>
                        <div className="mt-5 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            <ListingCardDs />
                            <ListingCardDs title="Bahçeli Evler'de 4+1 Satılık Daire" price="3.250.000" seller="Bireysel satıcı" />
                            <Card className="flex flex-col justify-between">
                                <p className="text-[13px] text-(--tm-muted)">Aktif talep</p>
                                <p className="text-[36px] leading-none font-bold tabular-nums mt-2">128</p>
                                <Badge tone="success" className="mt-3 self-start">+12 bu hafta</Badge>
                            </Card>
                            <Card className="bg-(--tm-primary) border-transparent text-white">
                                <Radar size={22} />
                                <p className="mt-3 text-[18px] font-semibold">Radar</p>
                                <p className="text-[13px] text-white/80 mt-1">Aradığınız ilan çıkınca haber verelim.</p>
                                <Button variant="accent" size="sm" className="mt-4">Radara ekle</Button>
                            </Card>
                        </div>
                    </Section>

                    <Section id="geri" title="Geri bildirim" desc="Uyarı kutuları, rozetler, boş durum ve yükleniyor iskeleti.">
                        <div className="grid lg:grid-cols-2 gap-6">
                            <div className="space-y-3">
                                {alertOpen && <Alert tone="info" title="Bütçeniz gizlidir" onClose={() => setAlertOpen(false)}>Satıcılar bütçenizi görmez; sadece siz ve yönetici görebilir.</Alert>}
                                <Alert tone="success" title="Talebiniz yayında">Uyan satıcılara bildirim gönderildi.</Alert>
                                <Alert tone="warning">Vasıta ilan hakkınız dolu (1/1).</Alert>
                                <Alert tone="danger">EİDS kodu doğrulanamadı, tekrar deneyin.</Alert>
                                <div className="flex flex-wrap gap-2 pt-2">
                                    <Badge>Taslak</Badge><Badge tone="primary">Otomobil</Badge><Badge tone="accent">Öne çıkan</Badge>
                                    <Badge tone="success">Onaylandı</Badge><Badge tone="warning">İncelemede</Badge><Badge tone="danger">Reddedildi</Badge><Badge tone="info">Yeni</Badge>
                                </div>
                            </div>
                            <div className="space-y-4">
                                <Card padded={false}><EmptyState icon={Inbox} title="Henüz teklif yok" action={<Button size="sm" variant="secondary">Talebi paylaş</Button>}>Uyan satıcılar teklif gönderdikçe burada görünecek.</EmptyState></Card>
                                <Card className="space-y-3">{[0, 1].map(i => <div key={i} className="flex gap-3"><Skeleton className="w-11 h-11" /><div className="flex-1 space-y-2"><Skeleton className="h-3.5 w-2/3" /><Skeleton className="h-3 w-1/3" /></div></div>)}</Card>
                            </div>
                        </div>
                    </Section>

                    <Section id="olcu" title="Ölçüler" desc="Köşe yuvarlaklığı 15 farklı değerden 3'e, kontrol yükseklikleri 28'den 3'e iner. Telefonda dokunulan her öğe en az 44px.">
                        <div className="grid sm:grid-cols-3 gap-4">
                            {[["Kontrol köşesi", "--tm-radius-sm", "8px — buton, input"], ["Kart köşesi", "--tm-radius", "10px — kart, uyarı"], ["Büyük köşe", "--tm-radius-lg", "14px — panel, modal"]].map(([n, v, d]) => (
                                <Card key={v} className="flex items-center gap-4">
                                    <span className="w-14 h-14 bg-(--tm-primary-soft) border-2 border-(--tm-primary)" style={{ borderRadius: `var(${v})` }} />
                                    <span><span className="block text-[14px] font-semibold">{n}</span><span className="block text-[13px] text-(--tm-muted)">{d}</span></span>
                                </Card>
                            ))}
                        </div>
                    </Section>
                </main>
            )}
        </DesignShell>
    )
}
