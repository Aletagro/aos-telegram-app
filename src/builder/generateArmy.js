import {styles, styleEvaluator} from './armyStyles'
import {cloneDeep, uniqBy} from 'lodash'
import Constants from '../Constants'
import {getDropsCount, getErrors, getStringAfterDash, isPotentialLegend, resetRoster} from '../utilities/utils'
import {GREAT_PLAN_LIMIT, GREAT_PLAN_STAGES, usesGreatPlan} from '../utilities/greatPlan'
import {requirements, rosterNeeds} from '../collection/inventory'
import {unitBundle, unitOptions} from './unitOptions'
import {prepareRoster} from './prepareRoster'

const db = require('../utilities/db')
const has = (unit, keyword) => unit.referenceKeywords?.includes(keyword)
function shuffled(items, random) {
    const copy = [...items]
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1))
        const value = copy[i]
        copy[i] = copy[j]
        copy[j] = value
    }
    return copy
}
const allUnits = army => [...army.regiments.flatMap(group => group.units), ...army.auxiliaryUnits, ...army.regimentsOfRenownUnits]

export function armyOptions(faction, source) {
    const army = source ? cloneDeep(source) : {}
    if (!source) resetRoster(army)
    army.allegianceId = faction.id
    army.allegiance = faction.name
    const {battleFormations, spellsLores, preyersLores, manifestationsLores, factionTerrains} = prepareRoster(army)
    const general = army.regiments[army.generalRegimentIndex]
    army.regiments = army.regiments.filter(group => group.units.length)
    army.generalRegimentIndex = general && army.regiments.includes(general) ? army.regiments.indexOf(general) : null
    const units = uniqBy(unitOptions({alliganceId: faction.id, showLegends: true, isAuxiliary: true})
        .units.flatMap(section => section.units), 'id').filter(unit => !unit.requiredPrimaryHeroWarscrollId)
    return {army, manifestationsLores, factionTerrains, preserveTerrain: Boolean(source?.factionTerrain), battleFormations, spellsLores, preyersLores, units}
}

function fillRules(army, config, options, pick, shuffle) {
    if (!army.battleFormation && config.battleFormations.length) {
        const allowed = config.battleFormations.filter(item => (!options.formation || item.id === options.formation) &&
            (!item.isLegends || options.legends) && army.points.all + (item.points || 0) <= army.pointsLimit)
        const formation = pick(allowed)
        if (!formation) return false
        army.battleFormation = formation.name
        army.points.battleFormation = formation.points || 0
        army.points.all += army.points.battleFormation
    }
    const cards = db.data.rule_container.filter(card => card.ruleSectionId === Constants.tacticsCardPublicationId &&
        card.title.includes('Battle Tactics Card') && !army.tactics.some(item => item.id === card.id || item.name === getStringAfterDash(card.title)))
    for (const card of shuffle(cards).slice(0, 2 - army.tactics.length)) {
        army.tactics.push({...card, name: getStringAfterDash(card.title)})
    }
    if (usesGreatPlan(army)) {
        army.greatPlanStages = [...new Set([...(army.greatPlanStages || []), ...shuffle(GREAT_PLAN_STAGES).map(stage => stage.id)])].slice(0, GREAT_PLAN_LIMIT)
    }
    for (const [field, lores] of [['spellsLore', config.spellsLores], ['prayersLore', config.preyersLores]]) {
        if (!army[field]) army[field] = pick(lores.filter(lore => !lore.points))?.name || ''
    }
    return true
}

export const defaults = {limit: 2000, drops: '', pool: '', required: {}, excluded: [], formation: '',
    legends: false, potential: true, auxiliaries: false, renown: false}

