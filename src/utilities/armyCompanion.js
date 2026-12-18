import {compact, uniq, filter, find, groupBy, map, sortBy, uniqBy} from 'lodash'
import Constants from '../Constants'
import {prepareRoster, selectedLore} from './prepareRoster'
import {findEnhancementByName, getInfo, getManifestationInfo, findTacticRules} from './utils'
import {getGreatPlanStages} from './greatPlan'
import {getOtherEnhancementNames} from './loadList'
import {normalize} from './searchIndex'

const db = require('./db')

export const phases = [
    'Deployment', 'Start of Battle Round', 'Start of Turn', 'Hero Phase', 'Movement Phase',
    'Shooting Phase', 'Charge Phase', 'Combat Phase', 'End of Turn', 'End of Battle Round',
    'Passive', 'Other'
]

export function timing(ability) {
    const text = normalize(ability.phaseDetails)
    const reaction = Boolean(ability.reaction || text.includes('reaction'))
    const turn = /enemy (turn|\w+ phase)/.test(text) ? 'enemy'
        : /your (turn|\w+ phase)/.test(text) ? 'your' : 'both'
    if (text.includes('passive')) return {phase: 'Passive', turn: 'both', reaction}
    if (text.includes('deployment')) return {phase: 'Deployment', turn: 'both', reaction}
    if (/start of .*round/.test(text)) return {phase: 'Start of Battle Round', turn, reaction}
    if (/end of .*round/.test(text)) return {phase: 'End of Battle Round', turn, reaction}
    if (/start of (any |your |enemy )?turn/.test(text)) return {phase: 'Start of Turn', turn, reaction}
    if (/end of (any |your |enemy )?turn/.test(text)) return {phase: 'End of Turn', turn, reaction}
    const explicit = phases.find(name => name.endsWith('Phase') && text.includes(name.toLowerCase()))
    if (explicit) return {phase: explicit, turn, reaction}
    const stored = phases.find(name => normalize(name) === normalize(ability.phase?.replace(/([A-Z])/g, ' $1')))
    if (!reaction) return {phase: stored || 'Other', turn, reaction}

    const trigger = text.split('reaction').pop()
    const targets = reactionPhases(trigger, stored)
    return {phase: targets[0], additionalPhases: targets.slice(1), turn, reaction}
}

const turnPhases = phases.slice(phases.indexOf('Start of Turn'), phases.indexOf('End of Turn') + 1)

function reactionPhases(trigger, stored) {
    if (/\b(attack ability|shoot or fight|all out defence)\b/.test(trigger)) return ['Shooting Phase', 'Combat Phase']
    if (stored && stored !== 'Start of Turn') return [stored]
    if (/non core ability|declared a command|used a command/.test(trigger)) return turnPhases
    const matches = [
        [/\b(spell|prayer|chanting roll)\b/, 'Hero Phase'],
        [/\b(move ability|run|retreat|redeploy)\b/, 'Movement Phase'],
        [/\bshoot\b/, 'Shooting Phase'],
        [/\b(charge|rampage)\b/, 'Charge Phase'],
        [/\b(fight|rampage)\b/, 'Combat Phase']
    ].filter(([pattern]) => pattern.test(trigger))
    return matches.length ? matches.map(([, phase]) => phase) : [stored || 'Other']
}

