import map from 'lodash/map'
import filter from 'lodash/filter'
import find from 'lodash/find'
import some from 'lodash/some'
import flatMap from 'lodash/flatMap'
import forEach from 'lodash/forEach'
import shuffle from 'lodash/shuffle'
import uniq from 'lodash/uniq'
import range from 'lodash/range'
import {FORMAT} from './model'
import {entryStatus, participantName} from './participantUtils'
import {rosterSettings} from './rosterPolicy'
import {acceptedChallenges} from './challengeRules'
import {tournamentPreparation} from './preparation'
import {MISSIONS} from '../dashboard/missionData'

const database = require('../utilities/db')
export const firstRoundEntries = tournament => filter(tournament.entries, entry => entryStatus(tournament, entry) === 'Main list')
export const pairingName = (tournament, entryId) => {
    const entry = find(tournament.entries, {id: entryId})
    if (tournament.format !== FORMAT.SOLO) return entry.name
    const player = find(tournament.players, player => entry.playerIds.includes(player.id))
    return player ? participantName(player) : 'Unassigned player'
}
export const pairingCity = (tournament, entryId) => {
    const entry = find(tournament.entries, {id: entryId})
    return tournament.format === FORMAT.SOLO
        ? find(tournament.players, player => entry.playerIds.includes(player.id))?.city : entry.city
}
export const sameCity = (tournament, match) => {
    const cities = map(match.entryIds, id => (pairingCity(tournament, id) || '').trim().toLowerCase())
    return cities.length === 2 && Boolean(cities[0]) && cities[0] === cities[1]
}
export const matchChallenge = (tournament, match) => match.entryIds.length === 2 && find(acceptedChallenges(tournament), challenge =>
    match.entryIds.includes(challenge.fromEntryId) && match.entryIds.includes(challenge.toEntryId))
export const missedChallenges = (tournament, matches) => filter(acceptedChallenges(tournament), challenge =>
    !some(matches, match => match.entryIds.includes(challenge.fromEntryId) && match.entryIds.includes(challenge.toEntryId)))

export const firstRoundBasis = (tournament, report = tournamentPreparation(tournament)) => JSON.stringify({
    preparation: report.reviewKey, format: tournament.format, teamSize: tournament.teamSize,
    settings: rosterSettings(tournament),
    cities: map(firstRoundEntries(tournament), entry => [entry.id, pairingCity(tournament, entry.id)]),
    challenges: map(acceptedChallenges(tournament), challenge => [challenge.id, challenge.fromEntryId, challenge.toEntryId])
})

export const numberFirstRoundTables = (tournament, matches) => map([
    ...filter(matches, match => match.entryIds.length === 2), ...filter(matches, match => match.entryIds.length === 1)
], (match, index) => ({entryIds: match.entryIds, table: match.entryIds.length === 1 ? null : index + 1,
    ...(tournament.format === FORMAT.TEAM && match.entryIds.length === 2
        ? {tableStart: index * tournament.teamSize + 1, tableEnd: (index + 1) * tournament.teamSize} : {})}))

export const generateFirstRound = tournament => {
    const entries = firstRoundEntries(tournament)
    if (!entries.length) throw new Error('There are no entrants on the main list.')
    const claimed = new Set()
    const fixed = []
    // При конфликте сохраняем первый принятый челлендж. Пропущенные явно показываются перед публикацией.
    forEach(acceptedChallenges(tournament), challenge => {
        if (claimed.has(challenge.fromEntryId) || claimed.has(challenge.toEntryId)) return
        fixed.push({entryIds: [challenge.fromEntryId, challenge.toEntryId]})
        claimed.add(challenge.fromEntryId)
        claimed.add(challenge.toEntryId)
    })
    const remaining = filter(entries, entry => !claimed.has(entry.id))
    const settings = rosterSettings(tournament)
    const avoidCity = settings.avoidSameCity && Number(settings.avoidSameCityRounds) >= 1
    let best = []
    let bestScore = Infinity
    // Несколько случайных вариантов: город — предпочтение, которое не должно мешать создать пары.
    forEach(range(200), () => {
        if (bestScore === 0) return
        const ids = map(shuffle(remaining), 'id')
        const matches = map(range(Math.ceil(ids.length / 2)), index => ({entryIds: ids.slice(index * 2, index * 2 + 2)}))
        const score = avoidCity ? filter(matches, match => sameCity(tournament, match)).length : 0
        if (score < bestScore) {best = matches; bestScore = score}
    })
    return numberFirstRoundTables(tournament, [...fixed, ...best])
}

