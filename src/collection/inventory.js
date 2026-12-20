import {modelKey, squadSize} from './catalog'
import {changeCount} from './storage'

// A physical model can be shared by multiple warscrolls, but only used once.
export function requirements(catalog, units) {
    const needed = new Map()
    for (const unit of units) {
        if (!unit) continue
        const model = catalog.byId[unit.id] || (unit.name && catalog.byName[modelKey(unit.name)])
        if (!model) continue
        const profile = model.variants.find(item => item.id === unit.id) || model.unit
        const amount = (unit.modelCount || squadSize(profile)) * (unit.isReinforced ? 2 : 1)
        needed.set(model.key, (needed.get(model.key) || 0) + amount)
    }
    return needed
}

export function rosterNeeds(catalog, roster) {
    const units = [
        ...(roster.regiments || []).flatMap(regiment => regiment.units),
        ...(roster.auxiliaryUnits || []),
        ...(roster.regimentsOfRenownUnits || [])
    ]
    const terrain = roster.factionTerrain
    if (terrain) units.push(typeof terrain === 'string' ? {name: terrain} : terrain)
    const manifestations = roster.manifestationsList?.filter(Boolean)
    if (manifestations?.length) units.push(...manifestations)
    else if (roster.manifestationLore) {
        const lore = catalog.lores.find(item => item.name === roster.manifestationLore)
        if (lore) units.push(...lore.members.map(model => model.unit))
    }
    const needed = requirements(catalog, units)
    if (roster.regimentOfRenown && !roster.regimentsOfRenownUnits?.length) {
        const group = catalog.groups.find(item => item.id === roster.regimentOfRenown.id)
        group?.members.forEach(({key, amount}) => needed.set(key, (needed.get(key) || 0) + amount))
    }
    return needed
}

export function availability(needed, rows, used = new Map()) {
    let required = 0
    let covered = 0
    let owned = 0
    let remaining = 0
    const missing = []
    needed.forEach((amount, key) => {
        const count = rows[key]?.owned || 0
        const free = Math.max(0, count - (used.get(key) || 0))
        owned += count
        remaining += free
        required += amount
        covered += Math.min(amount, free)
        if (free < amount) missing.push({key, amount: amount - free})
    })
    return {required, covered, missing, owned, remaining}
}

export function fillWishlist(catalog, rows, missing) {
    return missing.reduce((next, {key, amount}) => amount > (next[key]?.wishlist || 0)
        ? changeCount(next, catalog.byName[key], 'wishlist', amount)
        : next, rows)
}
