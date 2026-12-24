import find from 'lodash/find'
import {FORMAT, STATUS, isOrganizer} from './model'
import {isWaiting} from './registration'
import {defaultSettings} from './settings'

export const rosterEntry = (tournament, player) => find(tournament.entries, entry => entry.playerIds.includes(player.id))
export const ownsRoster = (tournament, player, userId) => {
    const entry = rosterEntry(tournament, player)
    const captain = find(tournament.players, {id: entry?.captainId})
    return player.userId === userId || Boolean(captain && captain.userId === userId)
}
export const canViewRoster = (tournament, player, userId) => Boolean(player.roster) && (
    tournament.status === STATUS.FINISHED || isOrganizer(tournament, userId) || ownsRoster(tournament, player, userId) || Boolean(tournament.isRostersShow))
export const canSubmitRoster = (tournament, player, userId) => {
    if (tournament.format === FORMAT.TEAM && player.reserve) return false
    if (isOrganizer(tournament, userId)) return true
    const entry = rosterEntry(tournament, player)
    const ownerId = player.userId || find(tournament.players, {id: entry?.captainId})?.userId
    return [STATUS.REGISTRATION, STATUS.RUNNING].includes(tournament.status) && Boolean(tournament.rostersBeingAccepted) &&
        ownsRoster(tournament, player, userId) && !isWaiting(tournament, ownerId)
}
export const rosterSettings = tournament => ({...defaultSettings(tournament.format, tournament.teamSize || 4), ...tournament.settings})
const tournamentDate = (tournament, date = new Date()) => {
    if (typeof date === 'string' && date.length === 10) return date
    const instant = new Date(date)
    if (!Number.isFinite(instant.getTime())) return null
    const parts = new Intl.DateTimeFormat('en-GB', {timeZone: tournament.timeZone || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit'}).formatToParts(instant)
    const part = type => find(parts, {type}).value
    return `${part('year')}-${part('month')}-${part('day')}`
}
export const rosterDeadlinePassed = tournament => Boolean(tournament.settings?.rosterDeadline && tournamentDate(tournament) > tournament.settings.rosterDeadline)
export const needsRosterConfirmation = (tournament, player, currentVersion) => Boolean(player.roster && player.rosterUpdatedAt &&
    tournament.rulesDataVersion && String(tournament.rulesDataVersion) !== String(currentVersion) &&
    tournament.settings?.rulesFreezeDate && tournament.settings.rulesFreezeDate <= tournamentDate(tournament) &&
    tournamentDate(tournament, player.rosterUpdatedAt) < tournament.settings.rulesFreezeDate)