// Keep the search bounded. Only validated, distinct compositions reach the preview.
export function* armySearch(config, catalog, rows, settings = {}, random = Math.random) {
    const pick = items => items[Math.floor(random() * items.length)]
    const shuffle = items => shuffled(items, random)
    const options = {...defaults, ...settings}
    const noMatch = {lists: [], reason: 'No list found. Check your heroes, model counts and limits.'}
    const base = cloneDeep(config.army)
    if (options.pool && !config.preserveTerrain && base.factionTerrain) {
        const terrain = catalog.models.find(model => model.name === base.factionTerrain)
        if (!rows?.[terrain?.key]?.[options.pool]) {
            base.factionTerrain = ''
            base.omitDefaultTerrain = true
        }
    }
    for (const field of ['spellsLore', 'prayersLore', 'manifestationLore']) {
        const priceKey = field === 'manifestationLore' ? 'manifestations' : field
        if (base[field] && base.points[priceKey] == null) {
            base.points[priceKey] = db.data.lore.find(lore => lore.name === base[field])?.points || 0
            base.points.all += base.points[priceKey]
        }
    }
    const maxDrops = Number(options.drops) || Infinity
    if (base.points.all > options.limit || base.regiments.length + Number(!!base.regimentOfRenown) > 5) return noMatch
    const picker = {alliganceId: base.allegianceId, showLegends: options.legends, hidePotentialLegends: !options.potential}
    const allowed = unit => unit && !options.excluded.includes(unit.id) && (options.legends || !unit.isLegends) &&
        (options.potential || !isPotentialLegend(unit))
    const enough = (needed, used) => !options.pool || [...needed].every(([key, count]) =>
        count + (used.get(key) || 0) <= (rows?.[key]?.[options.pool] || 0))
    const existing = rosterNeeds(catalog, base)
    if (options.pool) {
        const needed = new Map(existing)
        for (const [unitId, count] of Object.entries(options.required)) {
            const model = catalog.byId[unitId]
            const unit = config.units.find(item => item.id === unitId)
            if (!model || !unit) return noMatch
            const included = allUnits(base).filter(item => item.id === unitId).length
            const extra = Math.max(0, count - included) * (unit.modelCount || 1)
            needed.set(model.key, (needed.get(model.key) || 0) + extra)
        }
        const missing = []
        needed.forEach((count, key) => {
            const shortage = count - (rows?.[key]?.[options.pool] || 0)
            if (shortage > 0) missing.push({key, name: catalog.byName[key].name, amount: shortage})
        })
        if (missing.length) return {lists: [], reason: 'Missing models', missing}
    }
    if (getDropsCount(base) > maxDrops || !allUnits(base).every(allowed)) return noMatch

    const groups = new Map()
    const candidates = (type, heroId) => {
        const key = heroId || type
        if (groups.has(key)) return groups.get(key)
        const flags = {...picker, heroId, isAuxiliary: type === 'aux', isRegimentsOfRenown: type === 'ror'}
        const {units} = unitOptions(flags)
        const choices = []
        for (const unit of uniqBy(units.flatMap(item => item.units || [item]), 'id')) {
            const cost = unit.points || unit.regimentOfRenownPointsCost
            if (!allowed(unit) || !cost || unit.requiredPrimaryHeroWarscrollId || (type === 'aux' && has(unit, 'Hero'))) continue
            const bundle = unitBundle(unit, flags)
            if (!bundle.length || !bundle.every(allowed)) continue
            const add = (members, points) => {
                const needed = requirements(catalog, members)
                if (points * 2 <= options.limit && enough(needed, existing)) choices.push({unit, members, points, needed, type})
            }
            add(bundle, cost)
            if (type === 'child' && bundle.length === 1 && !unit.cannotBeReinforced && !has(unit, 'Hero') && !has(unit, 'Unique')) {
                add([{...unit, isReinforced: true, points: cost * 2}], cost * 2)
            }
        }
        groups.set(key, choices)
        return choices
    }

    const lores = config.manifestationsLores.map(lore => ({
        lore, members: catalog.lores.find(set => set.id === lore.id)?.members.map(model => model.unit) || []
    })).filter(set => set.members.length && set.members.every(allowed))
    const heroes = candidates('hero')
    if (!base.regiments.length && !heroes.length) {
        return {lists: [], reason: 'No eligible hero. Check the collection filter, exclusions and points limit.'}
    }
    const results = new Map()
    const styled = options.style && options.style !== 'balanced'
    const evaluator = (styled || options.discover) && styleEvaluator(db.data, options.limit)
    const stylesToTry = Object.keys(styles)
    const required = {...options.required}
    if (base.requiredGeneral) required[base.requiredGeneral.id] = Math.max(1, required[base.requiredGeneral.id] || 0)
    const fixedGeneral = base.generalRegimentIndex
    for (let attempt = 0; attempt < (options.discover ? 120 : 80); attempt++) {
        yield attempt
        const style = options.discover ? stylesToTry[attempt % stylesToTry.length] : options.style
        // Keep some unbiased attempts for restrictive regiments and mandatory picks.
        const prefer = pool => {
            if (!style || style === 'balanced' || attempt % 7 === 0 || !pool.length) return pick(pool)
            const weight = item => evaluator.preference(item.members[0], style)
            const best = Math.max(...pool.map(weight))
            return pick(pool.filter(item => weight(item) === best))
        }
        const army = cloneDeep(base)
        army.pointsLimit = Number(options.limit)
        if (!fillRules(army, config, options, pick, shuffle)) continue
        const used = new Map(existing)
        const counts = new Map()
        const unique = new Set()
        const record = unit => {
            counts.set(unit.id, (counts.get(unit.id) || 0) + 1)
            if (has(unit, 'Unique')) unique.add(unit.name)
        }
        allUnits(army).forEach(record)
        const wanted = id => (required[id] || 0) > (counts.get(id) || 0)
        const priority = id => wanted(id) || (army.requiredUnitsIds?.includes(id) && !counts.has(id))
        const canAdd = item => item.points + army.points.all <= army.pointsLimit &&
            item.members.every(unit => !unique.has(unit.name)) && enough(item.needed, used)
        const apply = item => {
            army.points.all += item.points
            item.members.forEach(record)
            item.needed.forEach((count, id) => used.set(id, (used.get(id) || 0) + count))
        }
        const canDrop = () => getDropsCount(army) < maxDrops
        const canStart = () => canDrop() && army.regiments.length + Number(Boolean(army.regimentOfRenown)) < 5
        const addLeader = () => {
            const possible = heroes.filter(canAdd)
            // Nagash has a separate warscroll in each Death faction. Keep him available
            // when required or when the player has no other eligible leader.
            const alternatives = possible.filter(item => !item.unit.name.startsWith('Nagash,'))
            const pool = alternatives.length && alternatives.length < possible.length && random() < .75 ? alternatives : possible
            const choice = possible.find(item => item.unit.id === army.requiredGeneral?.id && !counts.has(item.unit.id)) ||
                pick(possible.filter(item => priority(item.unit.id))) || prefer(pool)
            if (!choice) return false
            apply(choice)
            army.regiments.push({heroId: choice.unit.id, units: [...choice.members], points: choice.points})
            return true
        }
        const target = 1 + attempt % 5
        while (canStart() && (army.regiments.length < target || heroes.some(item => wanted(item.unit.id) && canAdd(item)))) {
            if (!addLeader()) break
        }
        if (!army.regiments.length) continue
        if (fixedGeneral === null) {
            const preferred = army.regiments.findIndex(group => army.requiredGeneral
                ? group.heroId === army.requiredGeneral.id : has(group.units[0], 'Warmaster'))
            army.generalRegimentIndex = Math.max(0, preferred)
        }
        if (options.renown && !army.regimentOfRenown && canStart() && attempt % 2) {
            const choice = pick(candidates('ror').filter(canAdd))
            if (choice) {
                apply(choice)
                army.regimentOfRenown = choice.unit
                army.regimentsOfRenownUnits = choice.members
            }
        }
        const choose = possible => {
            const preferred = possible.filter(item => priority(item.unit.id))
            const pool = preferred.length ? preferred : possible
            if (attempt % 3 === 0) return pool.sort((a, b) => b.points - a.points)[0]
            return prefer(pool)
        }
        for (const group of shuffle(army.regiments)) {
            const capacity = army.regiments[army.generalRegimentIndex] === group ? 5 : 4
            const children = candidates('child', group.heroId || group.units[0].id)
            while (group.units.length < capacity) {
                const choice = choose(children.filter(item => group.units.length + item.members.length <= capacity &&
                    (!item.unit.onlyOne || !group.units.some(member => member.id === item.unit.id || member.onlyOne === item.unit.onlyOne)) && canAdd(item)))
                if (!choice) break
                apply(choice)
                group.units.push(...choice.members)
                group.points += choice.points
            }
        }
        if (options.auxiliaries) {
            while (canDrop() && army.auxiliaryUnits.length < 32) {
                const choice = choose(candidates('aux').filter(canAdd))
                if (!choice) break
                apply(choice)
                army.auxiliaryUnits.push(...choice.members)
            }
        }
        if (Object.keys(required).some(wanted)) continue
        if (!army.factionTerrain && !army.omitDefaultTerrain) {
            const terrain = pick(config.factionTerrains.filter(item => allowed(item) &&
                army.points.all + (item.points || 0) <= army.pointsLimit && enough(requirements(catalog, [item]), used)))
            if (terrain) {
                army.factionTerrain = terrain.name
                army.points.terrain = terrain.points || 0
                army.points.all += army.points.terrain
            }
        }
        if (!army.manifestationLore && allUnits(army).some(unit => has(unit, 'Wizard') || has(unit, 'Priest'))) {
            const set = pick(lores.filter(({lore, members}) => army.points.all + (lore.points || 0) <= army.pointsLimit &&
                enough(requirements(catalog, members), used)))
            if (set) {
                army.manifestationLore = set.lore.name
                army.manifestationsList = set.members
                army.points.manifestations = set.lore.points || 0
                army.points.all += army.points.manifestations
            }
        }
        if (getErrors(army).length || !enough(rosterNeeds(catalog, army), new Map())) continue
        const signature = [army.regimentOfRenown?.id, ...allUnits(army)
            .map(unit => unit.id + (unit.isReinforced ? '+' : '')).sort()].join(',')
        const previous = results.get(signature)
        if (!previous || previous.points.all < army.points.all || (previous.points.all === army.points.all && getDropsCount(previous) > getDropsCount(army))) {
            results.set(signature, army)
        }
    }
    if (!results.size) return noMatch
    const ranked = [...results.values()].map(army => ({
        army, scores: evaluator ? evaluator.evaluate(allUnits(army)) : {}
    }))
    const best = id => {
        const rank = item => item.army.points.all / options.limit + .3 * (item.scores[id] || 0)
        return ranked.filter(item => !id || id === 'balanced' || item.scores[id])
            .sort((a, b) => rank(b) - rank(a) || getDropsCount(a.army) - getDropsCount(b.army))
            .slice(0, 3).map(item => item.army)
    }
    if (options.discover) {
        const examples = {}
        for (const id of stylesToTry) {
            const [example] = best(id)
            if (example) examples[id] = example
        }
        return {examples}
    }
    const lists = best(options.style).map(item => cloneDeep(item))
    if (!lists.length) return noMatch
    return {lists}
}
