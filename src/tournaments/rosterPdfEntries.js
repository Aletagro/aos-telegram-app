import map from 'lodash/map'
import filter from 'lodash/filter'
import flatMap from 'lodash/flatMap'
import take from 'lodash/take'
import {FORMAT} from './model'
import {canViewRoster, rosterSettings} from './rosterPolicy'
import {MOCK_USER_ID} from './mockData'
import {main} from '../utilities/appState'

// Основной состав в порядке заявок API; ростеры остаются в том виде, в котором их подали.
export const rosterPdfEntries = (tournament, userId = MOCK_USER_ID) => {
    const entries = take(filter(tournament.entries, entry => entry.active !== false), Number(rosterSettings(tournament).entryLimit))
    return flatMap(entries, entry => map(filter(tournament.players, player => entry.playerIds.includes(player.id) &&
        player.active !== false && !player.reserve && canViewRoster(tournament, player, userId)), player => ({
        id: player.id,
        name: player.userId === MOCK_USER_ID && main.user.firstname ? main.user.firstname : player.name,
        surname: player.userId === MOCK_USER_ID && main.user.firstname ? main.user.lastname || '' : player.surname,
        city: player.city,
        teamName: tournament.format === FORMAT.SOLO ? '' : entry.name,
        roster: JSON.parse(player.roster),
        info: JSON.parse(player.roster_stat || '{}')
    })))
}
