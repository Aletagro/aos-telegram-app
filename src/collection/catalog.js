import {groupBy, keyBy, orderBy, sortBy, sumBy, uniq, uniqBy} from 'lodash'
import {regimentSortesByGrandAlliances, unitsSortesByType} from '../utilities/utils'
import {normalize} from '../utilities/searchIndex'

// Alternate publications of the same miniatures. Images are shared even by
// different models, so an identical rowImage alone is not a reliable match.
const aliases = {
    'the thricefold discord': 'thricefold discord',
    'the jaws of itzl': 'sunblood pack',
    'domitans stormcoven': 'stormcoven',
    'skabbiks plaguepack': 'plaguepack',
    'arkanaut ironclad hero': 'arkanaut ironclad',
    'outlaw cannonade cogfort': 'cannonade cogfort',
    'ogor gluttons': 'gluttons',
    'pusgoyle blightlord': 'pusgoyle blightlords'
}

export function modelKey(name) {
    const base = name.replace(/^Scourge of (Ghyran |Aqshy: )/i, '').replace(/ \(\d+ models?\)$/i, '')
    const key = normalize(base)
    return aliases[key] || key
}

let cachedCatalog
let source

export function getCatalog(data) {
    if (source !== data.warscroll || !cachedCatalog) {
        cachedCatalog = createCatalog(data)
        source = data.warscroll
    }
    return cachedCatalog
}

export function createCatalog(data) {
    const factions = keyBy(data.faction_keyword, 'id')
    const links = groupBy(data.warscroll_faction_keyword, 'warscrollId')
    const scrolls = keyBy(data.warscroll, 'id')
    const profiles = groupBy(data.warscroll, unit => modelKey(unit.name))
    const models = Object.entries(profiles).map(([key, variants]) => {
        const sorted = sortBy(variants, ['isSpearhead', 'isLegends', item => normalize(item.name) !== key])
        const unit = sorted[0]
        // Spearhead profiles can carry unrelated faction links. Keep them for ID lookup.
        const regular = variants.filter(item => !item.isSpearhead)
        const armies = uniq((regular.length ? regular : variants).flatMap(item => (links[item.id] || []).map(link => link.factionKeywordId)))
        return {
            key, id: unit.id, name: unit.name, unit, armies,
            variants: sorted
        }
    })
    const byId = {}
    models.forEach(model => model.variants.forEach(unit => { byId[unit.id] = model }))
    const sections = orderBy(Object.values(factions).filter(faction =>
        faction.name !== 'Orruk Warclans' && !faction.armyOfRenown && !faction.name.startsWith('Grand Alliance ') &&
        models.some(model => model.armies.includes(faction.id))), 'name')
    const byName = keyBy(models, 'key')
    // Preserve the specific warscroll and squad size used by the set.
    const contents = links => {
        const members = {}
        links.forEach(({warscrollId, maxCount = 1}) => {
            const model = byId[warscrollId]
            if (!model) return
            const unit = scrolls[warscrollId]
            const amount = squadSize(unit) * maxCount
            const previous = members[model.key]?.amount || 0
            members[model.key] = {...model, unit, amount: previous + amount}
        })
        return Object.values(members)
    }

    const regiments = groupBy(data.ability_group_regiment_of_renown_linked_warscroll, 'abilityGroupId')
    const groups = sortBy(data.ability_group.filter(group => regiments[group.id]), 'name')
        .map(group => ({...group, keywords: scrolls[group.regimentOfRenownRowImageWarscrollId]?.referenceKeywords, members: contents(regiments[group.id])}))

    const spells = keyBy(data.lore_ability, 'id')
    const summons = groupBy(data.lore_ability_linked_warscroll, link => spells[link.loreAbilityId]?.loreId)
    const lores = sortBy(data.lore.filter(lore => summons[lore.id]), [lore => Boolean(lore.factionId), 'name'])
        .map(lore => ({
            id: lore.id, name: lore.name, faction: factions[lore.factionId]?.name,
            members: contents(uniqBy(summons[lore.id], 'warscrollId'))
        }))
    const summoned = new Set(lores.flatMap(lore => lore.members.map(model => model.key)))
    const unbound = models.filter(model => !summoned.has(model.key) &&
        model.variants.some(unit => unit.referenceKeywords?.includes('Manifestation')))
    if (unbound.length) lores.push({id: 'other', name: 'Other', members: unbound})
    const alliances = regimentSortesByGrandAlliances(groups)
    const remaining = groups.filter(group => !alliances.some(alliance => alliance.regiments.includes(group)))
    if (remaining.length) alliances.push({title: 'Other', regiments: remaining})
    const assigned = new Set([...groups, ...lores].flatMap(set => set.members.map(model => model.key)))
    const other = models.filter(model => !assigned.has(model.key) && !sections.some(army => model.armies.includes(army.id)))
    return {alliances, other, models: sortBy(models, model => model.name.toLowerCase()), byId, byName, sections, groups, lores, links}
}

export const squadSize = unit => Number(unit?.modelCount) || 1

export function armyModels(catalog, factionId) {
    return catalog.models.filter(model => model.armies.includes(factionId)).map(model => {
        const unit = model.variants.find(profile =>
            catalog.links[profile.id]?.some(link => link.factionKeywordId === factionId))
        return {...model, unit}
    })
}

export function armyStats(models, counts) {
    const owned = sumBy(models, model => counts[model.key]?.owned || 0)
    return {owned, points: armyPoints(models, counts)}
}

export function armyPoints(models, counts) {
    const points = sumBy(models, ({key, unit}) =>
        (counts[key]?.owned || 0) * (unit?.points || 0) / squadSize(unit))
    return Math.round(points)
}

export function modelSections(models) {
    const indexed = keyBy(models, model => model.unit?.id)
    const seen = new Set()
    const sections = unitsSortesByType(models.map(model => model.unit)).map(({title, units}) => {
        const members = units.filter(unit => !seen.has(unit.id)).map(unit => {
            seen.add(unit.id)
            return indexed[unit.id]
        })
        return {title, members}
    })
    const rest = models.filter(model => !seen.has(model.unit?.id))
    if (rest.length) sections.push({title: 'Other', members: rest})
    return sections.filter(section => section.members.length)
}
