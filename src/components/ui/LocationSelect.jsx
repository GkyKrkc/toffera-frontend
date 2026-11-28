// 2026-09-30: filtre bileşenleri sitenin yeni diline getirildi (9px BÜYÜK HARF etiketler → 11px normal; gri dolgulu küçük inputlar → beyaz, 12px, rounded-md, min 36px) — Pazaryeri, il sayfası ve Vitrin'de ortak.
import { MapPin, ChevronDown, Loader2 } from "lucide-react"

function SelectBox({ label, value, onChange, options, loading, disabled, placeholder, required }) {
    return (
        <div className="flex flex-col gap-1">
            {label && (
                <label className="text-label font-medium text-gray-600">
                    {label} {required && <span className="text-red-500">*</span>}
                </label>
            )}
            <div className="relative">
                <select aria-label={label}
                    value={value}
                    onChange={e => onChange(e.target.value)}
                    disabled={disabled || loading}
                    className="w-full appearance-none min-h-[36px] pl-3 pr-8 py-2 border border-gray-300 hover:border-gray-400 rounded-md text-meta bg-white outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer text-gray-900"
                >
                    <option value="">{loading ? "Yükleniyor..." : placeholder}</option>
                    {options.map(opt => (
                        <option key={opt.id} value={opt.id}>{opt.name}</option>
                    ))}
                </select>
                <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                    {loading
                        ? <Loader2 size={13} className="text-gray-400 animate-spin" />
                        : <ChevronDown size={13} className="text-gray-400" />}
                </div>
            </div>
        </div>
    )
}

export default function LocationSelect({
                                           provinces, districts, neighborhoods,
                                           selectedProvince, selectedDistrict, selectedNeighborhood,
                                           setSelectedProvince, setSelectedDistrict, setSelectedNeighborhood,
                                           loadingProv, loadingDist, loadingNeigh,
                                           showNeighborhood = true,
                                           required = false,
                                           // Dar konteynerlerde (bkz. MarketPage.jsx sol filtre sütunu)
                                           // 3 kutuyu yan yana sığdırmak yerine alt alta dizmek için —
                                           // varsayılan (3) mevcut form kullanımlarını (AddressManager,
                                           // ProfileSetupPage) DEĞİŞTİRMİYOR.
                                           columns = 3,
                                       }) {
    const handleProvince = (id) => setSelectedProvince(provinces.find(p => String(p.id) === id) || null)
    const handleDistrict = (id) => setSelectedDistrict(districts.find(d => String(d.id) === id) || null)
    const handleNeighborhood = (id) => setSelectedNeighborhood(neighborhoods.find(n => String(n.id) === id) || null)

    return (
        <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5">
                <MapPin size={12} className="text-purple-500" />
                <span className="text-label font-medium text-gray-600">Konum</span>
            </div>

            <div className={`grid grid-cols-1 ${columns >= 3 ? "md:grid-cols-3" : ""} gap-2.5`}>
                <SelectBox
                    label="İl" value={selectedProvince?.id || ""} onChange={handleProvince}
                    options={provinces} loading={loadingProv} placeholder="İl seçin" required={required}
                />
                <SelectBox
                    label="İlçe" value={selectedDistrict?.id || ""} onChange={handleDistrict}
                    options={districts} loading={loadingDist} disabled={!selectedProvince}
                    placeholder={selectedProvince ? "İlçe seçin" : "Önce il seçin"}
                />
                {showNeighborhood && (
                    <SelectBox
                        label="Mahalle" value={selectedNeighborhood?.id || ""} onChange={handleNeighborhood}
                        options={neighborhoods} loading={loadingNeigh} disabled={!selectedDistrict}
                        placeholder={selectedDistrict ? "Mahalle seçin" : "Önce ilçe seçin"}
                    />
                )}
            </div>
        </div>
    )
}