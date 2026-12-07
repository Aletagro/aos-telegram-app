import findIndex from 'lodash/findIndex'
import filter from 'lodash/filter'
import compact from 'lodash/compact'
import {main} from '../utilities/appState'
import {MOCK_USER_ID} from './mockData'
import {isOrganizer, STATUS} from './model'
import {rosterSettings} from './rosterPolicy'

export const participantName = player => player.userId === MOCK_USER_ID && main.user.firstname
    ? compact([main.user.firstname, main.user.lastname]).join(' ')
    : compact([player.name, player.surname]).join(' ')
export const canViewParticipants = tournament => isOrganizer(tournament, MOCK_USER_ID) || tournament.status === STATUS.FINISHED || tournament.isPlayersListShow !== false
export const entryStatus = (tournament, entry) => {
    if (entry.active === false) return 'Inactive'
    const active = filter(tournament.entries, item => item.active !== false)
    return findIndex(active, {id: entry.id}) >= Number(rosterSettings(tournament).entryLimit) ? 'Waiting list' : 'Main list'
}
