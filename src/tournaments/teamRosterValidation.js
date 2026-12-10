import map from 'lodash/map'
import filter from 'lodash/filter'
import flatMap from 'lodash/flatMap'
import groupBy from 'lodash/groupBy'
import uniq from 'lodash/uniq'
import find from 'lodash/find'
import forEach from 'lodash/forEach'
import sumBy from 'lodash/sumBy'
import {FORMAT} from './model'
import {rosterSettings} from './rosterPolicy'

export const teamRosterValidation = (tournament, entry, rules) => {
    const settings = rosterSettings(tournament)
    const primary = filter(tournament.players, player => entry.playerIds.includes(player.id) && player.active !== false && !player.reserve)
    const submitted = map(filter(primary, 'roster'), player => ({player, roster: JSON.parse(player.roster)}))
    const expected = tournament.format === FORMAT.TEAM ? tournament.teamSize : 2
    const issues = []
    const add = (message, owners) => issues.push({message, playerIds: uniq(map(owners, 'player.id'))})
    if (tournament.format === FORMAT.DOUBLES) {
        const points = sumBy(submitted, item => Number(item.roster.points?.all) || 0)
        if (points > Number(settings.pairPoints)) add(`Pair total: ${points} / ${settings.pairPoints} points.`, submitted)
    } else {
        const duplicates = (records, label, max = 1) => forEach(groupBy(records, 'key'), owners => {
            if (owners.length > max) add(`${label}: ${owners[0].name}.`, owners)
        })
        if (settings.uniqueFactions) duplicates(map(submitted, item => {
            const faction = find(rules.faction_keyword, {id: item.roster.allegianceId})
            const key = !settings.armiesOfRenownSeparate && faction?.armyOfRenown ? faction.parentFactionKeywordId : item.roster.allegianceId
            return {...item, key, name: item.roster.allegiance}
        }), 'Repeated faction')
        if (settings.uniqueUnits) duplicates(flatMap(submitted, item => {
            const units = [...flatMap(item.roster.regiments, 'units'), ...(item.roster.auxiliaryUnits || []), ...(item.roster.regimentsOfRenownUnits || [])]
            return map(uniq(map(units, 'id')), id => ({...item, key: id, name: find(units, {id})?.name || id}))
        }), 'Unit used by multiple players')
        if (settings.tacticLimit) duplicates(flatMap(submitted, item => map(item.roster.tactics, card => {
            const name = typeof card === 'string' ? card : card.name
            return {...item, key: name, name}
        })), `Tactic exceeds the team limit of ${settings.tacticLimit}`, Number(settings.tacticLimit))
        if (settings.uniqueManifestationLores) duplicates(map(filter(submitted, item => item.roster.manifestationLore), item => ({
            ...item, key: item.roster.manifestationLore, name: item.roster.manifestationLore
        })), 'Repeated manifestation lore')
    }
    return {issues, submitted: submitted.length, expected, complete: submitted.length === expected}
}
