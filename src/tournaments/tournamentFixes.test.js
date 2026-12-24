import {defaultSettings, defaultTeamCaps, normalizeScoring, areTeamCapsValid} from './settings'
import {needsRosterConfirmation} from './rosterPolicy'
import {canViewValidationPhotos} from './photoValidation'
import {canCreateTournament} from './access'
import {deleteDraft, saveDraft, saveTournament, getTournament, addTournamentEntry, addTeamPlayer} from './repository'
import {readProgress, writeProgress} from './draftProgress'
import {registrationIsOpen, playerAdditionError} from './registration'

jest.mock('../utilities/appState', () => ({main: {user: {}}}))
jest.mock('../Constants', () => ({}))
jest.mock('./firstRound', () => ({}))
jest.mock('./preparation', () => ({}))
jest.mock('./mockData', () => ({MOCK_USER_ID: 'me', mockTournaments: [
    {id: 'demo', creatorId: 'me', status: 'draft'},
    {id: 'other', creatorId: 'other', status: 'draft', organizerIds: ['me']}
]}))

const event = {creatorId: 'me', organizerIds: [], participantUserIds: [], players: [], entries: [], format: 'solo'}
const guest = {firstname: 'Test', lastname: 'Player'}
beforeEach(() => {
    localStorage.clear()
    let id = 0
    Object.defineProperty(window, 'crypto', {configurable: true, value: {randomUUID: () => String(++id)}})
})

test('only creator can delete drafts and release a slot, including saved progress', () => {
    expect(canCreateTournament()).toBe(true)
    const draft = saveDraft(event)
    writeProgress(draft)
    expect(canCreateTournament()).toBe(false)
    expect(() => deleteDraft('other')).toThrow()
    deleteDraft(draft.id)
    expect(readProgress(draft.id)).toBeNull()
    expect(getTournament(draft.id)).toBeUndefined()
    expect(canCreateTournament()).toBe(true)
    deleteDraft('demo')
    expect(getTournament('demo')).toBeUndefined()
    const published = saveTournament(event)
    expect(() => deleteDraft(published.id)).toThrow()
    expect(canCreateTournament()).toBe(false)
})

test.each([4,6,8])('caps follow scoring for %i players', size => {
    for (const scoring of ['vp', '50-difference', '20-0']) {
        const settings = normalizeScoring({...defaultSettings('team', size), scoring, ...defaultTeamCaps(scoring, size)}, 'team')
        expect(settings.teamCaps).toBe(scoring === '20-0')
        expect(!settings.teamCaps || areTeamCapsValid(settings)).toBe(true)
        expect(normalizeScoring({...settings, teamCaps: true, capMin: 10, capMax: 90}, 'team').teamCaps).toBe(true)
    }
})

test('confirmation compares calendar days in tournament time', () => {
    const tournament = {settings: {rulesFreezeDate: '2024-01-02'}, rulesDataVersion: 'old'}
    const check = (timeZone, rosterUpdatedAt) => needsRosterConfirmation({...tournament, timeZone}, {roster: '{}', rosterUpdatedAt}, 'new')
    expect(check('Europe/Moscow', '2024-01-01T23:30:00Z')).toBe(false)
    expect(check('America/New_York', '2024-01-02T02:30:00Z')).toBe(true)
    expect(check('America/New_York', '2024-01-02')).toBe(false)
})

test('captain sees only own team photos, organizer sees both', () => {
    const tournament = {...event, settings: {photoValidation: true}, players: [{id: 1, userId: 'captain'}],
        entries: [{captainId: 1, playerIds: [1,2]}, {captainId: 3, playerIds: [3,4]}]}
    expect(canViewValidationPhotos(tournament, {id: 2}, 'captain')).toBe(true)
    expect(canViewValidationPhotos(tournament, {id: 4}, 'captain')).toBe(false)
    expect(canViewValidationPhotos(tournament, {id: 4}, 'me')).toBe(true)
})

test.each(['solo','team','doubles'])('late %s entry preserves current matches', format => {
    const rounds = {2: {matches: [{entryIds: ['a','b']}]}}
    localStorage.setItem('tournaments.prototype.drafts.v1', JSON.stringify([{...event, format, teamSize: 4, id: 'live', status: 'running', round: 2, isRoundActive: true, rounds}]))
    const updated = addTournamentEntry('live', guest, {name: 'Late', city: 'London'})
    expect(registrationIsOpen(updated)).toBe(false)
    expect(updated.rounds).toEqual(rounds)
    expect(updated.entries[0].games).toEqual({1: {tp: 0, vp: 0}})
    if (format === 'doubles') {
        const full = addTeamPlayer('live', updated.entries[0].id, guest)
        expect(full.entries[0].playerIds).toHaveLength(2)
        expect(playerAdditionError(full, full.entries[0])).toBeTruthy()
        expect(playerAdditionError(updated, {playerIds: ['a']})).toBeTruthy()
    }
})
