export const allUnits = army => [
    ...(army.regiments || []).flatMap(group => group.units || []),
    ...(army.auxiliaryUnits || []), ...(army.regimentsOfRenownUnits || [])
]

// Order, general assignment, enhancements and weapon choices do not change the unit mix.
export function unitSignature(army) {
    return [army.regimentOfRenown?.id, ...allUnits(army)
        .map(unit => unit.id + (unit.isReinforced ? '+' : '')).sort()].join(',')
}

export function generatedMarker(army, style) {
    let hash = 2166136261
    for (const char of unitSignature(army)) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
    return {style, fingerprint: (hash >>> 0).toString(36)}
}

export function rosterNote(army) {
    let note = army.note
    if (typeof note === 'string') {
        try { note = JSON.parse(note || '{}') } catch { return {} }
    }
    const generated = note?.generated || army.generated
    if (!generated) return note || {}
    if (Array.isArray(army.regiments) && generatedMarker(army, generated.style).fingerprint !== generated.fingerprint) {
        return {...note, generated: undefined}
    }
    return {...note, generated}
}