// Как в старом кабинете: выбранные участники играют друг с другом, оставшиеся образуют вторую пару.
export const pairSelectedEntries = (tournament, matches, selected) => {
    if (selected.length !== 2 || selected[0] === selected[1]) throw new Error('Select two entrants from different matches.')
    const first = find(matches, match => match.entryIds.includes(selected[0]))
    const second = find(matches, match => match.entryIds.includes(selected[1]))
    if (!first || !second || first === second) throw new Error('Select two entrants from different matches.')
    return numberFirstRoundTables(tournament, map(matches, match => match === first ? {entryIds: selected}
        : match === second ? {entryIds: filter([...first.entryIds, ...second.entryIds], id => !selected.includes(id))} : match))
}

export const validateFirstRoundMatches = (tournament, matches) => {
    const expected = map(firstRoundEntries(tournament), 'id')
    const actual = flatMap(matches, 'entryIds')
    if (!expected.length || actual.length !== expected.length || uniq(actual).length !== actual.length || some(actual, id => !expected.includes(id)) ||
        some(matches, match => ![1, 2].includes(match.entryIds.length)) || filter(matches, match => match.entryIds.length === 1).length !== expected.length % 2) {
        throw new Error('Every entrant on the main list must appear exactly once, with one bye only when needed.')
    }
}

export const roundMissionCount = tournament => tournament.format === FORMAT.TEAM ? tournament.teamSize / 2 : 1
export const firstRoundMissionOptions = tournament => {
    const settings = rosterSettings(tournament)
    return filter(map(MISSIONS, mission => find(database.data.rule_container, {id: mission.id})), mission => mission &&
        (settings.missionMode !== 'random-pool' || settings.missionPool.includes(mission.id)))
}
export const drawFirstRoundMissions = tournament => {
    const pool = shuffle(firstRoundMissionOptions(tournament))
    if (!pool.length) throw new Error('There are no missions available for the draw.')
    return map(range(roundMissionCount(tournament)), index => pool[index % pool.length].id)
}
export const initialFirstRoundMissions = tournament => {
    const settings = rosterSettings(tournament)
    return settings.missionMode === 'random-pool' ? drawFirstRoundMissions(tournament)
        : map(range(roundMissionCount(tournament)), index => settings.missions[`1:${index + 1}`] || '')
}
export const validateFirstRoundMissions = (tournament, missions, allowIncomplete = false) => {
    const allowed = map(firstRoundMissionOptions(tournament), 'id')
    if (missions.length !== roundMissionCount(tournament) || some(missions, id => !id ? !allowIncomplete : !allowed.includes(id))) throw new Error('Choose a mission for every game group before publishing.')
}

// Организатор выбирает только дату; время окончания — 23:59 в часовом поясе турнира.
export const onlineRoundEnd = (date, timeZone) => {
    const target = Date.parse(`${date}T23:59:00Z`)
    if (!Number.isFinite(target)) throw new Error('Choose the round end date.')
    let result = target
    forEach([0, 1], () => {
        const parts = new Intl.DateTimeFormat('en-GB', {timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'}).formatToParts(new Date(result))
        const get = type => Number(find(parts, {type}).value)
        result += target - Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'))
    })
    return result
}
