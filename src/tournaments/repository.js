import {clearProgress} from './draftProgress'
import {firstRoundBasis, generateFirstRound, pairSelectedEntries, validateFirstRoundMatches, initialFirstRoundMissions, validateFirstRoundMissions, numberFirstRoundTables, onlineRoundEnd, missedChallenges} from './firstRound'
import {canPrepareTournament, tournamentPreparation} from './preparation'
import {organizerControls, announcementRecipients} from './organizerSettings'
import forEach from 'lodash/forEach'
import {changeChallenge, validChallenges} from './challengeRules'
import {PHOTO_LIMIT, canUploadValidationPhotos, canReviewValidationPhotos} from './photoValidation'
import pick from 'lodash/pick'
import {canSubmitRoster, ownsRoster, rosterSettings} from './rosterPolicy'
import omit from 'lodash/omit'
import {teamLineup, assignLineupSlots, rosterData, emptyRoster, vacateLineupPlace} from './lineup'
import find from 'lodash/find'
import map from 'lodash/map'
import filter from 'lodash/filter'
import some from 'lodash/some'
import {registrationIsOpen, hasRegistration, myRegistration, canAddEntry, canDrop, canManageEntry, playerAdditionError} from './registration'
import {mockTournaments, MOCK_USER_ID} from './mockData'
import {isActiveTournament, isMyTournament, isOrganizer, FORMAT, STATUS} from './model'

// Локальные черновики прототипа храним отдельно от данных дашборда и реального бека.
const DRAFTS_KEY = 'tournaments.prototype.drafts.v1'
const loadDrafts = () => {
    try {
        const value = JSON.parse(localStorage.getItem(DRAFTS_KEY) || '[]')
        return Array.isArray(value) ? value : []
    } catch { return [] }
}
const getAll = () => {
    const drafts = loadDrafts()
    return [...drafts.filter(item => !item.deleted), ...mockTournaments.filter(item => !drafts.some(draft => draft.id === item.id))]
}
export const getMyTournaments = (finished = false) => getAll().filter(tournament =>
    isMyTournament(tournament, MOCK_USER_ID) && isActiveTournament(tournament) !== finished)
export const getPublicTournaments = () => getAll().filter(tournament => tournament.status !== STATUS.DRAFT)
export const getTournament = id => getAll().find(tournament => tournament.id === id)
export const saveDraft = draft => {
    const existing = draft.id ? getTournament(draft.id) : null
    if (existing && (existing.status !== STATUS.DRAFT || existing.creatorId !== MOCK_USER_ID)) throw new Error('Draft cannot be edited')
    const saved = {...draft, id: draft.id || `local-${crypto.randomUUID()}`, status: STATUS.DRAFT, formatLocked: false, updatedAt: new Date().toISOString()}
    const drafts = loadDrafts().filter(item => item.id !== saved.id)
    localStorage.setItem(DRAFTS_KEY, JSON.stringify([saved, ...drafts]))
    return saved
}

export const deleteDraft = id => {
    const draft = getTournament(id)
    if (draft?.status !== STATUS.DRAFT || draft.creatorId !== MOCK_USER_ID) throw new Error('Only the creator can delete a draft.')
    const remaining = loadDrafts().filter(item => item.id !== id)
    // Keep a deleted demo draft from reappearing from the built-in fixtures.
    if (mockTournaments.some(item => item.id === id)) remaining.push({id, deleted: true})
    localStorage.setItem(DRAFTS_KEY, JSON.stringify(remaining))
    clearProgress(id)
}

export const getCreatedTournaments = () => getAll().filter(item => item.creatorId === MOCK_USER_ID)
export const saveTournament = draft => {
    const saved = {...saveDraft(draft), status: STATUS.REGISTRATION, formatLocked: true, isRegOpen: true, rostersBeingAccepted: true}
    const items = loadDrafts().filter(item => item.id !== saved.id)
    localStorage.setItem(DRAFTS_KEY, JSON.stringify([saved, ...items]))
    return saved
}

