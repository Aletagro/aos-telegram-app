import {mockTournaments, MOCK_USER_ID} from './mockData'
import {isActiveTournament, isMyTournament, STATUS} from './model'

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
    return [...drafts, ...mockTournaments.filter(item => !drafts.some(draft => draft.id === item.id))]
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

export const getCreatedTournaments = () => getAll().filter(item => item.creatorId === MOCK_USER_ID)
export const saveTournament = draft => {
    const saved = {...saveDraft(draft), status: STATUS.REGISTRATION, formatLocked: true}
    const items = loadDrafts().filter(item => item.id !== saved.id)
    localStorage.setItem(DRAFTS_KEY, JSON.stringify([saved, ...items]))
    return saved
}
