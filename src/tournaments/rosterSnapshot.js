import {rosterNote} from '../utilities/generatedRoster'
import map from 'lodash/map'
import pick from 'lodash/pick'
import mapKeys from 'lodash/mapKeys'
import snakeCase from 'lodash/snakeCase'

const unitFields = ['id', 'name', 'points', 'modelCount', 'isReinforced', 'heroicTrait', 'artefact', 'otherWarscrollOption', 'marksOfChaos', 'weaponOptions', 'onlyOne']
const fields = ['grandAlliance', 'allegiance', 'allegianceId', 'battleFormation', 'withoutBattleFormation', 'factionTerrain', 'generalRegimentIndex',
    'manifestationLore', 'spellsLore', 'prayersLore', 'points', 'pointsLimit', 'noteText', 'greatPlanStages', 'otherEnhancements', 'requiredUnitsIds', 'requiredUnitsLimit']

// Только данные списка: личный ID сохранённого ростера и тяжёлые тексты правил сюда не попадают.
export const rosterSnapshot = roster => {
    const keys = [...unitFields, ...(roster.otherEnhancements || [])]
    const units = list => map(list, unit => pick(unit, keys))
    return JSON.parse(JSON.stringify({
        ...pick(roster, fields),
        generated: rosterNote(roster).generated,
        requiredGeneral: roster.requiredGeneral ? pick(roster.requiredGeneral, ['id', 'name']) : null,
        regiments: map(roster.regiments, regiment => ({...pick(regiment, ['heroId', 'points']), units: units(regiment.units)})),
        auxiliaryUnits: units(roster.auxiliaryUnits),
        regimentsOfRenownUnits: units(roster.regimentsOfRenownUnits),
        regimentOfRenown: roster.regimentOfRenown ? pick(roster.regimentOfRenown, ['id', 'name', 'regimentOfRenownPointsCost']) : null,
        manifestationsList: map(roster.manifestationsList, unit => pick(unit, ['id', 'name'])),
        tactics: map(roster.tactics, card => typeof card === 'string' ? card : card.name)
    }))
}

// Формат существующего загрузчика билдера и компактного представления.
export const snapshotAsList = (snapshot, stat = {}) => ({
    ...mapKeys(snapshot, (_, key) => snakeCase(key)),
    otherEnhancements: snapshot.otherEnhancements || [],
    withoutBattleFormation: snapshot.withoutBattleFormation || false,
    requiredGeneral: snapshot.requiredGeneral,
    requiredUnitsIds: snapshot.requiredUnitsIds || [],
    requiredUnitsLimit: snapshot.requiredUnitsLimit,
    allegianceId: snapshot.allegianceId,
    points: JSON.stringify(snapshot.points),
    regiments: JSON.stringify(map(snapshot.regiments, regiment => JSON.stringify(regiment))),
    auxiliary_units: JSON.stringify(snapshot.auxiliaryUnits || []),
    regiments_of_renown_units: JSON.stringify(snapshot.regimentsOfRenownUnits || []),
    regiment_of_renown: snapshot.regimentOfRenown ? JSON.stringify(snapshot.regimentOfRenown) : '',
    manifestations_list: JSON.stringify(snapshot.manifestationsList || []),
    tactics: JSON.stringify(map(snapshot.tactics, card => typeof card === 'string' ? card : card.name)),
    note: JSON.stringify({...stat, generated: rosterNote(snapshot).generated, noteText: snapshot.noteText || '', greatPlanStages: snapshot.greatPlanStages || []})
})