// Запись одной операцией сохраняет заявку, игроков и участие в списке своих турниров.
const storeTournament = source => {
    const tournament = source.challenges ? {...source, challenges: validChallenges(source)} : source
    const items = loadDrafts().filter(item => item.id !== tournament.id)
    localStorage.setItem(DRAFTS_KEY, JSON.stringify([tournament, ...items]))
    return tournament
}

const addRegistration = (tournamentId, profile, details) => {
    const tournament = getTournament(tournamentId)
    if (!registrationIsOpen(tournament)) throw new Error('Registration is closed.')
    if (hasRegistration(tournament, MOCK_USER_ID)) throw new Error('You are already registered for this tournament.')
    const paired = tournament.format !== FORMAT.SOLO
    if (paired && (!details.name.trim() || !details.city.trim())) throw new Error('Enter a name and city.')
    const entryId = crypto.randomUUID()
    const player = {
        id: crypto.randomUUID(), userId: MOCK_USER_ID, profileId: profile.id, tournamentId,
        name: (profile.firstname || '').trim(), surname: (profile.lastname || '').trim(), country: (profile.country || '').trim(), city: (profile.city || '').trim(),
        teamId: paired ? entryId : null, active: true, reserve: false, roster: null, games: {},
        ...(tournament.format === FORMAT.TEAM ? {lineupSlot: 1} : {})
    }
    const entry = {
        id: entryId, tournamentId, playerIds: [player.id], active: true, games: {},
        registeredAt: new Date().toISOString(),
        ...(paired ? {name: details.name.trim(), city: details.city.trim(), captainId: player.id} : {})
    }
    return storeTournament({
        ...tournament,
        entries: [...(tournament.entries || []), entry],
        players: [...(tournament.players || []), player],
        participantUserIds: [...tournament.participantUserIds, MOCK_USER_ID]
    })
}

export const registerSolo = (tournamentId, profile) => {
    if (getTournament(tournamentId).format !== FORMAT.SOLO) throw new Error('Create a team or pair to register.')
    return addRegistration(tournamentId, profile)
}

export const registerTeam = (tournamentId, profile, details) => {
    if (getTournament(tournamentId).format === FORMAT.SOLO) throw new Error('This is a singles tournament.')
    return addRegistration(tournamentId, profile, details)
}

export const updateEntryDetails = (tournamentId, details, entryId) => {
    const tournament = getTournament(tournamentId)
    const own = myRegistration(tournament, MOCK_USER_ID)
    const entry = entryId ? find(tournament.entries, {id: entryId}) : own.entry
    if (!entry || !canManageEntry(tournament, entry, MOCK_USER_ID)) throw new Error('Only the captain or an organizer can edit this entry.')
    if (!details.name.trim() || !details.city.trim()) throw new Error('Enter a name and city.')
    return storeTournament({...tournament, entries: map(tournament.entries, item => item.id === entry.id
        ? {...item, name: details.name.trim(), city: details.city.trim()} : item)})
}

export const dropRegistration = tournamentId => {
    const tournament = getTournament(tournamentId)
    if (!canDrop(tournament)) throw new Error('Contact an organizer to drop from the tournament after the first round starts.')
    if (!hasRegistration(tournament, MOCK_USER_ID)) throw new Error('You are not registered for this tournament.')
    const {player, entry} = myRegistration(tournament, MOCK_USER_ID)
    const removeEntry = tournament.format === FORMAT.SOLO || Boolean(entry && entry.captainId === player?.id)
    const removedPlayers = filter(tournament.players, item =>
        removeEntry && entry ? entry.playerIds.includes(item.id) : item.userId === MOCK_USER_ID)
    const removedIds = map(removedPlayers, 'id')
    const remainingEntries = filter(tournament.entries, item => !removeEntry || item.id !== entry?.id)
    const teamMemberLeaving = tournament.format === FORMAT.TEAM && !removeEntry && entry
    const players = teamMemberLeaving ? assignLineupSlots(tournament, entry) : tournament.players
    return storeTournament({
        ...tournament,
        entries: map(remainingEntries, item => ({
            ...(teamMemberLeaving && item.id === entry.id ? vacateLineupPlace(tournament, item, player.id) : item),
            playerIds: filter(item.playerIds, id => !removedIds.includes(id))
        })),
        players: filter(players, item => !removedIds.includes(item.id)),
        participantUserIds: filter(tournament.participantUserIds, id =>
            id !== MOCK_USER_ID && !some(removedPlayers, {userId: id}))
    })
}

