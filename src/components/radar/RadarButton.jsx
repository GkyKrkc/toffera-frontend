// ─────────────────────────────────────────────────────────────
// RadarButton — "Radara ekle" (2026-10-13). O anki liste seçimini (il, ilçe,
// kategori, filtreler, arama) Radar olarak kaydeder. Kayıtlıysa "Radarda"
// görünür ve Radarım sayfasına götürür. Misafirde seçim saklanıp girişe
// gidilir; girişten sonra Header radarı otomatik oluşturur (bkz. lib/radar.js).
// ─────────────────────────────────────────────────────────────
import { useEffect, useState } from "react"
import { Link, useNavigate, useLocation } from "react-router-dom"
import { Radar, Check, Loader2 } from "lucide-react"
import { useAuth } from "@/store/AuthContext"
import { useToast } from "@/components/ui/Toast"
import { fetchRadars, createRadar, sameCriteria, savePendingRadar } from "@/lib/radar"

export default function RadarButton({ criteria, compact = false, className = "" }) {
    const { isAuthenticated } = useAuth()
    const toast = useToast()
    const navigate = useNavigate()
    const location = useLocation()
    const [radars, setRadars] = useState(null)
    const [saving, setSaving] = useState(false)
    const key = JSON.stringify(criteria)

    useEffect(() => {
        if (!isAuthenticated) { setRadars(null); return }
        let alive = true
        fetchRadars().then(d => alive && setRadars(d.data || [])).catch(() => alive && setRadars([]))
        return () => { alive = false }
    }, [isAuthenticated])

    const saved = radars?.find(r => sameCriteria(r, criteria))

    const onClick = async () => {
        if (!isAuthenticated) {
            savePendingRadar(criteria)
            toast({ type: "warning", duration: 4500, message: "Radarı kaydetmek için giriş yapın ya da üye olun — seçiminiz saklandı." })
            navigate("/login", { state: { from: location } })
            return
        }
        setSaving(true)
        try {
            const res = await createRadar(criteria)
            setRadars(prev => [res.data, ...(prev || []).filter(r => r.id !== res.data.id)])
            toast({ message: criteria?.target === "listings" ? "Radara eklendi — uyan yeni ilanlar size bildirilecek." : "Radara eklendi — uyan yeni talepler size bildirilecek." })
        } catch (e) {
            toast({ type: "error", message: e?.response?.data?.message || "Radar kaydedilemedi." })
        } finally {
            setSaving(false)
        }
    }

    const base = `h-9 shrink-0 inline-flex items-center gap-1.5 rounded-md text-[12px] font-semibold transition-colors ${compact ? "px-2.5" : "px-3"} ${className}`
    if (saved) {
        return (
            <Link to="/radarim" title="Bu arama radarınızda — yönetmek için tıklayın"
                  className={`${base} bg-purple-50 text-purple-800 border border-purple-200 hover:bg-purple-100`}>
                <Check size={14} aria-hidden="true" /> <span className={compact ? "hidden sm:inline" : ""}>Radarda</span>
            </Link>
        )
    }
    return (
        <button type="button" onClick={onClick} disabled={saving} key={key}
                title={criteria?.target === "listings" ? "Bu seçime uyan yeni ilanlar gelince haber verelim" : "Bu seçime uyan yeni talepler gelince haber verelim"}
                aria-label="Radara ekle"
                className={`${base} bg-purple-700 hover:bg-purple-800 text-white shadow-sm disabled:opacity-60`}>
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Radar size={14} aria-hidden="true" />}
            <span className={compact ? "hidden sm:inline" : ""}>Radara ekle</span>
        </button>
    )
}
