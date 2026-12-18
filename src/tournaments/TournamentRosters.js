import CompanionButton from '../components/CompanionButton'
import React, {useContext, useEffect, useState} from 'react'
import {UNSAFE_NavigationContext, useLocation, useNavigate} from 'react-router-dom'
import find from 'lodash/find'
import map from 'lodash/map'
import filter from 'lodash/filter'
import flatMap from 'lodash/flatMap'
import findIndex from 'lodash/findIndex'
import {main, navigationState} from '../utilities/appState'
import Constants from '../Constants'
import {cleanBuilder, getErrors, getWarnings} from '../utilities/utils'
import {loadListToRoster, prepareListForBuilder} from '../utilities/loadList'
import Roster from '../components/Roster'
import RosterEasy from '../components/RosterEasy'
import RosterViewSwitch from '../components/RosterViewSwitch'
import Button from '../components/Button'
import ToggleRow from '../components/ToggleRow'
import {Group} from '../components/RosterParts'
import ListStatus from '../builder/ListStatus'
import {useTab} from '../navigation/TabContext'
import {FORMAT, isOrganizer, STATUS} from './model'
import {MOCK_USER_ID} from './mockData'
import {canViewRoster, canSubmitRoster, rosterSettings, rosterDeadlinePassed, needsRosterConfirmation, ownsRoster} from './rosterPolicy'
import {confirmPlayerRoster, updateRosterVisibility} from './repository'
import {canViewValidationPhotos} from './photoValidation'
import {teamRosterValidation} from './teamRosterValidation'
import {startRosterSession} from './rosterSession'
import {snapshotAsList} from './rosterSnapshot'
import Styles from './TournamentRosters.module.css'
import ListStyles from '../builder/styles/UserLists.module.css'
import SavedRosterCard from '../components/SavedRosterCard'

const database = require('../utilities/db')
const nameOf = player => player.userId === MOCK_USER_ID && main.user.firstname ? `${main.user.firstname} ${main.user.lastname || ''}`.trim() : `${player.name} ${player.surname}`.trim()

export const TournamentRosters = ({tournament: initial}) => {
    const [tournament, setTournament] = useState(initial)
    const navigate = useNavigate()
    const [error, setError] = useState('')
    if (!tournament) return <div id='column' className='Chapter'>Tournament not found</div>
    const organizer = isOrganizer(tournament, MOCK_USER_ID)
    const toggle = (field, value) => {
        try {setTournament(updateRosterVisibility(tournament.id, {[field]: value}))} catch (err) {setError(err.message)}
    }
    const players = filter(tournament.players, player => canViewRoster(tournament, player, MOCK_USER_ID) || canSubmitRoster(tournament, player, MOCK_USER_ID))
    const renderPlayer = (player, index) => {
        const submitted = Boolean(player.roster)
        const visible = canViewRoster(tournament, player, MOCK_USER_ID)
        const stats = visible ? JSON.parse(player.roster_stat || '{}') : {}
        const army = find(database.data.faction_keyword, {id: stats.allegianceId})
        const confirmation = visible && needsRosterConfirmation(tournament, player, database.metadata.data_version)
        return <button key={player.id} className={Styles.row} type='button' onClick={() => navigate('/tournaments/roster', {state: {title: nameOf(player), tournamentId: tournament.id, playerId: player.id}})}>
            <span className={Styles.number}>{index + 1}</span>
            <span className={Styles.player}>
                <strong>{nameOf(player)}</strong>
                {player.city ? <span className={Styles.subtitle}>{player.city}</span> : null}
                {player.reserve ? <span className={Styles.subtitle}>Reserve</span> : null}
            </span>
            <span className={Styles.army}>
                {army?.moreInfoImage ? <img src={army.moreInfoImage} alt='' loading='lazy'/> : null}
                <span>{visible ? stats.allegiance || 'Army list submitted' : submitted ? 'Not published' : 'Not submitted'}
                    {visible && stats.points?.all !== undefined ? <span className={Styles.subtitle}>{stats.points.all} pts · {stats.drops} drops</span> : null}
                    {confirmation ? <span className={Styles.attention}>Needs confirmation</span> : null}
                </span>
            </span>
            <span className={`${Styles.status} ${submitted ? Styles.submitted : Styles.missing}`} aria-label={submitted ? 'Submitted' : 'Not submitted'}>{submitted ? '✓' : '—'}</span>
        </button>
    }
    const renderTable = members => <div className={Styles.table}>
        <div className={Styles.tableHeader}><span>№</span><span>Player</span><span>Army</span><span/></div>
        {map(members, renderPlayer)}
    </div>
    const groups = map(tournament.entries, entry => {
        const members = filter(players, player => entry.playerIds.includes(player.id))
        const canCheckTeam = organizer || members.some(player => ownsRoster(tournament, player, MOCK_USER_ID))
        const hasRosterErrors = canCheckTeam && teamRosterValidation(tournament, entry, database.data).issues.length > 0
        return {entry, members, hasRosterErrors}
    })
    return <div id='column' className='Chapter'>
        {organizer && [STATUS.REGISTRATION, STATUS.RUNNING].includes(tournament.status) ? <Group title='Army list settings'>
            <ToggleRow label='Accept army lists' checked={Boolean(tournament.rostersBeingAccepted)} onChange={() => toggle('rostersBeingAccepted', !tournament.rostersBeingAccepted)}/>
            <ToggleRow label='Publish army lists' checked={Boolean(tournament.isRostersShow)} onChange={() => toggle('isRostersShow', !tournament.isRostersShow)}/>
            {tournament.rostersBeingAccepted && rosterDeadlinePassed(tournament) ? <p className={Styles.notice}>The submission deadline has passed. Army lists are still being accepted.</p> : null}
        </Group> : null}
        {error ? <p className={Styles.error} role='alert'>{error}</p> : null}
        {tournament.format === FORMAT.SOLO ? players.length ? renderTable(players) : null : map(groups, ({entry, members, hasRosterErrors}) => members.length ? <section key={entry.id} className={Styles.team}>
            <div className={Styles.teamHeader}>
                <strong>{entry.name}</strong>
                {hasRosterErrors ? <span className={Styles.teamError}>Army list errors</span> : null}
            </div>
            {renderTable(members)}
        </section> : null)}
        {!players.length ? <p className={Styles.hint}>No army lists are available yet.</p> : null}
    </div>
}