const managedEntry = (tournament, entryId) => {
    const entry = find(tournament.entries, {id: entryId})
    if (tournament.format === FORMAT.SOLO || !canManageEntry(tournament, entry, MOCK_USER_ID)) {
        throw new Error('Only the captain or an organizer can manage these players.')
    }
    return entry
}

const checkPlayerAccount = (tournament, profile) => {
    if (profile.id && (hasRegistration(tournament, profile.userId) || some(tournament.players, player => String(player.profileId) === String(profile.id)))) {
        throw new Error('This player already participates in this tournament.')
    }
}

const missedGames = tournament => {
    const games = {}
    const current = Number(tournament.round) || 0
    const pending = tournament.rounds?.[current]?.startedAt === null
    const completed = tournament.isRoundActive || pending ? current - 1 : current
    for (let round = 1; round <= completed; round++) games[round] = {tp: 0, vp: 0}
    return games
}

export const addTeamPlayer = (tournamentId, entryId, profile) => {
    const tournament = getTournament(tournamentId)
    const entry = managedEntry(tournament, entryId)
    const error = playerAdditionError(tournament, entry)
    if (error) throw new Error(error)
    checkPlayerAccount(tournament, profile)
    if (!profile.firstname.trim() || (!profile.id && !profile.lastname.trim())) throw new Error('Enter the player’s name and surname.')
    const team = tournament.format === FORMAT.TEAM
    const vacancy = team ? find(teamLineup(tournament, entry), place => !place.player) : null
    const reserve = team && !vacancy
    const player = {
        id: crypto.randomUUID(), tournamentId, teamId: entryId,
        userId: profile.id ? profile.userId : null, profileId: profile.id || null,
        name: profile.firstname.trim(), surname: (profile.lastname || '').trim(),
        country: profile.country || '', city: profile.id ? profile.city || '' : entry.city,
        active: true, reserve, roster: null, games: missedGames(tournament),
        ...(team ? {lineupSlot: vacancy?.number || null, ...(vacancy ? vacancy.roster : emptyRoster)} : {})
    }
    return storeTournament({
        ...tournament,
        players: [...(team ? assignLineupSlots(tournament, entry) : tournament.players), player],
        entries: map(tournament.entries, item => item.id === entryId ? {
            ...item, playerIds: [...item.playerIds, player.id],
            ...(vacancy ? {vacantSlots: omit(item.vacantSlots, vacancy.number)} : {})
        } : item),
        participantUserIds: player.userId ? [...tournament.participantUserIds, player.userId] : tournament.participantUserIds
    })
}

export const removeTeamPlayer = (tournamentId, entryId, playerId) => {
    const tournament = getTournament(tournamentId)
    const entry = managedEntry(tournament, entryId)
    if (!canDrop(tournament)) throw new Error('Players cannot be removed after the first round starts.')
    const player = find(tournament.players, {id: playerId})
    if (!entry.playerIds.includes(playerId)) throw new Error('This player is not in this entry.')
    if (entry.captainId === playerId) throw new Error('The captain cannot be removed.')
    return storeTournament({
        ...tournament,
        players: filter(tournament.format === FORMAT.TEAM ? assignLineupSlots(tournament, entry) : tournament.players, item => item.id !== playerId),
        entries: map(tournament.entries, item => item.id === entryId ? {
            ...(tournament.format === FORMAT.TEAM ? vacateLineupPlace(tournament, item, playerId) : item),
            playerIds: filter(item.playerIds, id => id !== playerId)
        } : item),
        participantUserIds: filter(tournament.participantUserIds, id => id !== player.userId)
    })
}

