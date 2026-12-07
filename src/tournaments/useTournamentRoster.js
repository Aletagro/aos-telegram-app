import {useContext} from 'react'
import {useNavigate, UNSAFE_NavigationContext} from 'react-router-dom'
import find from 'lodash/find'
import {toast} from 'react-toastify'
import {useTab} from '../navigation/TabContext'
import {isOrganizer} from './model'
import {MOCK_USER_ID} from './mockData'
import Constants from '../Constants'
import {roster} from '../utilities/appState'
import {getErrors, getWoundsCount, getDropsCount} from '../utilities/utils'
import {rosterSession, clearRosterSession} from './rosterSession'
import {getTournament, submitPlayerRoster} from './repository'
import {rosterSnapshot} from './rosterSnapshot'
import {rosterSettings} from './rosterPolicy'

export const useTournamentRoster = () => {
    const navigate = useNavigate()
    const {tab, active: tabActive} = useTab()
    const {navigator} = useContext(UNSAFE_NavigationContext)
    const target = tab === 'tournaments' ? rosterSession.target : null
    const tournament = target && getTournament(target.tournamentId)
    const player = tournament && find(tournament.players, {id: target.playerId})
    if (tournament) roster.pointsLimit = Number(rosterSettings(tournament).playerPoints)
    const submit = () => {
        try {
            roster.pointsLimit = Number(rosterSettings(tournament).playerPoints)
            const errors = getErrors(roster)
            const snapshot = rosterSnapshot(roster)
            submitPlayerRoster(target.tournamentId, target.playerId, snapshot, {
                allegiance: roster.allegiance, allegianceId: roster.allegianceId, grandAlliance: roster.grandAlliance,
                points: roster.points, wounds: getWoundsCount(roster), drops: getDropsCount(roster)
            }, errors)
            const returnDelta = Math.max(0, target.sourceIndex - 2) - navigator.index
            clearRosterSession()
            navigate(returnDelta)
            toast.success('Army list accepted', {...Constants.toastParams, containerId: 'tournament-rosters'})
        } catch (err) {
            toast.error(err.message, Constants.toastParams)
        }
    }
    return {active: Boolean(target), tabActive, tournament, player, submit, organizer: Boolean(tournament && isOrganizer(tournament, MOCK_USER_ID))}
}
