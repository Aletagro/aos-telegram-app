import map from 'lodash/map'
import filter from 'lodash/filter'
import flatMap from 'lodash/flatMap'
import forEach from 'lodash/forEach'
import groupBy from 'lodash/groupBy'
import uniq from 'lodash/uniq'
import {FORMAT, STATUS} from './model'
import {entryStatus, participantName} from './participantUtils'
import {rosterSettings, needsRosterConfirmation} from './rosterPolicy'
import {teamRosterValidation} from './teamRosterValidation'
import {photoValidationStatus} from './photoValidation'
import {validChallenges, acceptedChallenges} from './challengeRules'
import {prepareListForBuilder} from '../utilities/loadList'
import {snapshotAsList} from './rosterSnapshot'
import {getErrors, getWarnings} from '../utilities/utils'

const database = require('../utilities/db')

export const canPrepareTournament = tournament =>
    [STATUS.REGISTRATION, STATUS.RUNNING].includes(tournament.status) && !Number(tournament.round)

// Проверяем только основной список. Ожидающие, выбывшие и запасные не должны мешать старту.
// Проверка не загружает ростеры в глобальное состояние билдера и не исправляет их автоматически.
export const tournamentPreparation = tournament => {
    const settings = rosterSettings(tournament)
    const entries = filter(tournament.entries, entry => entryStatus(tournament, entry) === 'Main list')
    const playersOf = entry => filter(tournament.players, player => entry.playerIds.includes(player.id) &&
        player.active !== false && !player.reserve)
    const issues = []
    const add = (severity, code, message, entryId, playerId, screen = 'participants') => issues.push({
        severity, code, message, entryId, playerId, screen
    })
    if (entries.length < 2) add('error', 'entry-count', 'At least two players, pairs or teams are needed for a normal first round.')
    if (entries.length % 2) add('warning', 'odd-count', 'There is an odd number of entrants. One entrant will need a bye.')
    if (tournament.isRegOpen !== false) add('warning', 'registration-open', 'Registration is still open.', null, null, 'organizer')
    if (tournament.rostersBeingAccepted) add('warning', 'rosters-open', 'Army lists are still being accepted.', null, null, 'organizer')
    if (settings.challenges && tournament.isChallengesOpen !== false) add('warning', 'challenges-open', 'First-round challenges are still open.', null, null, 'challenges')
    const pending = filter(validChallenges(tournament), {status: 'pending'})
    if (pending.length) add('warning', 'pending-challenges', `${pending.length} unanswered challenges will not set round 1 opponents.`, null, null, 'challenges')
    const accepted = acceptedChallenges(tournament)
    forEach(groupBy(flatMap(accepted, challenge => [challenge.fromEntryId, challenge.toEntryId])), matches => {
        if (matches.length > 1) add('error', 'challenge-conflict', 'An entrant has more than one accepted challenge.', matches[0], null, 'challenges')
    })
    forEach(entries, entry => {
        const primary = playersOf(entry)
        const expected = tournament.format === FORMAT.SOLO ? 1 : tournament.format === FORMAT.DOUBLES ? 2 : tournament.teamSize
        if (primary.length !== expected) add('error', 'lineup', `Active main lineup: ${primary.length} / ${expected} players.`, entry.id, null, 'participant')
        if (tournament.format !== FORMAT.SOLO && !tournament.players.some(player =>
            entry.playerIds.includes(player.id) && player.id === entry.captainId && player.active !== false)) {
            add('error', 'captain', 'Assign an active captain.', entry.id, null, 'participant')
        }
        if (!entry.paid) add('warning', 'unpaid', 'Entry fee is not marked as paid.', entry.id, null, 'participant')
        forEach(primary, player => {
            if (!player.roster) add('error', 'missing-roster', 'Army list not submitted.', entry.id, player.id, 'roster')
            else {
                try {
                    const roster = {...prepareListForBuilder(snapshotAsList(JSON.parse(player.roster)), true), pointsLimit: Number(settings.playerPoints)}
                    forEach(getErrors(roster), message => add('error', 'roster-error', message, entry.id, player.id, 'roster'))
                    forEach(getWarnings(roster), message => add('warning', 'roster-warning', message, entry.id, player.id, 'roster'))
                } catch {
                    add('error', 'unreadable-roster', 'This army list could not be validated. Open it to review or replace it.', entry.id, player.id, 'roster')
                }
                if (needsRosterConfirmation(tournament, player, database.metadata.data_version)) {
                    add('error', 'confirmation', 'Confirm the army list after the rules update.', entry.id, player.id, 'roster')
                }
            }
            if (settings.photoValidation && !player.paint_checked) add('error', 'photos', `Army photo validation: ${photoValidationStatus(player)}.`, entry.id, player.id, 'army-photos')
        })
        if (tournament.format !== FORMAT.SOLO) {
            try {
                forEach(teamRosterValidation(tournament, entry, database.data).issues, issue => add('error', 'team-rosters', issue.message, entry.id, null, 'participant'))
            } catch {
                add('error', 'team-rosters', 'Shared army list restrictions could not be checked until the submitted lists are corrected.', entry.id, null, 'participant')
            }
        }
    })
    const players = flatMap(entries, playersOf)
    forEach(groupBy(filter(players, 'userId'), 'userId'), shared => {
        if (shared.length > 1) add('error', 'duplicate-player', `${participantName(shared[0])} appears more than once in the main list.`)
    })
    const errors = filter(issues, {severity: 'error'})
    const warnings = filter(issues, {severity: 'warning'})
    // Одобрение относится к текущему составу и списку проблем, а не навсегда к турниру.
    const reviewKey = JSON.stringify({
        entries: map(entries, 'id'),
        players: map(players, player => [player.id, player.rosterUpdatedAt || null]),
        issues,
        rulesVersion: database.metadata.data_version
    })
    return {
        entries, players, issues, errors, warnings, reviewKey,
        ready: !errors.length,
        approved: tournament.startApproval?.reviewKey === reviewKey,
        affectedEntries: uniq(map(filter(issues, 'entryId'), 'entryId')).length
    }
}