export const linkTeamPlayer = (tournamentId, entryId, playerId, profile) => {
    const tournament = getTournament(tournamentId)
    const entry = managedEntry(tournament, entryId)
    const player = find(tournament.players, {id: playerId})
    if (!entry.playerIds.includes(playerId) || player.userId) throw new Error('Select a player without an account.')
    checkPlayerAccount(tournament, profile)
    return storeTournament({
        ...tournament,
        players: map(tournament.players, item => item.id === playerId ? {
            ...item, userId: profile.userId, profileId: profile.id,
            name: profile.firstname, surname: profile.lastname || '', country: profile.country || '', city: profile.city || ''
        } : item),
        participantUserIds: [...tournament.participantUserIds, profile.userId]
    })
}

const entryPlayer = (tournament, entry, playerId) => {
    const player = find(tournament.players, {id: playerId})
    if (!player || !entry.playerIds.includes(playerId)) throw new Error('Select a player from this entry.')
    return player
}

export const transferCaptain = (tournamentId, entryId, playerId) => {
    const tournament = getTournament(tournamentId)
    const entry = managedEntry(tournament, entryId)
    const player = entryPlayer(tournament, entry, playerId)
    if (!player.userId) throw new Error('Link this player’s profile before making them captain.')
    return storeTournament({...tournament, entries: map(tournament.entries, item => item.id === entryId
        ? {...item, captainId: playerId} : item)})
}

// Замена, освобождение и заполнение места сохраняются вместе: промежуточного состава нет.
export const changeTeamLineup = (tournamentId, entryId, {outgoingId, incomingId, slotNumber}) => {
    const tournament = getTournament(tournamentId)
    const entry = managedEntry(tournament, entryId)
    if (tournament.format !== FORMAT.TEAM) throw new Error('Pairs do not have reserve players.')
    const outgoing = outgoingId ? entryPlayer(tournament, entry, outgoingId) : null
    const incoming = incomingId ? entryPlayer(tournament, entry, incomingId) : null
    if (!outgoing && !incoming) throw new Error('Select a player to change the lineup.')
    if (outgoing?.reserve) throw new Error('Select an active player to replace.')
    if (incoming && !incoming.reserve) throw new Error('Select a reserve player.')
    const lineup = teamLineup(tournament, entry)
    const place = outgoing ? find(lineup, slot => slot.player?.id === outgoingId) : find(lineup, {number: slotNumber})
    if (!place || (!outgoing && place.player)) throw new Error('Select a vacant active place.')
    const roster = outgoing ? rosterData(outgoing) : place.roster
    const vacantSlots = incoming ? omit(entry.vacantSlots, place.number) : {...entry.vacantSlots, [place.number]: roster}
    const players = map(assignLineupSlots(tournament, entry), player => {
        if (player.id === outgoingId) return {...player, ...emptyRoster, reserve: true, lineupSlot: null}
        if (player.id === incomingId) return {...player, ...roster, reserve: false, active: true, lineupSlot: place.number}
        return player
    })
    return storeTournament({
        ...tournament, players,
        entries: map(tournament.entries, item => item.id === entryId ? {...item, vacantSlots} : item)
    })
}

export const submitPlayerRoster = (tournamentId, playerId, snapshot, stat, errors = []) => {
    const tournament = getTournament(tournamentId)
    const player = find(tournament.players, {id: playerId})
    if (!player || !canSubmitRoster(tournament, player, MOCK_USER_ID)) throw new Error('Army list submission is not available for this player.')
    if (errors.length && !isOrganizer(tournament, MOCK_USER_ID)) throw new Error('Fix the army list errors before submitting.')
    const updated = {roster: JSON.stringify(snapshot), roster_stat: JSON.stringify(stat), rosterUpdatedAt: new Date().toISOString()}
    return storeTournament({...tournament, players: map(tournament.players, item => item.id === playerId ? {...item, ...updated} : item)})
}

