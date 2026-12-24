import filter from 'lodash/filter'
import find from 'lodash/find'
import findIndex from 'lodash/findIndex'
import some from 'lodash/some'
import {FORMAT, STATUS, isOrganizer} from './model'
import {defaultSettings} from './settings'

export const registrationIsOpen = tournament =>
    [STATUS.REGISTRATION, STATUS.RUNNING].includes(tournament.status) && !tournament.round && tournament.isRegOpen !== false
export const canAddEntry = tournament => [STATUS.REGISTRATION, STATUS.RUNNING].includes(tournament.status)
export const canDrop = tournament =>
    [STATUS.REGISTRATION, STATUS.RUNNING].includes(tournament.status) && !tournament.round

export const myRegistration = (tournament, userId) => {
    const player = find(tournament.players, {userId})
    const entry = player && find(tournament.entries, item => item.playerIds.includes(player.id))
    return {player, entry}
}

// Ожидание вычисляем из порядка заявок, не записываем отдельным статусом.
export const isWaiting = (tournament, userId) => {
    const {player} = myRegistration(tournament, userId)
    if (!player) return false
    const entries = filter(tournament.entries, entry => entry.active !== false)
    const index = findIndex(entries, entry => entry.playerIds.includes(player.id))
    const limit = tournament.settings?.entryLimit || defaultSettings(tournament.format).entryLimit
    return index >= Number(limit)
}

export const hasRegistration = (tournament, userId) =>
    tournament.participantUserIds.includes(userId) || some(tournament.players, {userId})
export const entryLabel = tournament => tournament.format === FORMAT.TEAM ? 'team' : 'pair'

export const canManageEntry = (tournament, entry, userId) => {
    const {player} = myRegistration(tournament, userId)
    return Boolean(entry && (entry.captainId === player?.id || isOrganizer(tournament, userId)))
}

export const playerAdditionError = (tournament, entry) => {
    if (![STATUS.REGISTRATION, STATUS.RUNNING].includes(tournament.status)) return 'Players cannot be added to this tournament.'
    if (tournament.format === FORMAT.DOUBLES) {
        if (tournament.round && !entry.latePair) return 'The pair’s lineup is fixed after the first round starts.'
        if (entry.playerIds.length >= 2) return 'The pair already has two players.'
    }
    return ''
}
