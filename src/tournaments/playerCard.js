import map from 'lodash/map'
import filter from 'lodash/filter'
import find from 'lodash/find'
import forEach from 'lodash/forEach'
import {buildTournamentContext, calcPlayerCard} from './playerCalc'
import {canViewRoster, rosterSettings} from './rosterPolicy'
import {canViewParticipants, participantName, entryStatus} from './participantUtils'
import {FORMAT, STATUS, isOrganizer} from './model'
import {MOCK_USER_ID} from './mockData'

// Адаптер для перенесённых расчётов. games хранится объектом по номерам туров;
// старые плоские поля существуют только внутри расчёта и не отправляются в API.
export const buildPlayerCard = (tournament, playerId) => {
    const rounds = Number(rosterSettings(tournament).rounds)
    const entries = tournament.entries || []
    const data = map(tournament.players, player => {
        const entry = find(entries, item => item.playerIds.includes(player.id))
        const visible = canViewRoster(tournament, player, MOCK_USER_ID)
        const own = {...player, name: participantName(player), surname: '',
            roster: visible ? player.roster : null, roster_stat: visible ? player.roster_stat : null}
        const pair = tournament.format === FORMAT.DOUBLES
        if (pair && entry) {
            own.tp_sum = entry.tp_sum
            own.opp_p = entry.opp_p
        }
        const games = pair ? entry?.games : player.games
        forEach(games, (game, round) => {
            let opponentId = game.opponentId
            if (pair) {
                const opponent = find(entries, {id: opponentId})
                opponentId = opponent?.playerIds[entry.playerIds.indexOf(player.id)]
            }
            own[`game_${round}_opp`] = opponentId
            own[`game_${round}_tp`] = game.tp
            own[`game_${round}_vp`] = game.vp
            own[`game_${round}_table`] = game.table
        })
        return own
    })
    const standingsVisible = canViewParticipants(tournament)
    const started = Boolean(tournament.round || tournament.status === STATUS.FINISHED)
    const mainEntries = filter(entries, entry => entryStatus(tournament, entry) === 'Main list')
    const standing = started && standingsVisible ? filter(data, player => !player.reserve && player.active !== false &&
        mainEntries.some(entry => entry.playerIds.includes(player.id))) : []
    const context = buildTournamentContext(data, standing, rounds, tournament.status === STATUS.FINISHED)
    if (tournament.format === FORMAT.DOUBLES) {
        context.total = mainEntries.length
        context.places = new Map()
        if (started && standingsVisible) forEach(mainEntries, (entry, index) => forEach(entry.playerIds, id => context.places.set(String(id), index + 1)))
    }
    const settings = rosterSettings(tournament)
    if (!settings.painting) context.nominations.paint = null
    if (!settings.sportsmanship) context.nominations.sport = null
    if (!settings.hardestPath) context.nominations.hardestPath = null
    const card = calcPlayerCard(context, playerId, rounds)
    if (!card) return null
    const entry = find(entries, item => item.playerIds.includes(playerId))
    const badgesVisible = standingsVisible && (Boolean(tournament.isRostersShow) || tournament.status === STATUS.FINISHED || isOrganizer(tournament, MOCK_USER_ID))
    return {...card, teamName: tournament.format !== FORMAT.SOLO ? entry?.name : '', standingsVisible, badgesVisible,
        resultLabel: tournament.format === FORMAT.DOUBLES ? 'Pair result' : tournament.format === FORMAT.TEAM ? 'Individual result' : 'Tournament place',
        badges: badgesVisible ? card.badges : {earned: [], locked: [], total: 0}}

}