export const confirmPlayerRoster = (tournamentId, playerId, errors = []) => {
    const tournament = getTournament(tournamentId)
    const player = find(tournament.players, {id: playerId})
    if (!player?.roster || (!ownsRoster(tournament, player, MOCK_USER_ID) && !isOrganizer(tournament, MOCK_USER_ID))) throw new Error('You cannot confirm this army list.')
    if (errors.length) throw new Error('Fix the army list errors before confirming.')
    return storeTournament({...tournament, players: map(tournament.players, item => item.id === playerId
        ? {...item, rosterUpdatedAt: new Date().toISOString()} : item)})
}

export const updateRosterVisibility = (tournamentId, changes) => {
    const tournament = getTournament(tournamentId)
    if (!isOrganizer(tournament, MOCK_USER_ID)) throw new Error('Only an organizer can change army list settings.')
    return updateOrganizerSettings(tournamentId, pick(changes, ['isRostersShow', 'rostersBeingAccepted']))
}

// Поля и операции повторяют validation_photo и paint_checked старого API.
// Пока сохраняем результат локально, без запросов к серверу старого турнира.
export const addValidationPhoto = (tournamentId, playerId, photo) => {
    const tournament = getTournament(tournamentId)
    const player = find(tournament.players, {id: playerId})
    if (!player || !canUploadValidationPhotos(tournament, player, MOCK_USER_ID)) throw new Error('Photo submission is closed.')
    const paths = player.validation_photo_path || []
    if (paths.length >= PHOTO_LIMIT) throw new Error('You can upload up to 3 photos.')
    return storeTournament({...tournament, players: map(tournament.players, item => item.id === playerId
        ? {...item, validation_photo_path: [...paths, photo], paint_checked: false} : item)})
}

export const deleteValidationPhoto = (tournamentId, playerId, photoId) => {
    const tournament = getTournament(tournamentId)
    const player = find(tournament.players, {id: playerId})
    if (!player || !canUploadValidationPhotos(tournament, player, MOCK_USER_ID)) throw new Error('Photo submission is closed.')
    return storeTournament({...tournament, players: map(tournament.players, item => item.id === playerId
        ? {...item, validation_photo_path: filter(item.validation_photo_path, (_, index) => index !== photoId), paint_checked: false} : item)})
}

export const reviewValidationPhotos = (tournamentId, playerId, accepted) => {
    const tournament = getTournament(tournamentId)
    const player = find(tournament.players, {id: playerId})
    if (!player || !canReviewValidationPhotos(tournament, MOCK_USER_ID)) throw new Error('Only organizers can review army photos.')
    if (accepted && !player.validation_photo_path?.length) throw new Error('No army photos have been submitted.')
    return storeTournament({...tournament, players: map(tournament.players, item => item.id === playerId
        ? {...item, paint_checked: accepted} : item)})
}

const organizerTournament = tournamentId => {
    const tournament = getTournament(tournamentId)
    if (!isOrganizer(tournament, MOCK_USER_ID)) throw new Error('Only organizers can manage tournament entries.')
    return tournament
}

export const addTournamentEntry = (tournamentId, profile, details = {}) => {
    const tournament = organizerTournament(tournamentId)
    if (!canAddEntry(tournament)) throw new Error('Entries cannot be added to this tournament.')
    checkPlayerAccount(tournament, profile)
    if (!profile.firstname?.trim() || (!profile.id && !profile.lastname?.trim())) throw new Error('Enter the player’s name and surname.')
    const paired = tournament.format !== FORMAT.SOLO
    if (paired && (!details.name?.trim() || !details.city?.trim())) throw new Error('Enter a name and city.')
    const id = crypto.randomUUID()
    const player = {
        id: crypto.randomUUID(), tournamentId, teamId: paired ? id : null,
        userId: profile.id ? profile.userId : null, profileId: profile.id || null,
        name: profile.firstname.trim(), surname: (profile.lastname || '').trim(), country: profile.country || '', city: profile.city || details.city || '',
        active: true, reserve: false, ...emptyRoster, games: missedGames(tournament),
        ...(tournament.format === FORMAT.TEAM ? {lineupSlot: 1} : {})
    }
    const entry = {id, tournamentId, playerIds: [player.id], active: true, paid: false, games: missedGames(tournament), registeredAt: new Date().toISOString(),
        ...(tournament.format === FORMAT.DOUBLES && tournament.round ? {latePair: true} : {}),
        ...(paired ? {name: details.name.trim(), city: details.city.trim(), captainId: player.id} : {})}
    return storeTournament({...tournament, entries: [...(tournament.entries || []), entry], players: [...(tournament.players || []), player],
        participantUserIds: player.userId ? [...tournament.participantUserIds, player.userId] : tournament.participantUserIds})
}

