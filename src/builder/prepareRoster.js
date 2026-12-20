import {filter, find, flatten, forEach, isEmpty, map, size} from 'lodash'
import {setRosterGrandAlliance, isScourgeOfGhyran} from '../utilities/utils'
import {artefactGroupForFaction} from '../utilities/artefacts'

const dataBase = require('../utilities/db')
const spellsIncludesTexts = ['Lore of', 'Spell Lore', 'Arcane', 'Of The Runes']
const spellsExcludedTexts = ['Lore of the Abyss', 'Lore of Virulence', 'Lore of the Spirit-Song', 'Lore of the Everwinter', "Brodd's Bellows", 'Ancestor God Recitations']
const preyersIncludesTexts = ['Prayer', 'Bless', 'Rites', 'Warbeats', 'Scriptures', 'Benedictions', 'Gifts', 'Lore of Virulence', 'Lore of the Spirit-Song', 'Proclamations', 'Lore of the Everwinter', "Brodd's Bellows", 'Ancestor God Recitations']

export function prepareRoster(roster, _alliganceId = roster.allegianceId) {
    const warscrollIds = dataBase.data.warscroll_faction_keyword.filter((item) => item.factionKeywordId === _alliganceId).map(item => item.warscrollId)
    const isLegendsArmy = dataBase.data.faction_keyword.find(faction => faction.id === _alliganceId)?.isLegends
    const factionTerrains = warscrollIds
        .map(id => dataBase.data.warscroll.find(scroll => scroll.id === id))
        .filter(unit => unit?.referenceKeywords?.includes('Terrain') && !unit.isSpearhead && (isLegendsArmy || !unit.isLegends))
    const lores = dataBase.data.lore.filter(lore => lore.factionId === _alliganceId && !isScourgeOfGhyran(lore.publicationId))
    const spellsLores = []
    const preyersLores = []
    const manifestationsLores = dataBase.data.lore.filter(lore => lore.factionId === null)
    const canCreateNewRegiment = size(roster.regiments) + (roster.regimentOfRenown ? 1 : 0) < 5
    lores.forEach(lore => {
        if (spellsIncludesTexts.find(text => lore.name.includes(text)) && isEmpty(filter(spellsExcludedTexts, text => lore.name.includes(text)))) {
            spellsLores.push(lore)
        } else if (preyersIncludesTexts.find(text => lore.name.includes(text))) {
            preyersLores.push(lore)
        } else {
            manifestationsLores.unshift(lore)
        }
    })
    const artefactsGroups = filter(dataBase.data.ability_group, group => artefactGroupForFaction(group, _alliganceId))
    const artefacts = flatten(map(artefactsGroups, artefactsGroup => dataBase.data.ability.filter(ability => ability.abilityGroupId === artefactsGroup?.id && !isScourgeOfGhyran(ability.abilityGroupId, false, true))))
    const heroicTraitsGroups = dataBase.data.ability_group.filter(group => group.factionId === _alliganceId && group.abilityGroupType === 'heroicTraits')
    const heroicTraits = flatten(map(heroicTraitsGroups, heroicTraitsGroup => dataBase.data.ability.filter(ability => ability.abilityGroupId === heroicTraitsGroup?.id && !isScourgeOfGhyran(ability.abilityGroupId, false, true))))
    const battleFormations = dataBase.data.battle_formation.filter(formation => formation.factionId === _alliganceId && !isScourgeOfGhyran(formation.publicationId))
    const otherEnhancementsGroups = filter(dataBase.data.ability_group, (item) =>
        item.factionId === _alliganceId &&
        item.abilityGroupType === 'otherEnhancements' &&
        !isScourgeOfGhyran(item.id, false, true)
    )
    let otherEnhancements = []
    if (size(otherEnhancementsGroups)) {
        roster.otherEnhancements = []
        forEach(otherEnhancementsGroups, otherEnhancementsGroup => {
            const abilities = filter(dataBase.data.ability, ['abilityGroupId', otherEnhancementsGroup.id])
            otherEnhancements.push({name: otherEnhancementsGroup?.name, id: otherEnhancementsGroup?.id, abilities})
            roster.otherEnhancements.push(otherEnhancementsGroup?.name)
        })
    }
    if (spellsLores.length === 1 && !roster.spellsLore) {
        roster.spellsLore = spellsLores[0].name
    }
    if (preyersLores.length === 1 && !roster.prayersLore) {
        roster.prayersLore = preyersLores[0].name
    }
    if (manifestationsLores.length === 1 && !roster.manifestationLore) {
        roster.manifestationLore = manifestationsLores[0].name
    }
    if (!roster.omitDefaultTerrain && factionTerrains.length === 1 && !roster.factionTerrain && !factionTerrains[0].points) {
        roster.factionTerrain = factionTerrains[0].name
        roster.points.terrain = factionTerrains[0].points
        roster.points.all += factionTerrains[0].points
    }
    if (!battleFormations.length) {
        roster.withoutBattleFormation = true
    }
    const requiredGeneralIds = filter(dataBase.data.roster_faction_keyword_required_general_warscroll, ['factionKeywordId', _alliganceId])
    if (size(requiredGeneralIds) === 1) {
        roster.requiredGeneral = find(dataBase.data.warscroll, ['id', requiredGeneralIds[0].warscrollId])
    }
    roster.requiredUnitsIds = map(filter(dataBase.data.roster_faction_keyword_required_warscroll, ['factionKeywordId', _alliganceId]), 'warscrollId')
    if (size(roster.requiredUnitsIds) > 1) {
        roster.requiredUnitsLimit = find(dataBase.data.faction_keyword_restriction_group, ['factionKeywordId', _alliganceId])?.limit
    }
    if (!roster.grandAlliance) {
        setRosterGrandAlliance(roster.allegiance, roster)
    }

    return {factionTerrains, spellsLores, preyersLores, manifestationsLores, canCreateNewRegiment,
        artefacts, heroicTraits, battleFormations, otherEnhancements}
}
