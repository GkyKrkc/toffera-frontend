// ─────────────────────────────────────────────────────────────
// selectionSteps.js — kategori seçiminden sonra sorulan "seçim adımları"
//
// 2026-10-15, Gökay: "talep oluştur ile portföy oluştur aynı mantıkta olsun,
// diğer tüm kategorilerde de; genel şablon bu olsun, mobil uyumu da güzel olur"
// + "hangi alanların adım olacağına admin karar versin, otomatik varsayılanla".
//
// Hangi alanlar adım olur?
//   1) Admin'in form oluşturucuda "Seçim adımı olarak sor" (field.selection_step)
//      işaretlediği alanlar, selection_order'a (yoksa form sırasına) göre.
//   2) Hiçbiri işaretli değilse VARSAYILAN: formun ilk bölümündeki zorunlu,
//      seçenekli alanlar (select / radio / cascade).
// Sadece seçenekli alanlar adım olabilir; yazılarak girilenler formda kalır.
//
// Kademeli alan (cascade, ör. Marka→Model→Yıl→Donanım, İl→İlçe→Mahalle) her
// kademesi ayrı bir adım olur; veri, formdaki kademeli alanla AYNI kuralla
// çekilir (önceki kademeler query_param ile gönderilir). Tek seçenekli statik
// kademe (Araç Tipi = Otomobil) kendiliğinden seçilir; çoklu seçimli kademe
// (alıcının mahalleleri) adım olmaz, formda seçilir.
//
// Alıcı (talep): her adımda "Farketmez" var; istediği an forma geçebilir.
// Satıcı (ilan): adımlar zorunlu, "Farketmez/Belirtilmemiş" seçenekleri yok;
// isteğe bağlı kademede "Belirtmeden devam et".
// ─────────────────────────────────────────────────────────────
import { useEffect, useMemo, useState } from "react"
import api from "@/lib/axios"
import { proxiedUrl } from "@/lib/geoUrl"
import { isFieldVisible } from "@/components/category/DynamicCategoryFields"

export const ANY = "__any__"   // alıcı: Farketmez
export const SKIP = "__skip__" // isteğe bağlı: belirtmeden devam
const isBlank = v => v === ANY || v === SKIP
const NOT_SPECIFIED = /farketmez|fark etmez|belirtilmemi[sş]/i
const STEP_TYPES = ["select", "radio", "cascade"]

const toOpt = o => (o && typeof o === "object"
    ? { value: String(o.value ?? o.label ?? o.id ?? o.name), label: String(o.label ?? o.name ?? o.value) }
    : { value: String(o), label: String(o) })

export function selectionStepFields(schema = []) {
    const usable = f => STEP_TYPES.includes(f.type)
    const marked = schema.filter(f => f.selection_step && usable(f))
    if (marked.length) {
        return marked.map((f, i) => [f, i]).sort((a, b) => (a[0].selection_order ?? 999) - (b[0].selection_order ?? 999) || a[1] - b[1]).map(([f]) => f)
    }
    const first = (schema[0]?.section || "").trim()
    return schema.filter(f => (f.section || "").trim() === first && f.required && usable(f))
}

function staticLevelOptions(level, ancestors) {
    const src = level.source?.options
    if (Array.isArray(src)) return src.map(toOpt)
    const map = src && typeof src === "object" ? src : {}
    for (let i = ancestors.length - 1; i >= 0; i--) {
        const c = ancestors[i]
        if (c !== undefined && c !== "" && Object.prototype.hasOwnProperty.call(map, c)) return (map[c] || []).map(toOpt)
    }
    return []
}

function withExtras(options, { seller, optional }) {
    const base = options.filter(o => !NOT_SPECIFIED.test(o.label))
    if (!seller) return [{ value: ANY, label: "Farketmez" }, ...base]
    return optional ? [{ value: SKIP, label: "Belirtmeden devam et" }, ...base] : base
}

