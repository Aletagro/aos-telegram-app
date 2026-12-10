// Модели фронтенда для прототипа. Контракты API согласуем отдельно после проверки сценариев.
export const FORMAT = {SOLO: 'solo', DOUBLES: 'doubles', TEAM: 'team'}
export const STATUS = {DRAFT: 'draft', REGISTRATION: 'registration', RUNNING: 'running', FINISHED: 'finished', CANCELLED: 'cancelled'}
export const TEAM_SIZES = [4, 6, 8]

export const canViewReglament = (tournament, userId) => tournament.status === STATUS.FINISHED ||
    tournament.isTournamentRulesShow !== false || isOrganizer(tournament, userId)

export const isActiveTournament = tournament => ![STATUS.FINISHED, STATUS.CANCELLED].includes(tournament.status)
export const isOrganizer = (tournament, userId) => tournament.creatorId === userId || tournament.organizerIds.includes(userId)
export const isMyTournament = (tournament, userId) => isOrganizer(tournament, userId) || tournament.participantUserIds.includes(userId)

/**
 * @typedef {Object} Tournament
 * @property {string} id
 * @property {string} name
 * @property {'solo'|'doubles'|'team'} format
 * @property {4|6|8|null} teamSize
 * @property {string} status
 * @property {string} creatorId
 * @property {string[]} organizerIds
 * @property {string[]} participantUserIds
 * @property {{country: string, city: string, address: string}} location
 * @property {string|null} startDate
 * @property {Object} settings
 */

/**
 * Единица зачёта: игрок, пара или команда. У каждой собственный id.
 * @typedef {Object} Entry
 * @property {string} id
 * @property {string} tournamentId
 * @property {string} captainId ID участника-капитана для команды или пары.
 * @property {Object.<number, Object>} vacantSlots Ростеры временно свободных мест команды в локальном прототипе.
 * @property {string[]} playerIds
 * @property {Object.<string, Object>} games Ключи — номера туров.
 */

/**
 * Участник турнира: userId отсутствует у добавленного вручную игрока.
 * @typedef {Object} Player
 * @property {string} id
 * @property {string|null} userId
 * @property {string|null} teamId
 * @property {boolean} active
 * @property {number|null} lineupSlot Основное игровое место команды.
 * @property {boolean} reserve
 * @property {string|null} roster Сохранённая копия турнирного ростера.
 * @property {Object.<string, Object>} games
 */

/**
 * Челлендж первого тура между заявками (игроками, парами или командами).
 * @typedef {Object} Challenge
 * @property {string} id
 * @property {string} fromEntryId
 * @property {string} toEntryId
 * @property {'pending'|'accepted'} status
 * @property {string} createdAt
 * @property {string} [acceptedAt]
 */
