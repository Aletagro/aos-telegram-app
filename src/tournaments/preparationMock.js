import map from 'lodash/map'
import flatMap from 'lodash/flatMap'
import uniq from 'lodash/uniq'
import {FORMAT, STATUS} from './model'

const id = 'demo-team-preparation'
const photo = 'https://dhss9aar8ocw.cloudfront.net/0f10d6d2-de1f-4720-acad-8b0ef2973d5f'
const hero = {id: '2d4c8878-f9b3-4c6b-a1d8-363e30cfdd01', name: 'Saurus Scar-Veteran on Aggradon', points: 130, modelCount: 1}
const roster = changes => JSON.stringify({
    grandAlliance: 'Order', allegiance: 'Seraphon', allegianceId: '9d3ad1fa-ab9f-473f-9937-d262736613a4',
    battleFormation: 'Thunderquake Warhost', generalRegimentIndex: 0,
    points: {all: 130}, pointsLimit: 2000,
    regiments: [{heroId: hero.id, units: [hero], points: 130}], auxiliaryUnits: [], regimentsOfRenownUnits: [],
    manifestationsList: [], manifestationLore: 'Twilit Sorceries', otherEnhancements: [],
    tactics: ['Burning for Vengeance', 'Legend of the Parch'],
    greatPlanStages: ['destroy-the-malefactor', 'restore-the-astromatrix', 'awaken-the-ley-lines'],
    ...changes
})
const player = (team, number, name, surname, changes = {}) => {
    const army = 'roster' in changes ? changes.roster : roster()
    return {
        id: `${id}-${team}-${number}`, userId: `${id}-user-${team}-${number}`, tournamentId: id,
        teamId: `${id}-${team}`, name, surname, country: 'Russia', city: 'Екатеринбург',
        active: true, reserve: false, lineupSlot: number, games: {},
        roster: army,
        roster_stat: army ? JSON.stringify({allegiance: 'Seraphon', allegianceId: '9d3ad1fa-ab9f-473f-9937-d262736613a4', grandAlliance: 'Order', points: JSON.parse(army).points, wounds: 8, drops: 1}) : null,
        rosterUpdatedAt: army ? '2026-12-05T12:00:00.000Z' : null,
        validation_photo_path: [photo], paint_checked: true,
        ...changes
    }
}

// Неисправные игровые данные намеренные: этот турнир нужен для проверки экрана подготовки.
export const createPreparationMock = userId => {
    const shared = [
        player('shared', 1, 'Никита', 'Рукосуев', {userId, rosterUpdatedAt: '2026-11-20T12:00:00.000Z'}),
        player('shared', 2, 'Анна', 'Соколова', {paint_checked: false}),
        player('shared', 3, 'Михаил', 'Волков'),
        player('shared', 4, 'Ольга', 'Морозова', {roster: null, validation_photo_path: [], paint_checked: false}),
        // Запасной с несданным листом не должен создавать ошибок подготовки.
        player('shared', 5, 'Сергей', 'Запасной', {reserve: true, lineupSlot: null, roster: null, validation_photo_path: [], paint_checked: false})
    ]
    const incomplete = [
        // Один аккаунт намеренно записан в две команды.
        player('incomplete', 1, 'Анна', 'Соколова', {userId: shared[1].userId, roster: null, validation_photo_path: [], paint_checked: false}),
        player('incomplete', 2, 'Иван', 'Петров', {roster: null, validation_photo_path: [], paint_checked: false}),
        player('incomplete', 3, 'Дмитрий', 'Выбывший', {active: false})
    ]
    const invalid = [
        player('invalid', 1, 'Александр', 'Константинов', {roster: roster({points: {all: 2600}, battleFormation: '', generalRegimentIndex: null, tactics: ['Burning for Vengeance'], greatPlanStages: []})}),
        player('invalid', 2, 'Павел', 'Смирнов', {paint_checked: false}),
        player('invalid', 3, 'Елена', 'Орлова', {validation_photo_path: [], paint_checked: false}),
        player('invalid', 4, 'Андрей', 'Лебедев')
    ]
    const excluded = (team, names) => map(names, (name, index) => player(team, index + 1, name, 'Игрок', {
        roster: null, validation_photo_path: [], paint_checked: false
    }))
    const waiting = excluded('waiting', ['Борис', 'Виктор', 'Григорий', 'Денис'])
    const inactive = excluded('inactive', ['Олег', 'Роман', 'Фёдор', 'Юрий'])
    const entry = (key, name, members, changes = {}) => ({
        id: `${id}-${key}`, tournamentId: id, name, city: 'Екатеринбург',
        captainId: members[0].id, playerIds: map(members, 'id'), active: true, paid: false, games: {}, ...changes
    })
    const entries = [
        entry('shared', 'RRC · Shared roster restrictions', shared),
        entry('incomplete', 'Incomplete lineup', incomplete, {captainId: incomplete[2].id}),
        entry('invalid', 'Army lists and photos', invalid, {paid: true}),
        entry('waiting', 'Waiting team · excluded from checks', waiting),
        entry('inactive', 'Dropped team · excluded from checks', inactive, {active: false})
    ]
    const players = flatMap([shared, incomplete, invalid, waiting, inactive])
    const challenge = (number, from, to, status) => ({
        id: `${id}-challenge-${number}`, fromEntryId: entries[from].id, toEntryId: entries[to].id, status,
        createdAt: '2026-12-05T12:00:00.000Z', ...(status === 'accepted' ? {acceptedAt: '2026-12-05T12:05:00.000Z'} : {})
    })
    return {
        id, name: 'Team preparation · issues demo', format: FORMAT.TEAM, teamSize: 4,
        status: STATUS.REGISTRATION, creatorId: userId, organizerIds: [], participantUserIds: uniq(map(players, 'userId')),
        location: {country: 'Russia', city: 'Екатеринбург', address: ''}, startDate: '2027-01-16',
        isRegOpen: true, rostersBeingAccepted: true, isPlayersListShow: true, isRostersShow: false, isChallengesOpen: true,
        rulesDataVersion: 'demo-before-rules-update',
        settings: {entryLimit: 3, challenges: true, photoValidation: true, rulesFreezeDate: '2026-12-01',
            uniqueFactions: true, uniqueUnits: true, tacticLimit: 2, uniqueManifestationLores: true},
        players, entries,
        // Два принятых вызова у одной команды показывают проверку конфликтующих челленджей.
        challenges: [challenge(1, 0, 1, 'accepted'), challenge(2, 0, 2, 'accepted'), challenge(3, 1, 2, 'pending')]
    }
}