export function useSelectionSteps(schema, { seller = false } = {}) {
    const fields = useMemo(() => selectionStepFields(schema || []), [schema])
    const [values, setValues] = useState({})  // { alanKey: değer | { kademeKey: değer } }
    const [apiOpts, setApiOpts] = useState({}) // { "alan.kademe": [{value,label}] | null }
    useEffect(() => { setValues({}); setApiOpts({}) }, [schema])

    // Tek seçenekli statik kademeler (otomatik) — her cascade için.
    const fixedFor = f => {
        const out = {}
        const cv = values[f.key] || {}
        ;(f.levels || []).forEach((l, i) => {
            if ((l.source?.type || "static") === "api" || l.multiple) return
            const anc = f.levels.slice(0, i).map(p => cv[p.key] ?? out[p.key])
            const so = staticLevelOptions(l, anc)
            if (so.length === 1) out[l.key] = so[0].value
        })
        return out
    }

    // Görünürlük için düz değerler (visible_if başka alanlara bakabilir).
    const flat = {}
    fields.forEach(f => {
        const v = values[f.key]
        if (f.type !== "cascade") { if (v !== undefined && !isBlank(v)) flat[f.key] = v; return }
        const cv = { ...fixedFor(f), ...(v || {}) }
        flat[f.key] = cv
        ;(f.levels || []).forEach(l => { if (cv[l.key] !== undefined && !isBlank(cv[l.key])) flat[l.flatten_key || l.key] = cv[l.key] })
    })

    // Tüm adımlar (sırayla).
    const all = []
    fields.forEach(f => {
        if (!isFieldVisible(f, flat)) return
        if (f.type !== "cascade") {
            const opts = withExtras((f.options || []).map(toOpt), { seller, optional: !f.required })
            all.push({ id: f.key, title: f.label, field: f, options: opts, value: values[f.key], done: values[f.key] !== undefined || opts.length === 0 })
            return
        }
        const cv = values[f.key] || {}
        const fixed = fixedFor(f)
        for (let i = 0; i < (f.levels || []).length; i++) {
            const l = f.levels[i]
            if (f.levels.slice(0, i).some(p => isBlank(cv[p.key]))) break // Farketmez / atla → kademe biter
            if (l.multiple) break
            if (fixed[l.key] !== undefined) continue
            const id = `${f.key}.${l.key}`
            const isApi = (l.source?.type || "static") === "api"
            const raw = isApi ? apiOpts[id] : staticLevelOptions(l, f.levels.slice(0, i).map(p => cv[p.key] ?? fixed[p.key]))
            const opts = Array.isArray(raw) ? withExtras(raw, { seller, optional: !!l.optional || !f.required }) : raw
            all.push({ id, title: l.label, field: f, level: l, levelIndex: i, options: opts, value: cv[l.key], done: cv[l.key] !== undefined || (Array.isArray(raw) && raw.length === 0) })
        }
    })

    // Ekranda: ilk cevaplanmamış adıma kadar (dahil).
    const visible = []
    for (const p of all) { visible.push(p); if (!p.done) break }
    const complete = all.every(p => p.done)

    // API kademelerinin seçeneklerini getir.
    const fetchKey = visible.filter(p => p.level && p.options === undefined).map(p => p.id).join("|")
    useEffect(() => {
        visible.forEach(p => {
            if (!p.level || p.options !== undefined) return
            const f = p.field, cv = { ...fixedFor(f), ...(values[f.key] || {}) }
            const params = {}
            f.levels.slice(0, p.levelIndex).forEach(a => {
                const v = cv[a.key]
                if (v !== undefined && v !== "" && !isBlank(v)) params[a.query_param || a.key] = Array.isArray(v) ? v[0] : v
            })
            setApiOpts(o => ({ ...o, [p.id]: null }))
            const vk = p.level.source.value_key || "id", lk = p.level.source.label_key || "name"
            api.get(proxiedUrl(p.level.source.url), { params })
                .then(r => {
                    const list = Array.isArray(r.data) ? r.data : (r.data?.data || [])
                    setApiOpts(o => ({ ...o, [p.id]: list.map(x => (typeof x === "object" ? { value: String(x[vk] ?? x[lk]), label: String(x[lk] ?? x[vk]) } : toOpt(x))) }))
                })
                .catch(() => setApiOpts(o => ({ ...o, [p.id]: [] })))
        })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [fetchKey])

    // Seçim: bu adımdan sonraki tüm cevaplar sıfırlanır.
    const clearFrom = (vals, index) => {
        const next = { ...vals }
        all.slice(index).forEach(p => {
            if (!p.level) { delete next[p.field.key]; return }
            const cv = { ...(next[p.field.key] || {}) }
            delete cv[p.level.key]
            next[p.field.key] = cv
        })
        return next
    }
    const dropOptsFrom = index => setApiOpts(o => {
        const ids = new Set(all.slice(index).map(p => p.id))
        return Object.fromEntries(Object.entries(o).filter(([k]) => !ids.has(k)))
    })
    const pick = (panel, v) => {
        const idx = all.findIndex(p => p.id === panel.id)
        setValues(vals => {
            const next = clearFrom(vals, idx)
            if (!panel.level) next[panel.field.key] = v
            else next[panel.field.key] = { ...(next[panel.field.key] || {}), [panel.level.key]: v }
            return next
        })
        dropOptsFrom(idx + 1)
    }
    const reopen = index => { setValues(vals => clearFrom(vals, index)); dropOptsFrom(index + 1) }
    // Son cevabı geri al (mobil "Geri"). Cevap yoksa false döner.
    const back = () => {
        const last = [...all].map((p, i) => [p, i]).filter(([p]) => p.value !== undefined).pop()
        if (!last) return false
        reopen(last[1])
        return true
    }

    const answered = all.filter(p => p.value !== undefined)
    const labels = answered.filter(p => !isBlank(p.value)).map(p => p.options?.find(o => o.value === p.value)?.label || p.value)

    // Forma taşınacak sorgu: düz alan → değer, kademeli → JSON.
    const toQuery = () => {
        const q = new URLSearchParams()
        fields.forEach(f => {
            const v = values[f.key]
            if (f.type !== "cascade") { if (v !== undefined && !isBlank(v)) q.set(f.key, v); return }
            const chosen = Object.fromEntries(Object.entries(v || {}).filter(([, x]) => !isBlank(x)))
            if (Object.keys(chosen).length) q.set(f.key, JSON.stringify({ ...fixedFor(f), ...chosen }))
        })
        return q
    }

    return { panels: visible, allCount: all.length, complete, pick, back, reopen, labels, toQuery, hasSteps: fields.length > 0 }
}