export const updateTournamentEntry = (tournamentId, entryId, changes) => {
    const tournament = organizerTournament(tournamentId)
    const entry = find(tournament.entries, {id: entryId})
    if (!entry) throw new Error('Entry not found.')
    const updated = pick(changes, ['active', 'paid'])
    return storeTournament({...tournament,
        entries: map(tournament.entries, item => item.id === entryId ? {...item, ...updated} : item),
        players: tournament.format === FORMAT.SOLO && 'active' in updated
            ? map(tournament.players, item => entry.playerIds.includes(item.id) ? {...item, active: updated.active} : item) : tournament.players})
}

export const removeTournamentEntry = (tournamentId, entryId) => {
    const tournament = organizerTournament(tournamentId)
    if (!canDrop(tournament)) throw new Error('Entries cannot be deleted after the first round starts. Make the entry inactive instead.')
    const entry = find(tournament.entries, {id: entryId})
    if (!entry) throw new Error('Entry not found.')
    const players = filter(tournament.players, player => !entry.playerIds.includes(player.id))
    return storeTournament({...tournament, entries: filter(tournament.entries, item => item.id !== entryId), players,
        participantUserIds: filter(tournament.participantUserIds, id => some(players, {userId: id}))})
}

export const linkSoloPlayer = (tournamentId, playerId, profile) => {
    const tournament = organizerTournament(tournamentId)
    const player = find(tournament.players, {id: playerId})
    if (tournament.format !== FORMAT.SOLO || !player || player.userId) throw new Error('Select a player without an account.')
    checkPlayerAccount(tournament, profile)
    return storeTournament({...tournament, players: map(tournament.players, item => item.id === playerId ? {
        ...item, userId: profile.userId, profileId: profile.id, name: profile.firstname, surname: profile.lastname || '', country: profile.country || '', city: profile.city || ''
    } : item), participantUserIds: [...tournament.participantUserIds, profile.userId]})
}

export const updateTournamentPlayer = (tournamentId, playerId, changes) => {
    const tournament = organizerTournament(tournamentId)
    const player = find(tournament.players, {id: playerId})
    if (!player) throw new Error('Player not found.')
    if (tournament.format === FORMAT.SOLO) {
        const entry = find(tournament.entries, item => item.playerIds.includes(playerId))
        return updateTournamentEntry(tournamentId, entry.id, pick(changes, ['active']))
    }
    return storeTournament({...tournament, players: map(tournament.players, item => item.id === playerId ? {...item, ...pick(changes, ['active'])} : item)})
}

// До подключения нового API сообщение сохраняется в локальной очереди прототипа.
export const queuePlayerMessage = (tournamentId, playerId, message) => {
    const tournament = organizerTournament(tournamentId)
    const player = find(tournament.players, {id: playerId})
    if (!player?.userId) throw new Error('Link a profile to message this player.')
    if (!message.trim()) throw new Error('Enter a message.')
    return storeTournament({...tournament, messageOutbox: [...(tournament.messageOutbox || []), {
        id: crypto.randomUUID(), playerId, message: message.trim(), createdAt: new Date().toISOString()
    }]})
}

// Пока используем локальное хранилище прототипа; старое API отдельного турнира не вызываем.
export const updateTournamentChallenge = (tournamentId, action, id, userId = MOCK_USER_ID) => {
    const tournament = getTournament(tournamentId)
    if (!tournament) throw new Error('Tournament not found.')
    return storeTournament({...tournament, challenges: changeChallenge(tournament, userId, action, id)})
}

