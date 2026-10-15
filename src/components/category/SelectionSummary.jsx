// ─────────────────────────────────────────────────────────────
// SelectionSummary — seçim ekranında cevaplanan alanların formdaki özeti
// (2026-10-15, Gökay: ortak seçim şablonu 2. aşama). Kategori seçim sayfası
// (lib/selectionSteps.js) seçimleri adresle getirir; TAMAMEN cevaplanmış
// alanlar formda tekrar sorulmaz, en üstte özetlenir. "Değiştir" gizlenen
// alanları formda açar. Yarım kalan kademeli alan (ör. alıcı sadece markayı
// seçtiyse) gizlenmez — formda dolu görünür, kalanını kullanıcı seçer.
// ─────────────────────────────────────────────────────────────
import { useEffect, useState } from "react"
import { Check, Pencil } from "lucide-react"

const optLabel = (field, v) => {
    const o = (field.options || []).find(x => String(x && typeof x === "object" ? (x.value ?? x.label) : x) === String(v))
    return o && typeof o === "object" ? (o.label ?? o.value) : (o ?? v)
}

// schema + URL → { hidden: Set(alanKey), items: [{key, label, text}] } — bir kez (ilk yüklemede) hesaplanır.
export function useSelectionPrefill(schema, searchParams, enabled = true) {
    const [state, setState] = useState(null)
    const [showAll, setShowAll] = useState(false)
    const ready = enabled && schema && schema.length > 0
    useEffect(() => {
        if (!ready || state) return
        const hidden = new Set(), items = []
        schema.forEach(f => {
            if (!f.key || !searchParams.has(f.key)) return
            const raw = searchParams.get(f.key)
            if (f.type === "select" || f.type === "radio") {
                const allowed = (f.options || []).map(o => String(o && typeof o === "object" ? (o.value ?? o.label) : o))
                if (!allowed.includes(raw)) return
                hidden.add(f.key)
                items.push({ key: f.key, label: f.label, parts: [String(optLabel(f, raw))] })
            } else if (f.type === "cascade") {
                let obj
                try { obj = JSON.parse(raw) } catch { return }
                if (!obj || typeof obj !== "object") return
                // Çoklu seçimli kademe (alıcının mahalleleri) seçim ekranında sorulmaz —
                // formda seçilebilsin diye bu alan gizlenmez (dolu gelir).
                if ((f.levels || []).some(l => l.multiple)) return
                const needed = (f.levels || []).filter(l => !l.multiple && !l.optional)
                const complete = needed.every(l => obj[l.key] !== undefined && obj[l.key] !== "")
                if (!complete) return
                hidden.add(f.key)
                const parts = (f.levels || []).map(l => obj[l.key]).filter(v => v !== undefined && v !== "" && !Array.isArray(v))
                // Tek seçenekli otomatik kademe (Araç Tipi = Otomobil) özette gereksiz.
                const shown = (f.levels || []).filter(l => !(l.source?.type !== "api" && Array.isArray(l.source?.options) && l.source.options.length === 1))
                    .map(l => obj[l.key]).filter(v => v !== undefined && v !== "" && !Array.isArray(v))
                items.push({ key: f.key, label: f.label, parts: (shown.length ? shown : parts).map(String) })
            }
        })
        setState({ hidden, items })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ready])
    const hidden = showAll || !state ? new Set() : state.hidden
    return {
        items: showAll ? [] : (state?.items || []),
        filterSchema: s => (hidden.size ? (s || []).filter(f => !hidden.has(f.key)) : s),
        showAll: () => setShowAll(true),
    }
}

export default function SelectionSummary({ items, onChange }) {
    if (!items?.length) return null
    return (
        <div className="rounded-lg bg-purple-50 border border-purple-100 px-4 py-3 flex items-start gap-3">
            <span className="w-7 h-7 rounded-full bg-white text-purple-700 flex items-center justify-center shrink-0 mt-0.5"><Check size={15} strokeWidth={2.5} /></span>
            <div className="flex-1 min-w-0">
                <p className="text-[12px] font-semibold text-purple-900">Seçimleriniz</p>
                <p className="text-[13px] text-gray-800 mt-0.5 leading-relaxed">
                    {items.flatMap(it => it.parts.map((t, j) => ({ key: `${it.key}.${j}`, t, label: it.label }))).map((x, i) => (
                        <span key={x.key}>{i > 0 && <span className="text-purple-300 mx-1.5">·</span>}<span title={x.label}>{x.t}</span></span>
                    ))}
                </p>
            </div>
            <button type="button" onClick={onChange}
                    className="shrink-0 inline-flex items-center gap-1 h-8 px-2.5 rounded-md bg-white border border-purple-200 hover:border-purple-300 text-[12px] font-semibold text-purple-800">
                <Pencil size={12} /> Değiştir
            </button>
        </div>
    )
}