export const TournamentRoster = ({tournament: initial, playerId, embedded = false, onChange}) => {
    const [tournament, setTournament] = useState(initial)
    const {ui} = useTab()
    const viewKey = `${initial?.id}:${playerId}`
    const {state} = useLocation()
    const [compact, setCompact] = useState(state?.compact ?? Boolean(ui.tournamentRosterViews?.[viewKey]?.compact))
    const [issues, setIssues] = useState(Boolean(ui.tournamentRosterViews?.[viewKey]?.issues))
    const rememberView = (field, value) => {
        ui.tournamentRosterViews = {...ui.tournamentRosterViews, [viewKey]: {...ui.tournamentRosterViews?.[viewKey], [field]: value}}
        if (field === 'compact') setCompact(value)
        else setIssues(value)
    }
    const [error, setError] = useState('')
    const navigate = useNavigate()
    const player = find(tournament?.players, {id: playerId})
    if (!player) return <div id={embedded ? undefined : 'column'} className={embedded ? undefined : 'Chapter'}>Player not found</div>
    const visible = canViewRoster(tournament, player, MOCK_USER_ID)
    const editable = canSubmitRoster(tournament, player, MOCK_USER_ID)
    const orderedPlayers = tournament.format === FORMAT.SOLO ? tournament.players : flatMap(tournament.entries, entry =>
        filter(tournament.players, member => entry.playerIds.includes(member.id)))
    const availableRosters = filter(orderedPlayers, member => canViewRoster(tournament, member, MOCK_USER_ID))
    const rosterIndex = findIndex(availableRosters, {id: playerId})
    const switchRoster = direction => {
        const next = availableRosters[(rosterIndex + direction + availableRosters.length) % availableRosters.length]
        navigate('/tournaments/roster', {replace: true, state: {title: nameOf(next), tournamentId: tournament.id, playerId: next.id, compact}})
    }

    const snapshot = visible ? JSON.parse(player.roster) : null
    const prepared = snapshot ? {...prepareListForBuilder(snapshotAsList(snapshot), true), pointsLimit: Number(rosterSettings(tournament).playerPoints)} : null
    const errors = prepared ? getErrors(prepared) : []
    const warnings = prepared ? getWarnings(prepared) : []
    const confirm = (ownsRoster(tournament, player, MOCK_USER_ID) || isOrganizer(tournament, MOCK_USER_ID)) && needsRosterConfirmation(tournament, player, database.metadata.data_version)
    const edit = () => navigate('/tournaments/roster-source', {state: {title: 'Army list', tournamentId: tournament.id, playerId}})
    const confirmRoster = () => {
        try {const next = confirmPlayerRoster(tournament.id, playerId, errors); setTournament(next); onChange?.(next)} catch (err) {setError(err.message)}
    }
    return <div id={embedded ? undefined : 'column'} className={embedded ? undefined : 'Chapter'}>
        {!embedded && rosterIndex >= 0 && availableRosters.length > 1 ? <div className={Styles.views}>
            <Button type='secondary' onClick={() => switchRoster(-1)}>Previous</Button>
            <Button type='secondary' onClick={() => switchRoster(1)}>Next</Button>
        </div> : null}
        {!embedded && canViewValidationPhotos(tournament, player, MOCK_USER_ID) ? <Button type='secondary' className={Styles.action} onClick={() => navigate('/tournaments/army-photos', {state: {title: nameOf(player), tournamentId: tournament.id, playerId}})}>Army photo validation</Button> : null}
        {editable ? <Button className={Styles.action} onClick={edit}>{player.roster ? 'Edit army list' : 'Submit army list'}</Button> : null}
        {rosterDeadlinePassed(tournament) && !player.roster && editable ? <p className={Styles.notice}>The army list deadline has passed. Please submit your list.</p> : null}
        {snapshot ? <>
            {confirm ? <p className={Styles.notice}>This list was submitted before the rules freeze and needs to be checked.</p> : null}
            {errors.length ? <ListStatus className={Styles.validation} errors={errors} warnings={warnings} expanded={issues} onToggle={() => rememberView('issues', !issues)}/> : null}
            {confirm && !errors.length ? <Button className={Styles.action} onClick={confirmRoster}>Confirm army list</Button> : null}
            <CompanionButton source={prepared}/>
            <RosterViewSwitch compact={compact} onChange={value => rememberView('compact', value)}/>
            {compact ? <RosterEasy roster={{...snapshotAsList(prepared, JSON.parse(player.roster_stat || '{}')), firstname: nameOf(player), lastname: ''}}/> : <Roster roster={prepared}/>}
        </> : <p className={Styles.hint}>{player.roster ? 'This army list is not published.' : 'No army list submitted yet.'}</p>}
        {error ? <p className={Styles.error} role='alert'>{error}</p> : null}
    </div>
}