export const updateOrganizerSettings = (tournamentId, changes) => {
    const tournament = organizerTournament(tournamentId)
    const updated = {}
    forEach(organizerControls(tournament), control => {
        if (control.field in changes) {
            if (control.disabled) throw new Error('This setting cannot be changed at this stage of the tournament.')
            updated[control.field] = Boolean(changes[control.field])
        }
    })
    return storeTournament({...tournament, ...updated})
}

// В очередь записываем конкретных получателей одним сохранением, как в карточке игрока.
export const queueTournamentMessage = (tournamentId, message) => {
    const tournament = organizerTournament(tournamentId)
    if (!message.trim()) throw new Error('Enter a message.')
    const recipients = announcementRecipients(tournament)
    if (!recipients.length) throw new Error('No players with linked accounts are available to receive this message.')
    const createdAt = new Date().toISOString()
    return storeTournament({...tournament, messageOutbox: [...(tournament.messageOutbox || []), ...map(recipients, player => ({
        id: crypto.randomUUID(), playerId: player.id, message: message.trim(), createdAt
    }))]})
}

// Подготовка не запускает турнир: закрываем приём заявок и сохраняем явное решение организатора.
export const approveTournamentPreparation = (tournamentId, reviewKey) => {
    const tournament = organizerTournament(tournamentId)
    if (!canPrepareTournament(tournament)) throw new Error('Preparation is only available before the first round starts.')
    if (tournamentPreparation(tournament).reviewKey !== reviewKey) throw new Error('Tournament data has changed. Review the updated checks before confirming.')
    const prepared = {...tournament, isRegOpen: false, rostersBeingAccepted: false, isChallengesOpen: false,
        ...(tournament.challenges ? {challenges: validChallenges(tournament)} : {})}
    const report = tournamentPreparation(prepared)
    return storeTournament({...prepared, startApproval: {
        approvedBy: MOCK_USER_ID, approvedAt: new Date().toISOString(),
        reviewKey: report.reviewKey, acceptedIssues: report.issues.length
    }})
}

