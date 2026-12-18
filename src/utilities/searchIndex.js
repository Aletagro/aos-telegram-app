import {deburr, groupBy, keyBy, orderBy, uniq} from 'lodash'
import Constants from '../Constants'
import {isPotentialLegend} from './utils'

export const normalize = value => deburr(value || '').toLowerCase()
    .replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

const compact = text => text.replaceAll(' ', '')
const plain = text => (text || '').replace(/\*/g, '').replace(/\s+/g, ' ').trim()

const aliases = {
    sce: 'stormcast eternals', gsg: 'gloomspite gitz', dok: 'daughters of khaine',
    bok: 'blades of khorne', fec: 'flesh eater courts', kh: 'khazalite holds',
    lrl: 'lumineth realm lords', obr: 'ossiarch bonereapers', ko: 'kharadron overlords',
    sbgl: 'soulblight gravelords', mon: 'maggotkin of nurgle', std: 'slaves to darkness',
    idk: 'idoneth deepkin', dot: 'disciples of tzeentch', cos: 'cities of sigmar',
    hos: 'hedonites of slaanesh', sob: 'sons of behemat', nh: 'nighthaunt',
    крысы: 'skaven', жаба: 'slann', жабы: 'slann', скейвены: 'skaven',
    штормкасты: 'stormcast eternals', крулеклювы: 'kruleboyz'
}

// One insertion, deletion, substitution or adjacent transposition.
function near(word, token) {
    if (Math.abs(word.length - token.length) > 1) return false
    let i = 0
    while (i < word.length && word[i] === token[i]) i++
    if (word.length !== token.length) {
        const [long, short] = word.length > token.length ? [word, token] : [token, word]
        return long.slice(i + 1) === short.slice(i)
    }
    return word.slice(i + 1) === token.slice(i + 1) ||
        (word[i] === token[i + 1] && word[i + 1] === token[i] && word.slice(i + 2) === token.slice(i + 2))
}

let cachedData
let cachedIndex

export function getSearchIndex(data) {
    if (cachedData === data.warscroll) return cachedIndex
    const entries = []
    const add = (category, title, item, options = {}) => {
        if (!title) return
        const name = normalize(title)
        const entry = {
            category, title, item, ...options, name, joined: compact(name),
            words: name.split(' '),
            secondary: normalize(options.secondary),
            body: normalize(options.text),
            status: options.legend ? 2 : options.potential ? 1 : 0
        }
        entries.push(entry)
        return entry
    }
    const units = keyBy(data.warscroll.filter(unit => !unit.isSpearhead), 'id')
    const oldPublications = new Set(data.publication_publication_group
        .filter(link => link.publicationGroupId === Constants.sogPublicationId)
        .map(link => link.publicationId))
    const oldUnits = new Set(data.warscroll_publication
        .filter(link => oldPublications.has(link.publicationId)).map(link => link.warscrollId))
    const status = {}
    const flags = unit => status[unit.id]
    Object.values(units).forEach(unit => {
        const legend = unit.isLegends || oldUnits.has(unit.id)
        status[unit.id] = {legend, potential: !legend && isPotentialLegend(unit)}
        add('Warscrolls', unit.name, unit, {
            ...flags(unit), secondary: unit.referenceKeywords, keywords: unit.referenceKeywords
        })
    })
    const factions = keyBy(data.faction_keyword, 'id')
    const factionName = id => factions[id]?.name
    data.faction_keyword.forEach(item => {
        if (item.name === 'Orruk Warclans' || item.name.startsWith('Grand Alliance ')) return
        add(item.armyOfRenown ? 'Armies of Renown' : 'Allegiances', item.name, item, {
            source: factionName(item.parentFactionKeywordId), legend: item.isLegends
        })
    })
    const addUnitItem = (category, item) => {
        const unit = units[item.warscrollId]
        if (unit) add(category, item.name, item, {unit, source: unit.name, ...flags(unit)})
    }
    data.warscroll_ability.forEach(item => addUnitItem('Warscroll Abilities', item))
    data.warscroll_weapon.forEach(item => addUnitItem('Weapons', item))

    const formations = keyBy(data.battle_formation, 'id')
    data.battle_formation_rule.forEach(item => {
        const formation = formations[item.battleFormationId]
        if (!formation) return
        add('Battle Formation', formation.name, item, {
            source: [item.name, factionName(formation.factionId)].filter(Boolean).join(' · '),
            secondary: item.name, legend: formation.isLegends
        })
    })
    const groups = keyBy(data.ability_group, 'id')
    const lores = keyBy(data.lore, 'id')
    const categories = {
        artefactsOfPower: 'Artefacts of Power', heroicTraits: 'Heroic Traits',
        battleTraits: 'Battle Traits', otherEnhancements: 'Enhancements'
    }
    data.ability_group.forEach(group => {
        if (group.abilityGroupType === 'regimentOfRenown') {
            add('Regiment of Renown', group.name, group, {legend: group.isLegends})
        }
    })
    data.ability.forEach(item => {
        const group = groups[item.abilityGroupId]
        const category = categories[group?.abilityGroupType] || 'Abilities'
        add(category, item.name, item, {
            source: group?.name || factionName(group?.factionId),
            secondary: group?.name, legend: group?.isLegends
        })
    })
    data.lore_ability.forEach(item => {
        const lore = lores[item.loreId]
        add('Lore Abilities', item.name, item, {
            source: [lore?.name, factionName(lore?.factionId)].filter(Boolean).join(' · ')
        })
    })
    const tactics = keyBy(data.battle_tactic, 'id')
    const sections = keyBy(data.rule_section, 'id')
    const publications = keyBy(data.publication, 'id')
    const components = groupBy(data.rule_container_component, 'ruleContainerId')
    const textRules = new Map()
    data.rule_container.forEach(rule => {
        const section = sections[rule.ruleSectionId]
        if (rule.isHiddenFromSearch !== false || Constants.hideChaptersIds.includes(section?.publicationId)) return
        const source = uniq([publications[section?.publicationId]?.name, section?.name, rule.updateType].filter(Boolean)).join(' · ')
        const parts = orderBy(components[rule.id], 'displayOrder')
        const text = plain(parts.filter(part => part.contentType === 'text').map(part => part.textContent).join(' '))
        if (rule.ruleSectionId === Constants.tacticsCardPublicationId && rule.title?.startsWith('Battle Tactics Card')) {
            const card = rule.title.split(' - ').pop()
            add('Battle Tactics Cards', card, rule, {source, text})
            parts.forEach(part => {
                const tactic = tactics[part.battleTacticId]
                if (tactic) add('Battle Tactics', tactic.name, tactic, {source: card, card: rule})
            })
        } else if (rule.subtitle?.startsWith('Battleplan')) {
            add('Battleplans', rule.title, rule, {source, text})
        } else {
            // Only merge identical plain rules. Tables, images and linked abilities may differ.
            if (rule.title && parts.length === 1 && parts[0].contentType === 'text' && text) {
                const key = JSON.stringify([rule.title, rule.subtitle, rule.updateType, parts[0].textContent])
                const existing = textRules.get(key)
                if (existing) {
                    existing.source = uniq([existing.source, source].filter(Boolean)).join(' / ')
                    return
                }
                textRules.set(key, add('Rules', rule.title, rule, {source, text}))
            } else {
                add('Rules', rule.title, rule, {source, text})
            }
        }
    })
    cachedData = data.warscroll
    cachedIndex = entries
    return entries
}

