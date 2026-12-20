import uniq from 'lodash/uniq'
// Загрузка списка с сервера в состояние билдера (общее для экрана «Мои списки» и вставки по коду).
// asCopy: список станет новым (без id), его можно будет сохранить как свой
import Constants from '../Constants'
import {roster} from './appState'
import {findTacticRules, checkForOnlyOneInRegiment, findEnhancementByName} from './utils'

import map from 'lodash/map'
import find from 'lodash/find'
import size from 'lodash/size'
import sumBy from 'lodash/sumBy'
import filter from 'lodash/filter'
import compact from 'lodash/compact'
import includes from 'lodash/includes'

const dataBase = require('./db')

export const getOtherEnhancementNames = factionId => {
    const groups = filter(dataBase.data.ability_group, {factionId, abilityGroupType: 'otherEnhancements'})
    return uniq(map(groups, 'name'))
}

// В старых списках цена могла уже включать улучшения. Восстанавливаем её по выбранным названиям.
export const recalculatePoints = list => {
    const {data} = dataBase
    list.otherEnhancements = getOtherEnhancementNames(list.allegianceId)
    const keys = ['artefact', 'heroicTrait', ...list.otherEnhancements]
    const priceUnit = unit => {
        const base = find(data.warscroll, ['id', unit.id])
        if (!base) return unit
        const priced = {...unit}
        const extras = sumBy(keys, key => {
            if (!unit[key]) return 0
            const ability = findEnhancementByName(unit[key], list.allegianceId)
            const cost = ability?.points || 0
            priced[key + '-points'] = cost
            return cost
        })
        priced.points = base.points * (unit.isReinforced ? 2 : 1) + extras
        return priced
    }
    list.regiments = map(list.regiments, regiment => {
        const units = map(regiment.units, priceUnit)
        return {...regiment, units, points: sumBy(units, 'points')}
    })
    list.auxiliaryUnits = map(list.auxiliaryUnits, priceUnit)
    list.regimentsOfRenownUnits = map(list.regimentsOfRenownUnits, priceUnit)
    const renownExtras = sumBy(list.regimentsOfRenownUnits, unit =>
        sumBy(keys, key => unit[key + '-points'] || 0))
    const points = {
        terrain: find(data.warscroll, ['name', list.factionTerrain])?.points || 0,
        battleFormation: find(data.battle_formation, {name: list.battleFormation, factionId: list.allegianceId})?.points || 0,
        spellsLore: find(data.lore, ['name', list.spellsLore])?.points || 0,
        prayersLore: find(data.lore, ['name', list.prayersLore])?.points || 0,
        manifestations: find(data.lore, ['name', list.manifestationLore])?.points || 0
    }
    points.all = sumBy(list.regiments, 'points') + sumBy(list.auxiliaryUnits, 'points')
        + (list.regimentOfRenown?.regimentOfRenownPointsCost || 0) + renownExtras + sumBy(Object.values(points))
    list.points = points
}

export const prepareListForBuilder = (list, asCopy = false) => {
    const result = {}
    const getUnits = units => map(units, unit => ({
        ...find(dataBase.data.warscroll, ['id', unit.id]),
        ...unit
    }))

    const getTactic = (tacticName) => {
        if (!includes(Constants.tacticsCards, tacticName)) {
            return null
        }
        const tacticCard = findTacticRules(tacticName)
        return tacticCard ? {...tacticCard, name: tacticName} : null
    }

    const regiments = map(JSON.parse(list.regiments), (regiment) => {
        const _regiment = JSON.parse(regiment)
        const units = getUnits(_regiment.units)
        return checkForOnlyOneInRegiment({..._regiment, units}, list.allegiance_id)
    })
    let tactics = JSON.parse(list.tactics)
    if (size(tactics) > 0) {
        tactics = compact(map(tactics, getTactic))
    }
    result.id = asCopy ? undefined : list.id
    result.allegiance = list.allegiance
    result.allegianceId = list.allegiance_id
    result.auxiliaryUnits = list.auxiliary_units ? getUnits(JSON.parse(list.auxiliary_units)) : []
    result.battleFormation = list.battle_formation
    result.factionTerrain = list.faction_terrain
    result.omitDefaultTerrain = JSON.parse(list.note || '{}').omitDefaultTerrain || false
    result.generalRegimentIndex = list.general_regiment_index
    result.grandAlliance = list.grand_alliance
    result.manifestationLore = list.manifestation_lore
    result.manifestationsList = list.manifestations_list ? getUnits(JSON.parse(list.manifestations_list)) : []
    result.pointsLimit = list.points_limit
    result.prayersLore = list.prayers_lore
    result.regimentOfRenown = list.regiment_of_renown ? find(dataBase.data.ability_group, ['id', JSON.parse(list.regiment_of_renown)?.id]) : null
    result.regiments = regiments
    result.regimentsOfRenownUnits = list.regiments_of_renown_units ? getUnits(JSON.parse(list.regiments_of_renown_units)) : []
    result.tactics = tactics
    result.greatPlanStages = JSON.parse(list.note || '{}').greatPlanStages || []
    result.spellsLore = list.spells_lore
    result.isPublic = list.is_public
    result.note = list.note
    result.noteText = JSON.parse(list.note || '{}').noteText || ''
    result.name = list.name
    result.withoutBattleFormation = list.withoutBattleFormation || false
    result.requiredGeneral = list.requiredGeneral || null
    result.requiredUnitsIds = list.requiredUnitsIds || []
    result.requiredUnitsLimit = list.requiredUnitsLimit
    recalculatePoints(result)
    return result
}

export const loadListToRoster = (list, asCopy = false) => Object.assign(roster, prepareListForBuilder(list, asCopy))