export const TournamentRosterSource = ({tournament, playerId}) => {
    const navigate = useNavigate()
    const {navigator} = useContext(UNSAFE_NavigationContext)
    const [lists, setLists] = useState(main.rosters || [])
    const [loading, setLoading] = useState(true)
    const [retry, setRetry] = useState(0)
    const [error, setError] = useState('')
    const player = find(tournament?.players, {id: playerId})
    useEffect(() => {
        let active = true
        setLoading(true)
        setError('')
        const query = new URLSearchParams(main.tgId ? {tgId: main.tgId} : {vkId: main.vkId})
        fetch(`${Constants.domain}/rosters_db/rosters_by_user?${query}`).then(response => {
            if (!response.ok) throw new Error('Could not load your saved lists.')
            return response.json()
        }).then(data => {if (active) {main.rosters = data.rosters; setLists(data.rosters)}})
            .catch(err => {if (active) setError(err.message)})
            .finally(() => {if (active) setLoading(false)})
        return () => {active = false}
    }, [retry])
    if (!player || !canSubmitRoster(tournament, player, MOCK_USER_ID)) return <div id='column' className='Chapter'>Army list submission is closed.</div>
    const start = (path, list) => {
        cleanBuilder()
        startRosterSession(tournament.id, playerId, navigator.index)
        if (list) {
            loadListToRoster(list, true)
            navigationState.isBuilder = true
            navigate('/builder', {state: {title: list.allegiance, alliganceId: list.allegiance_id}})
        } else navigate(path)
    }
    return <div id='column' className={`Chapter ${Styles.source}`}>
        {player.roster ? <Button className={ListStyles.newRosterButton} onClick={() => start('/builder', snapshotAsList(JSON.parse(player.roster)))}>Edit submitted list</Button> : null}
        <Button className={ListStyles.newRosterButton} onClick={() => start('/chooseGrandAlliance')}>New List</Button>
        <Button type='secondary' className={ListStyles.newRosterButton} onClick={() => start('/pasteList')}>Paste List</Button>
        <div id={ListStyles.buttonContainer}>
            {map(lists, list => <SavedRosterCard key={list.id} list={list} onClick={() => start('/builder', list)}/>)}
            {loading && !lists.length ? <p className={Styles.hint}>Loading saved lists…</p> : null}
            {!loading && !lists.length && !error ? <p className={Styles.hint}>You have no saved lists yet.</p> : null}
            {error ? <><p className={Styles.error} role='alert'>{error}</p><Button type='secondary' onClick={() => setRetry(value => value + 1)}>Retry</Button></> : null}
        </div>
    </div>
}
