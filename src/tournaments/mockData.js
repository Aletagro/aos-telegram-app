import map from 'lodash/map'
import {FORMAT, STATUS} from './model'

export const MOCK_USER_ID = 'demo-user'
const tournament = (id, name, format, status, overrides = {}) => {
    const item = {
    id, name, format, status, teamSize: format === FORMAT.TEAM ? 4 : null,
    creatorId: MOCK_USER_ID, organizerIds: [], participantUserIds: [],
    location: {country: 'Russia', city: 'Yekaterinburg', address: ''},
    startDate: '2027-01-16', logoUrl: null, settings: {}, ...overrides,
    }
    const players = map(item.participantUserIds, userId => ({
        id: `${id}-${userId}`, userId, tournamentId: id, name: 'Player', surname: '',
        country: item.location.country, city: item.location.city,
        teamId: format === FORMAT.SOLO ? null : `${id}-${userId}-entry`,
        active: true, reserve: false, roster: null, games: {}
    }))
    const entries = map(players, player => ({
        id: `${player.id}-entry`, tournamentId: id, playerIds: [player.id], active: true, games: {},
        ...(format === FORMAT.SOLO ? {} : {name: 'Club pair', city: item.location.city, captainId: player.id})
    }))
    return {...item, players, entries}
}

// Только демонстрационные данные: не отправляем их на сервер и не смешиваем с реальными турнирами.
export const mockTournaments = [
    tournament('demo-solo', 'Club tournament', FORMAT.SOLO, STATUS.REGISTRATION, {participantUserIds: [MOCK_USER_ID], rostersBeingAccepted: true, settings: {challenges: true, photoValidation: true, painting: true}}),
    tournament('demo-team', 'Team tournament', FORMAT.TEAM, STATUS.DRAFT),
    tournament('demo-doubles', 'Doubles tournament', FORMAT.DOUBLES, STATUS.RUNNING, {creatorId: 'demo-organizer', participantUserIds: [MOCK_USER_ID], round: 2, isRoundActive: true, roundEndsAt: Date.now() + 180 * 60 * 1000, isRostersShow: true}),
    tournament('demo-finished', 'Winter tournament', FORMAT.SOLO, STATUS.FINISHED, {startDate: '2026-11-14'}),
    tournament('demo-public', 'Grand Tournament', FORMAT.SOLO, STATUS.REGISTRATION, {creatorId: 'demo-organizer'}),
]