const firstRoundEditor = tournamentId => {
    const tournament = organizerTournament(tournamentId)
    if (!canPrepareTournament(tournament) || tournament.rounds?.[1]) throw new Error('The first-round pairings have already been published.')
    const report = tournamentPreparation(tournament)
    if (!report.approved) throw new Error('Review and approve tournament preparation before creating pairings.')
    return {tournament, basis: firstRoundBasis(tournament, report)}
}
const currentFirstRoundDraft = (tournamentId, draftId) => {
    const {tournament, basis} = firstRoundEditor(tournamentId)
    const draft = tournament.firstRoundDraft
    if (!draft || draft.id !== draftId || draft.basis !== basis) throw new Error('The pairings or tournament data have changed. Reload or generate pairings again.')
    return {tournament, draft}
}
export const createFirstRoundPairings = tournamentId => {
    const {tournament, basis} = firstRoundEditor(tournamentId)
    return storeTournament({...tournament, firstRoundDraft: {
        id: crypto.randomUUID(), basis, createdAt: new Date().toISOString(),
        matches: generateFirstRound(tournament), missions: initialFirstRoundMissions(tournament)
    }})
}
export const editFirstRoundPairings = (tournamentId, draftId, selected) => {
    const {tournament, draft} = currentFirstRoundDraft(tournamentId, draftId)
    return storeTournament({...tournament, firstRoundDraft: {...draft, id: crypto.randomUUID(),
        matches: pairSelectedEntries(tournament, draft.matches, selected)}})
}
export const setFirstRoundMissions = (tournamentId, draftId, missions) => {
    const {tournament, draft} = currentFirstRoundDraft(tournamentId, draftId)
    validateFirstRoundMissions(tournament, missions, true)
    return storeTournament({...tournament, firstRoundDraft: {...draft, id: crypto.randomUUID(), missions}})
}
export const publishFirstRoundPairings = (tournamentId, draftId, allowMissedChallenges = false) => {
    const {tournament, draft} = currentFirstRoundDraft(tournamentId, draftId)
    const ignoredChallenges = missedChallenges(tournament, draft.matches)
    if (ignoredChallenges.length && !allowMissedChallenges) throw new Error('Confirm the accepted challenges that will not be applied before publishing.')
    validateFirstRoundMatches(tournament, draft.matches)
    validateFirstRoundMissions(tournament, draft.missions)
    const matches = numberFirstRoundTables(tournament, draft.matches)
    const publishedAt = new Date().toISOString()
    const settings = rosterSettings(tournament)
    const next = {...tournament, status: STATUS.RUNNING, round: 1, isRoundActive: false, roundEndsAt: null,
        firstRoundDraft: null, isRegOpen: false, rostersBeingAccepted: false, isChallengesOpen: false,
        settings: {...settings, ...(settings.missionMode === 'by-round' ? {missions: {
            ...settings.missions, ...Object.fromEntries(map(draft.missions, (id, index) => [`1:${index + 1}`, id]))
        }} : {})}}
    const gamesFor = entryId => {
        const match = find(matches, item => item.entryIds.includes(entryId))
        return match && {opponentId: find(match.entryIds, id => id !== entryId) || null, table: match.table,
            ...(match.tableStart ? {tableStart: match.tableStart, tableEnd: match.tableEnd} : {}), bye: match.entryIds.length === 1}
    }
    next.entries = map(tournament.entries, entry => {
        const game = gamesFor(entry.id)
        return game ? {...entry, games: {...entry.games, 1: game}} : entry
    })
    // В командном формате здесь назначаются только команды; пары игроков определят капитаны.
    next.players = tournament.format === FORMAT.SOLO ? map(tournament.players, player => {
        const entry = find(tournament.entries, item => item.playerIds.includes(player.id))
        const game = entry && gamesFor(entry.id)
        const opponent = game?.opponentId && find(tournament.entries, {id: game.opponentId})
        return game ? {...player, games: {...player.games, 1: {...game, opponentId: opponent?.playerIds[0] || null}}} : player
    }) : tournament.players
    next.rounds = {...tournament.rounds, 1: {number: 1, publishedAt, matches, missions: draft.missions, ignoredChallengeIds: map(ignoredChallenges, 'id'), basis: firstRoundBasis(next), startedAt: null}}
    return storeTournament(next)
}
export const withdrawFirstRoundPairings = (tournamentId, publishedAt) => {
    const tournament = organizerTournament(tournamentId)
    const round = tournament.rounds?.[1]
    if (tournament.status !== STATUS.RUNNING || !round || round.publishedAt !== publishedAt || tournament.round !== 1 || round.startedAt || tournament.isRoundActive) throw new Error('Published pairings can only be withdrawn before round 1 starts.')
    return storeTournament({...tournament, status: STATUS.REGISTRATION, round: 0, rounds: omit(tournament.rounds, ['1']),
        entries: map(tournament.entries, entry => ({...entry, games: omit(entry.games || {}, ['1'])})),
        players: map(tournament.players, player => ({...player, games: omit(player.games || {}, ['1'])}))})
}
export const startFirstRound = (tournamentId, publishedAt, endDate) => {
    const tournament = organizerTournament(tournamentId)
    const round = tournament.rounds?.[1]
    if (tournament.status !== STATUS.RUNNING || tournament.round !== 1 || !round || round.publishedAt !== publishedAt || round.startedAt || tournament.isRoundActive) throw new Error('Round 1 cannot be started again.')
    if (round.basis !== firstRoundBasis(tournament)) throw new Error('Tournament data has changed. Withdraw the pairings and review preparation again.')
    const now = Date.now() + (tournament.clockOffset || 0)
    const endsAt = tournament.eventType === 'online'
        ? onlineRoundEnd(endDate, tournament.timeZone || 'UTC') : now + Number(rosterSettings(tournament).roundMinutes) * 60000
    if (!Number.isFinite(endsAt) || endsAt <= now) throw new Error('The round end must be in the future.')
    const startedAt = new Date(now).toISOString()
    return storeTournament({...tournament, isRoundActive: true, roundEndsAt: endsAt,
        rounds: {...tournament.rounds, 1: {...round, startedAt, endsAt}}})
}
