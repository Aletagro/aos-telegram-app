import Constants from '../Constants'
import {canTakeUniversalArtefact} from '../utilities/artefacts'
import {canTakeOtherEnhancement, isCogfortUnit} from '../utilities/enhancements'
import {getStringAfterDash} from '../utilities/utils'
import {allUnits} from '../utilities/generatedRoster'
import {styleProfiles} from './styleProfiles'

const db = require('../utilities/db')

// Prefer formations whose friendly targets actually occur in the list.
// Match combined keywords on one model, never across two unrelated units.
function targets(rule) {
    const text = [rule.phaseDetails, rule.declare, rule.effect].join(' ').toLowerCase()
    return Array.from(text.matchAll(/friendly\s+((?:non[-‐‑])?\*\*[^*]+\*\*(?:\s+(?:or\s+)?(?:non[-‐‑])?\*\*[^*]+\*\*)*)/g),
        match => match[1].split(' or ').map(term => term.replace(/\*\*/g, '').replace(/[‐‑]/g, '-')))
}

function matches(term, labels) {
    let rest = ' ' + term + ' '
    for (const label of labels) {
        if (rest.includes(' non-' + label + ' ')) return false
        rest = rest.replace(' ' + label + ' ', ' ')
    }
    return !rest.trim() || /^non-\S+$/.test(rest.trim())
}

function formationScore(targetsByRule, profiles, faction) {
    if (!targetsByRule.length) return 0.5
    let score = 0
    for (const choices of targetsByRule) {
        const count = profiles.filter(p => choices.some(term => matches(term, p.labels))).length
        if (!count) return -1
        // A generic faction buff is useful, but should not outrank a well-supported specialist formation.
        score += choices.includes(faction) ? .5 : .25 + count / profiles.length
    }
    return score / targetsByRule.length
}

// Card objectives are scenario-specific. Unknown cards get a neutral score.
export function tacticScore(name, profiles) {
    const n = profiles.length
    const count = key => profiles.filter(p => p.scores[key]).length
    const heroes = count('heroes')
    const speed = profiles.reduce((sum, p) => sum + p.mobility, 0) / n
    const line = profiles.filter(p => p.line).length
    const spread = Math.min(n / 8, 1)
    switch (name) {
        case 'Legend of the Parch': return heroes < 2 ? -1 : 1 + speed + Math.min(heroes, 4) / 4
        case 'Flanking Firestorm': return n < 2 ? -1 : speed + Math.min(2, count('fast')) * .6 + spread * .5
        case 'Siege of Ashes': return n < 3 ? -1 : 1 + Math.min(line, 3) * .4
        case 'Burning for Vengeance': return n < 4 ? -1 : spread + speed + Math.min(count('msu'), 4) * .2
        case 'Smokescreen': return spread + line / n + count('horde') / n
        case 'Blazing Onslaught': return .5 + Math.min(1, count('shooting') * .5) + (count('magic') ? .8 : 0)
        case 'Scorched Earth': return speed + spread + Math.min(count('fast'), 3) * .2
        default: return 1
    }
}

function equip(army, base, groups, profile, shuffle) {
    const slots = []
    const collect = (units, start, regiment) => {
        for (let i = start; i < units.length; i++) {
            // Pool entries and duplicate squads share their original warscroll.
            const unit = {...units[i]}
            units[i] = unit
            if (!unit.referenceKeywords?.includes('Unique')) slots.push({unit, regiment})
        }
    }
    army.regiments.forEach((g, i) => collect(g.units, base.regiments[i]?.units.length || 0, g))
    collect(army.auxiliaryUnits, base.auxiliaryUnits.length)
    const units = allUnits(army)
    for (const {key, abilities, limit, special} of groups) {
        const chosen = units.map(u => u[key]).filter(Boolean)
        if (chosen.length >= limit) continue
        const candidates = []
        for (const {unit, regiment} of slots) {
            if (unit[key]) continue
            if (special ? !canTakeOtherEnhancement(unit, special) :
                !unit.referenceKeywords?.includes('Hero') || isCogfortUnit(unit)) continue
            const p = profile(unit)
            for (const ability of abilities) {
                if (key === 'artefact' && !canTakeUniversalArtefact(ability, unit)) continue
                const text = [ability.declare, ability.effect].join(' ')
                const spell = /this (?:unit|model|hero).{0,30}cast|casting rolls? for this/i.test(text)
                const prayer = /this (?:unit|model|hero).{0,30}chant|chanting rolls? for this/i.test(text)
                if ((spell && !p.scores.magic) || (prayer && !p.labels.includes('priest'))) continue
                let score = Math.min(1, p.points / 400)
                if (/shoot|ranged weapon/i.test(text)) score += p.scores.shooting
                if (/charge|melee weapon/i.test(text)) score += p.mobility
                if (spell || prayer) score++
                candidates.push({unit, regiment, ability, score})
            }
        }
        for (const {unit, regiment, ability} of shuffle(candidates).sort((a, b) => b.score - a.score)) {
            const cost = ability.points || 0
            if (unit[key] || chosen.includes(ability.name) || army.points.all + cost > army.pointsLimit) continue
            if (cost && (unit.points + cost) * 2 > army.pointsLimit) continue
            unit[key] = ability.name
            unit[key + '-points'] = cost
            unit.points += cost
            if (regiment) regiment.points += cost
            army.points.all += cost
            chosen.push(ability.name)
            if (chosen.length >= limit) break
        }
    }
}

export function planRules(config, options, shuffle) {
    const {data} = db
    const profile = styleProfiles(data)
    const formations = config.army.battleFormation ? [] : config.battleFormations
        .filter(item => (!options.formation || item.id === options.formation) && (!item.isLegends || options.legends))
        .map(item => ({...item, targets: data.battle_formation_rule.filter(rule => rule.battleFormationId === item.id).flatMap(targets)}))
    const cards = data.rule_container.filter(card => card.ruleSectionId === Constants.tacticsCardPublicationId &&
        card.title.includes('Battle Tactics Card')).map(card => ({...card, name: getStringAfterDash(card.title)}))
    const groups = config.otherEnhancements.map(special => {
        const group = data.ability_group.find(g => g.id === special.id)
        return {key: special.name, special, abilities: special.abilities, limit: group.rosterLevelLimit ?? Infinity}
    })
    groups.push({key: 'heroicTrait', limit: 1, abilities: config.heroicTraits},
        {key: 'artefact', limit: 1, abilities: config.artefacts})
    const reserve = formations.length ? Math.min(...formations.map(f => f.points || 0)) : 0
    function apply(army) {
        const profiles = allUnits(army).map(profile)
        if (!army.battleFormation && config.battleFormations.length) {
            const choices = shuffle(formations.filter(f => army.points.all + (f.points || 0) <= army.pointsLimit))
                .map(f => ({f, score: formationScore(f.targets, profiles, army.allegiance.toLowerCase())}))
            const selected = choices.sort((a, b) => b.score - a.score)[0]?.f
            if (!selected) return false
            army.battleFormation = selected.name
            army.points.battleFormation = selected.points || 0
            army.points.all += army.points.battleFormation
        }
        const available = cards.filter(card => !army.tactics.some(t => t.id === card.id || t.name === card.name))
        const ranked = shuffle(available).map(card => ({card, score: tacticScore(card.name, profiles)}))
        ranked.sort((a, b) => b.score - a.score)
        for (const {card} of ranked.slice(0, Math.max(0, 2 - army.tactics.length))) army.tactics.push(card)
        equip(army, config.army, groups, profile, shuffle)
        return true
    }
    return {reserve, apply}
}
