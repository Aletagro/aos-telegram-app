import find from 'lodash/find'
import filter from 'lodash/filter'
import some from 'lodash/some'
import {FORMAT, STATUS} from './model'
import {entryStatus, participantName} from './participantUtils'
import {myRegistration} from './registration'

export const challengesOpen = tournament => Boolean(tournament.settings?.challenges &&
    [STATUS.REGISTRATION, STATUS.RUNNING].includes(tournament.status) &&
    !Number(tournament.round) && tournament.isChallengesOpen !== false)

export const challengeEntries = tournament => filter(tournament.entries, entry =>
    entryStatus(tournament, entry) === 'Main list' &&
    some(tournament.players, player => entry.playerIds.includes(player.id) && player.active !== false))

// Челлендж принадлежит заявке: одному игроку, паре или команде.
export const validChallenges = tournament => {
    const eligible = challengeEntries(tournament)
    return filter(tournament.challenges, challenge =>
        some(eligible, {id: challenge.fromEntryId}) && some(eligible, {id: challenge.toEntryId}))
}

export const acceptedChallenges = tournament => filter(validChallenges(tournament), {status: 'accepted'})
export const involvesEntry = (challenge, entryId) => challenge.fromEntryId === entryId || challenge.toEntryId === entryId

export const challengeController = (tournament, userId) => {
    const {player, entry} = myRegistration(tournament, userId)
    if (!player || player.active === false || !some(challengeEntries(tournament), {id: entry?.id})) return null
    return tournament.format === FORMAT.SOLO || entry.captainId === player.id ? entry : null
}

export const challengeEntryName = (tournament, entry) => tournament.format === FORMAT.SOLO
    ? participantName(find(tournament.players, player => entry.playerIds.includes(player.id)))
    : entry.name

export const challengeEntryCity = (tournament, entry) => tournament.format === FORMAT.SOLO
    ? find(tournament.players, player => entry.playerIds.includes(player.id))?.city
    : entry.city

export const availableChallengeEntries = (tournament, ownEntry) => {
    if (!ownEntry) return []
    const challenges = validChallenges(tournament)
    return filter(challengeEntries(tournament), entry => entry.id !== ownEntry.id &&
        !some(challenges, challenge => challenge.status === 'accepted' && involvesEntry(challenge, entry.id)) &&
        !some(challenges, challenge => involvesEntry(challenge, ownEntry.id) && involvesEntry(challenge, entry.id)))
}

// Одно исходящее предложение; входящих до принятия может быть несколько.
export const changeChallenge = (tournament, userId, action, id) => {
    if (!challengesOpen(tournament)) throw new Error('First-round challenges are closed.')
    const own = challengeController(tournament, userId)
    if (!own) throw new Error('Only an active player or the captain of a registered team or pair can manage challenges.')
    const challenges = validChallenges(tournament)
    if (action === 'issue') {
        if (some(challenges, challenge => challenge.fromEntryId === own.id ||
            (challenge.status === 'accepted' && involvesEntry(challenge, own.id)))) {
            throw new Error('Cancel your existing challenge before sending another one.')
        }
        if (!some(availableChallengeEntries(tournament, own), {id})) throw new Error('This opponent is not available for a challenge.')
        return [...challenges, {id: crypto.randomUUID(), fromEntryId: own.id, toEntryId: id, status: 'pending', createdAt: new Date().toISOString()}]
    }
    const challenge = find(challenges, {id})
    if (!challenge || !involvesEntry(challenge, own.id)) throw new Error('This challenge is no longer available.')
    if (action === 'accept' || action === 'decline') {
        if (challenge.status !== 'pending' || challenge.toEntryId !== own.id) throw new Error('Only the challenged player or captain can respond.')
    } else if (action === 'cancel') {
        if (challenge.status === 'pending' && challenge.fromEntryId !== own.id) throw new Error('Only the sender can cancel this challenge.')
    } else throw new Error('Unknown challenge action.')
    if (action !== 'accept') return filter(challenges, item => item.id !== challenge.id)
    if (some(challenges, item => item.status === 'accepted' &&
        (involvesEntry(item, challenge.fromEntryId) || involvesEntry(item, challenge.toEntryId)))) {
        throw new Error('One of these opponents already has an accepted challenge.')
    }
    // Подтверждённая пара освобождает все остальные входящие и исходящие предложения обеих сторон.
    return [...filter(challenges, item => !involvesEntry(item, challenge.fromEntryId) && !involvesEntry(item, challenge.toEntryId)),
        {...challenge, status: 'accepted', acceptedAt: new Date().toISOString()}]
}
