import {FORMAT, STATUS} from './model'

export const MOCK_USER_ID = 'demo-user'
const tournament = (id, name, format, status, overrides = {}) => ({
    id, name, format, status, teamSize: format === FORMAT.TEAM ? 4 : null,
    creatorId: MOCK_USER_ID, organizerIds: [], participantUserIds: [],
    location: {country: 'Russia', city: 'Yekaterinburg', address: ''},
    startDate: '2027-01-16', logoUrl: null, settings: {}, ...overrides,
})

// Только демонстрационные данные: не отправляем их на сервер и не смешиваем с реальными турнирами.
export const mockTournaments = [
    tournament('demo-solo', 'Club tournament', FORMAT.SOLO, STATUS.REGISTRATION, {participantUserIds: [MOCK_USER_ID]}),
    tournament('demo-team', 'Team tournament', FORMAT.TEAM, STATUS.DRAFT),
    tournament('demo-doubles', 'Doubles tournament', FORMAT.DOUBLES, STATUS.RUNNING, {creatorId: 'demo-organizer', participantUserIds: [MOCK_USER_ID]}),
    tournament('demo-finished', 'Winter tournament', FORMAT.SOLO, STATUS.FINISHED, {startDate: '2026-11-14'}),
    tournament('demo-public', 'Grand Tournament', FORMAT.SOLO, STATUS.REGISTRATION, {creatorId: 'demo-organizer'}),
]
