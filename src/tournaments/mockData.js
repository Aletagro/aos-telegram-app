import map from 'lodash/map'
import {FORMAT, STATUS} from './model'
import {createPreparationMock} from './preparationMock'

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

// Отдельный турнир, чтобы сохранённые локальные изменения Club tournament не скрывали примеры.
const challengeProfiles = [
    {userId: MOCK_USER_ID, name: 'Никита', surname: 'Рукосуев', city: 'Екатеринбург'},
    {userId: 'demo-alex', name: 'Александр', surname: 'Константинов', city: 'Тюмень'},
    {userId: 'demo-anna', name: 'Анна', surname: 'Соколова', city: 'Челябинск'},
    {userId: 'demo-ivan', name: 'Иван', surname: 'Петров', city: 'Пермь'},
    {userId: 'demo-mikhail', name: 'Михаил', surname: 'Волков', city: 'Екатеринбург'},
    {userId: 'demo-dmitry', name: 'Дмитрий', surname: 'Смирнов', city: 'Казань'},
    {userId: 'demo-olga', name: 'Ольга', surname: 'Морозова', city: 'Тюмень'},
    {userId: 'demo-sergey', name: 'Сергей', surname: 'Орлов', city: 'Пермь'}
]
const challengesDemo = tournament('demo-challenges', 'First-round challenges demo', FORMAT.SOLO, STATUS.REGISTRATION, {
    participantUserIds: map(challengeProfiles, 'userId'), settings: {challenges: true}
})
challengesDemo.players = map(challengesDemo.players, (player, index) => ({...player, ...challengeProfiles[index]}))
challengesDemo.challenges = map([[0, 1], [2, 3], [4, 5]], ([from, to], index) => ({
    id: `demo-challenge-${index + 1}`,
    fromEntryId: challengesDemo.entries[from].id,
    toEntryId: challengesDemo.entries[to].id,
    status: 'accepted',
    createdAt: '2026-12-10T15:00:00.000Z',
    acceptedAt: '2026-12-10T15:05:00.000Z'
}))

// Только демонстрационные данные: не отправляем их на сервер и не смешиваем с реальными турнирами.
export const mockTournaments = [
    createPreparationMock(MOCK_USER_ID),
    challengesDemo,
    tournament('demo-solo', 'Club tournament', FORMAT.SOLO, STATUS.REGISTRATION, {participantUserIds: [MOCK_USER_ID], rostersBeingAccepted: true, settings: {challenges: true, photoValidation: true, painting: true}}),
    tournament('demo-team', 'Team tournament', FORMAT.TEAM, STATUS.DRAFT),
    tournament('demo-doubles', 'Doubles tournament', FORMAT.DOUBLES, STATUS.RUNNING, {creatorId: 'demo-organizer', participantUserIds: [MOCK_USER_ID], round: 2, isRoundActive: true, roundEndsAt: Date.now() + 180 * 60 * 1000, isRostersShow: true}),
    tournament('demo-finished', 'Winter tournament', FORMAT.SOLO, STATUS.FINISHED, {startDate: '2026-11-14'}),
    tournament('demo-public', 'Grand Tournament', FORMAT.SOLO, STATUS.REGISTRATION, {creatorId: 'demo-organizer'}),
]