// A quoted trigger may be a faction rule, a unit ability or a universal command.
// Prefer the actual roster when multiple publications use the same name.
function resolveReactions(entries, data) {
    const sources = entries.filter(entry => entry.phase && !entry.reaction)
    const byName = groupBy(sources, entry => normalize(entry.ability.name))
    let index
    const lookup = name => {
        if (byName[name]) return byName[name]
        if (!index) {
            const rules = [...data.ability, ...data.warscroll_ability, ...data.battle_formation_rule, ...data.lore_ability]
            index = groupBy(rules, rule => normalize(rule.name))
        }
        return map(index[name], rule => timing(rule)).filter(item => !item.reaction)
    }

    entries.filter(entry => entry.reaction).forEach(entry => {
        const details = entry.ability.phaseDetails || ''
        const names = [...details.matchAll(/[‘']([^’']+)[’']\s+(?:ability|command)/gi)]
        if (names.length !== 1 || /\bor\b/i.test(details)) return
        const candidates = lookup(normalize(names[0][1]))
        const phases = uniq(map(candidates, 'phase'))
        if (phases.length !== 1 || ['Passive', 'Other'].includes(phases[0])) return
        entry.phase = phases[0]
        entry.additionalPhases = []
        const turns = uniq(map(candidates, 'turn'))
        if (entry.turn !== 'both' || turns.length !== 1 || turns[0] === 'both') return
        if (/you declared/i.test(details)) entry.turn = turns[0]
        if (/opponent declared/i.test(details)) entry.turn = turns[0] === 'your' ? 'enemy' : 'your'
    })
}

function collectUnits(list) {
    const extra = getOtherEnhancementNames(list.allegianceId)
    const entries = []
    const add = (units, origin) => units.forEach(unit => {
        const enhancements = compact([unit.artefact, unit.heroicTrait, ...extra.map(key => unit[key])])
        entries.push({unit, origin, enhancements})
    })
    list.regiments.forEach((regiment, i) => add(regiment.units, 'Regiment ' + (i + 1)))
    add(list.auxiliaryUnits, 'Auxiliary')
    add(list.regimentsOfRenownUnits, list.regimentOfRenown?.name || 'Regiment of Renown')
    return map(groupBy(entries, entry => entry.unit.id), copies => ({
        unit: copies[0].unit, copies
    }))
}

export function buildCompanion(source) {
    const {data} = db
    const list = prepareRoster(source, data)
    const units = collectUnits(list)
    const entries = []
    const missing = []
    const add = (group, sourceName, ability, kind = 'ability', unit) => {
        if (!ability) return
        entries.push({id: entries.length, group, source: sourceName, ability, kind, unit,
            ...(['tactic', 'note'].includes(kind) ? {} : timing(ability))})
    }

    const traits = getInfo(Constants.armyEnhancements[0], {id: list.allegianceId, name: list.allegiance})
    traits?.abilities.forEach(group => {
        if (group.subsectionRulesText || group.restrictionText) {
            add('Battle Traits', list.allegiance, {...group, name: group.subsectionName || group.name}, 'note')
        }
        group.abilities.forEach(item => add('Battle Traits', list.allegiance, item))
    })
    getGreatPlanStages(list.greatPlanStages).forEach(stage => add('Great Plan Stages', list.allegiance, stage, 'note'))
    const formation = find(data.battle_formation, {name: list.battleFormation, factionId: list.allegianceId})
    if (formation) {
        filter(data.battle_formation_rule, ['battleFormationId', formation.id])
            .forEach(rule => add('Battle Formation', formation.name, rule, 'battle_formation_rule'))
    } else if (list.battleFormation) missing.push(list.battleFormation)

    units.forEach(({unit, copies}) => copies.forEach((copy, i) => {
        const bearer = copies.length > 1 ? unit.name + ' · ' + copy.origin + ' #' + (i + 1) : unit.name
        copy.enhancements.forEach(name => {
            const ability = findEnhancementByName(name, list.allegianceId)
            if (ability) add('Enhancements', bearer, ability, 'ability', copy.unit)
            else missing.push(name)
        })
        compact([copy.unit.marksOfChaos, copy.unit.otherWarscrollOption]).forEach(name => {
            if (copy.enhancements.includes(name)) return
            // Options belong to the warscroll. An unrelated artefact can have the same name.
            add('Unit options', bearer, {name}, 'note', copy.unit)
        })
    }))
    if (list.regimentOfRenown) {
        filter(data.ability, ['abilityGroupId', list.regimentOfRenown.id])
            .forEach(ability => add('Regiment of Renown', list.regimentOfRenown.name, ability))
    }
    const lore = name => selectedLore(data, name, list.allegianceId)
    const addLore = (name, group) => {
        if (!name) return
        const selected = lore(name)
        if (!selected) return missing.push(name)
        filter(data.lore_ability, ['loreId', selected.id]).forEach(item => add(group, name, item, 'lore_ability'))
    }
    addLore(list.spellsLore, 'Spell Lore')
    addLore(list.prayersLore, 'Prayer Lore')
    const context = {allegianceId: list.allegianceId, loreId: lore(list.manifestationLore)?.id}
    const terrain = list.factionTerrain && find(data.warscroll, ['name', list.factionTerrain])
    const scrolls = groupBy(data.warscroll_ability, 'warscrollId')
    const linkedOptions = groupBy(data.option.filter(option => option.warscrollAbilityId), 'optionGroupId')
    const addScroll = (unit, group, copies = []) => {
        const excluded = new Set()
        const options = map(copies, copy => copy.unit.otherWarscrollOption)
        // Only filter mutually exclusive options when every copy has a known selection.
        data.option_group.filter(item => item.warscrollId === unit.id && item.limit === 1).forEach(item => {
            const choices = linkedOptions[item.id]
            if (!choices || choices.length < 2 || !options.length) return
            if (!options.every(name => find(choices, {otherWarscrollOption: name}))) return
            choices.filter(choice => !options.includes(choice.otherWarscrollOption))
                .forEach(choice => excluded.add(choice.warscrollAbilityId))
        })
        scrolls[unit.id]?.filter(item => !excluded.has(item.id))
            .forEach(item => add(group, unit.name, item, 'warscroll_ability', unit))
        filter(data.warscroll_terrain_ability, ['warscrollId', unit.id]).forEach(link => {
            const trait = find(data.terrain_ability, ['id', link.terrainAbilityId])
            if (trait) add(group, unit.name, {...trait, rulesText: trait.rules}, 'note', unit)
        })
    }
    if (terrain) addScroll(terrain, 'Faction Terrain')
    else if (list.factionTerrain) missing.push(list.factionTerrain)
    const manifestations = uniqBy(list.manifestationsList, 'id')
    manifestations.forEach(unit => {
        add('Manifestations', unit.name, getManifestationInfo(unit, context), 'lore_ability', unit)
        addScroll(unit, 'Manifestations')
    })
    units.forEach(({unit, copies}) => addScroll(unit, 'Unit abilities', copies))
    list.tactics.forEach(name => {
        const card = find(data.battle_tactic_card, {name})
        const rule = findTacticRules(name)
        if (!card) return missing.push(name)
        const parts = rule && filter(data.rule_container_component, {ruleContainerId: rule.id})
        const stages = filter(data.battle_tactic, ['battleTacticCardId', card.id])
        const ordered = sortBy(parts, 'displayOrder')
        ordered.filter(part => part.contentType === 'ability')
            .forEach(part => add('Battle Tactics', name, find(data.ability, ['id', part.abilityId])))
        const ids = map(ordered, 'battleTacticId')
        sortBy(stages, stage => ids.indexOf(stage.id))
            .forEach(stage => add('Battle Tactics', name, stage, 'tactic'))
    })
    const universal = (items, group) => items.forEach(({id, name}) => {
        const ability = find(data.ability, {id})
        if (ability) add(group, group, ability)
        else missing.push(name)
    })
    universal(Constants.universalCommands, 'Universal Commands')
    universal(Constants.universalAbilities, 'Universal Abilities')
    resolveReactions(entries, data)
    return {list, units, entries, terrain, manifestations, context, missing}
}