function score(entry, query, joined, tokens) {
    if (entry.name === query || entry.joined === joined) return 0
    if (entry.name.startsWith(query) || entry.joined.startsWith(joined)) return 1
    if (tokens.every(token => entry.words.includes(token))) return 2
    if (entry.joined.includes(joined) || tokens.every(token => entry.words.some(word => word.startsWith(token)))) return 3
    if (entry.category === 'Battle Formation' && entry.secondary === query) return 0
    if (entry.category === 'Warscrolls' && tokens.every(token =>
        entry.words.some(word => word.startsWith(token)) || (' ' + entry.secondary).includes(' ' + token))) return 4
    if (entry.secondary && tokens.every(token => (' ' + entry.secondary).includes(' ' + token))) return 4
    if (entry.body && (' ' + entry.body).includes(' ' + query)) return 5
    if (joined.length >= 5 && (near(entry.joined, joined) ||
        tokens.every(token => entry.words.some(word => word === token || (token.length >= 5 && near(word, token)))))) return 6
    return Infinity
}

export function searchIndex(index, value, {hideLegends, hidePotential} = {}) {
    const input = normalize(value)
    const original = input.split(' ')
    const query = original.map(word => Object.hasOwn(aliases, word) ? aliases[word] : word).join(' ')
    const rawJoined = compact(input)
    if (!query) return {}
    const joined = compact(query)
    const tokens = query.split(' ')
    const matches = []
    index.forEach(entry => {
        if ((hideLegends && entry.legend) || (hidePotential && entry.potential)) return
        const rank = query === input ? score(entry, query, joined, tokens)
            : Math.min(score(entry, query, joined, tokens), score(entry, input, rawJoined, original))
        if (Number.isFinite(rank)) matches.push({...entry, rank})
    })
    const groups = groupBy(orderBy(matches, ['rank', 'status', 'name']), 'category')
    if (groups.Warscrolls) groups.Warscrolls = orderBy(groups.Warscrolls, ['status', 'rank', 'name'])
    return groups
}
