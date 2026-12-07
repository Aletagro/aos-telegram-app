import React, {useState} from 'react'
import {useNavigate} from 'react-router-dom'
import {canViewRoster, canSubmitRoster} from './rosterPolicy'
import {canViewValidationPhotos} from './photoValidation'
import {teamRosterValidation} from './teamRosterValidation'
import map from 'lodash/map'
import filter from 'lodash/filter'
import compact from 'lodash/compact'
import some from 'lodash/some'
import {main} from '../utilities/appState'
import {fetchPlayerByCode} from '../utilities/playerCode'
import Button from '../components/Button'
import ListStatus from '../builder/ListStatus'
import TextField from '../components/TextField'
import SelectField from '../components/SelectField'
import Modal from '../components/Modal'
import {ModalActions, ModalButton} from '../components/ModalActions'
import {teamLineup} from './lineup'
import {FORMAT} from './model'
import {MOCK_USER_ID} from './mockData'
import {canManageEntry, playerAdditionError, canDrop, hasRegistration} from './registration'
import {addTeamPlayer, removeTeamPlayer, linkTeamPlayer, changeTeamLineup, transferCaptain} from './repository'
import Styles from './TournamentRegistration.module.css'

const playerName = player => {
    const ownName = player.userId === MOCK_USER_ID ? compact([main.user.firstname, main.user.lastname]).join(' ') : ''
    return ownName || compact([player.name, player.surname]).join(' ')
}

const AddPlayer = ({tournament, entry, guest, onChange, onClose}) => {
    const [mode, setMode] = useState('code')
    const [code, setCode] = useState('')
    const [candidate, setCandidate] = useState(null)
    const [firstname, setFirstname] = useState('')
    const [lastname, setLastname] = useState('')
    const [finding, setFinding] = useState(false)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')

    const findPlayer = async () => {
        setFinding(true)
        setCandidate(null)
        setError('')
        try {
            const profile = await fetchPlayerByCode(code)
            // В прототипе текущий пользователь обозначен MOCK_USER_ID; ID профиля сохраняем отдельно.
            const userId = String(profile.id) === String(main.user.id) ? MOCK_USER_ID : String(profile.id)
            if (hasRegistration(tournament, userId) || some(tournament.players, player => String(player.profileId) === String(profile.id))) {
                throw new Error('This player already participates in this tournament.')
            }
            setCandidate({...profile, userId})
        } catch (err) {
            setError(err.message)
        } finally {
            setFinding(false)
        }
    }

    const add = () => {
        setSaving(true)
        setError('')
        try {
            const profile = mode === 'code' ? candidate : {firstname: firstname.trim(), lastname: lastname.trim()}
            const updated = guest
                ? linkTeamPlayer(tournament.id, entry.id, guest.id, profile)
                : addTeamPlayer(tournament.id, entry.id, profile)
            onChange(updated)
            onClose()
        } catch (err) {
            setError(err.message)
            setSaving(false)
        }
    }

    return <div className={Styles.addForm}>
        {!guest ? <div className={Styles.methods} role='group' aria-label='Add player method'>
            {[['code', 'Player code'], ['manual', 'Without account']].map(([value, title]) => <button key={value} type='button'
                aria-pressed={mode === value} disabled={finding || saving} onClick={() => {setMode(value); setCandidate(null); setError('')}}>{title}</button>)}
        </div> : <p className={Styles.hint}>Link an account to {playerName(guest)}. Their army list and results will be kept.</p>}
        <fieldset className={Styles.fields} disabled={finding || saving}>
            {mode === 'code' ? <>
                <TextField label='Player code' value={code} onChange={event => {setCode(event.target.value); setCandidate(null); setError('')}}/>
                <Button type='secondary' disabled={!code.trim() || finding || saving} onClick={findPlayer}>{finding ? 'Finding player…' : 'Find player'}</Button>
                {candidate ? <div className={Styles.found}>
                    <strong>{compact([candidate.firstname, candidate.lastname]).join(' ')}</strong>
                    <span>{compact([candidate.city, candidate.country]).join(', ')}</span>
                </div> : null}
            </> : <>
                <TextField label='Name' value={firstname} onChange={event => setFirstname(event.target.value)}/>
                <TextField label='Surname' value={lastname} onChange={event => setLastname(event.target.value)}/>
            </>}
        </fieldset>
        {error ? <p role='alert' className={Styles.error}>{error}</p> : null}
        <Button disabled={finding || saving || (mode === 'code' ? !candidate : !firstname.trim() || !lastname.trim())} onClick={add}>
            {saving ? 'Saving…' : guest ? 'Link profile' : 'Add player'}
        </Button>
    </div>
}

const LineupChange = ({tournament, entry, target, mode, onChange, onClose}) => {
    const places = tournament.format === FORMAT.TEAM ? teamLineup(tournament, entry) : []
    const vacancies = filter(places, place => !place.player)
    const reserves = filter(tournament.players, player => entry.playerIds.includes(player.id) && player.reserve)
    const choosePlace = mode === 'activate' && vacancies.length > 0
    const options = mode === 'replace'
        ? map(reserves, player => ({value: player.id, label: playerName(player)}))
        : choosePlace
            ? map(vacancies, place => ({value: place.number, label: `Place ${place.number}${place.roster.roster ? ' · Army list submitted' : ''}`}))
            : map(filter(places, 'player'), place => ({value: place.player.id, label: playerName(place.player)}))
    const [selected, setSelected] = useState(options.length === 1 ? options[0].value : '')
    const [error, setError] = useState('')
    const needsChoice = mode === 'replace' || mode === 'activate'
    const title = mode === 'captain' ? 'Transfer captaincy' : mode === 'reserve' ? 'Move to reserves' : mode === 'replace' ? 'Replace player' : 'Make active'

    const save = () => {
        try {
            let updated
            if (mode === 'captain') updated = transferCaptain(tournament.id, entry.id, target.id)
            else {
                const change = mode === 'reserve' ? {outgoingId: target.id}
                    : mode === 'replace' ? {outgoingId: target.id, incomingId: selected}
                        : choosePlace ? {incomingId: target.id, slotNumber: selected}
                            : {outgoingId: selected, incomingId: target.id}
                updated = changeTeamLineup(tournament.id, entry.id, change)
            }
            onChange(updated)
            onClose()
        } catch (err) {
            setError(err.message)
        }
    }

    return <div className={Styles.addForm}>
        <p className={Styles.hint}>{mode === 'captain'
            ? `Make ${playerName(target)} captain? The current captain will give up captain permissions.`
            : mode === 'reserve'
                ? `${playerName(target)} will move to the reserves. Their army list will stay with the team for the next player taking this place.`
                : mode === 'replace'
                    ? `${playerName(target)} will move to the reserves. The selected player will take their place and army list.`
                    : choosePlace
                        ? `${playerName(target)} will take an open place and use its army list, if one has already been submitted.`
                        : `Choose who ${playerName(target)} will replace. They will use that player’s army list; the outgoing player will move to the reserves.`}</p>
        {needsChoice ? <SelectField label={mode === 'replace' ? 'Reserve player' : choosePlace ? 'Open place' : 'Active player'}
            options={options} value={selected} onChange={setSelected}/> : null}
        {mode !== 'captain' ? <p className={Styles.hint}>Played games and personal results stay with the players who earned them.</p> : null}
        {error ? <p role='alert' className={Styles.error}>{error}</p> : null}
        <Button disabled={needsChoice && !selected} onClick={save}>{title}</Button>
    </div>
}

const TeamPlayers = ({tournament, entry, onChange}) => {
    const navigate = useNavigate()
    const [adding, setAdding] = useState(false)
    const [linking, setLinking] = useState(null)
    const [removing, setRemoving] = useState(null)
    const [actionPlayer, setActionPlayer] = useState(null)
    const [lineupChange, setLineupChange] = useState(null)
    const [error, setError] = useState('')
    const members = filter(tournament.players, player => entry.playerIds.includes(player.id))
    const team = tournament.format === FORMAT.TEAM
    const primary = team ? compact(map(teamLineup(tournament, entry), 'player')) : members
    const reserves = filter(members, 'reserve')
    const canManage = canManageEntry(tournament, entry, MOCK_USER_ID)
    const [rosterIssuesExpanded, setRosterIssuesExpanded] = useState(false)
    const validation = !tournament.round && (canManage || some(members, {userId: MOCK_USER_ID})) ? teamRosterValidation(tournament, entry, require('../utilities/db').data) : null
    const viewRoster = player => {
        setActionPlayer(null)
        navigate('/tournaments/roster', {state: {title: playerName(player), tournamentId: tournament.id, playerId: player.id}})
    }
    const additionError = playerAdditionError(tournament, entry)

    const openLineupChange = mode => {
        setLineupChange({mode, player: actionPlayer})
        setActionPlayer(null)
    }

    const remove = () => {
        try {
            onChange(removeTeamPlayer(tournament.id, entry.id, removing.id))
            setRemoving(null)
            setError('')
        } catch (err) {
            setError(err.message)
        }
    }

    const renderPlayer = player => <div key={player.id} className={Styles.member}>
        <div className={Styles.memberName}>
            <span>{playerName(player)}</span>
            {player.id === entry.captainId || !player.userId ? <span className={Styles.hint}>
                {compact([player.id === entry.captainId && 'Captain', !player.userId && 'Without account']).join(' · ')}
            </span> : null}
        </div>
        <div className={Styles.memberActions}>
            {((canManage && (team || !player.userId || player.id !== entry.captainId)) || canViewRoster(tournament, player, MOCK_USER_ID) || canSubmitRoster(tournament, player, MOCK_USER_ID) || canViewValidationPhotos(tournament, player, MOCK_USER_ID)) ? <button type='button'
                className={Styles.playerActionsButton} aria-label={`Actions for ${playerName(player)}`} aria-haspopup='dialog'
                aria-expanded={actionPlayer?.id === player.id} onClick={() => setActionPlayer(player)}>
                <svg width='22' height='22' viewBox='0 0 24 24' fill='currentColor' aria-hidden='true'>
                    <circle cx='12' cy='5' r='2'/><circle cx='12' cy='12' r='2'/><circle cx='12' cy='19' r='2'/>
                </svg>
            </button> : null}
        </div>
    </div>

    return <div className={Styles.players}>
        {validation ? <ListStatus
            className={Styles.rosterValidation}
            errors={map(validation.issues, issue => issue.message)}
            warnings={!validation.complete ? [`Submitted army lists: ${validation.submitted} / ${validation.expected}. Only submitted lists have been checked.`] : []}
            title={validation.issues.length ? 'Team army lists need attention' : validation.complete ? 'Team army lists are ready' : 'Team army lists are incomplete'}
            expanded={rosterIssuesExpanded}
            onToggle={() => setRosterIssuesExpanded(value => !value)}
            renderIssueContent={message => {
                const issue = validation.issues.find(item => item.message === message)
                return <>{message}{map(issue?.playerIds, id => {
                    const player = members.find(member => member.id === id)
                    return canViewRoster(tournament, player, MOCK_USER_ID)
                        ? <button key={id} className={Styles.rosterLink} onClick={() => viewRoster(player)}>{playerName(player)}</button>
                        : <span key={id}> {playerName(player)}</span>
                })}</>
            }}
        /> : null}
        {team ? <h4 className={Styles.rosterHeading}>Active players</h4> : null}
        {map(primary, renderPlayer)}
        <p className={Styles.count}>{primary.length} / {team ? tournament.teamSize : 2} players</p>
        {reserves.length ? <>
            <h4 className={Styles.rosterHeading}>Reserves</h4>
            {map(reserves, renderPlayer)}
        </> : null}
        {canManage ? <>
            <Button type='secondary' className={Styles.addButton} disabled={Boolean(additionError)} onClick={() => setAdding(true)}>Add player</Button>
            {additionError ? <p className={Styles.hint}>{additionError}</p> : null}
        </> : null}
        {adding || linking ? <Modal visible title={linking ? 'Link player profile' : 'Add player'} onClose={() => {setAdding(false); setLinking(null)}}
            Content={() => <AddPlayer tournament={tournament} entry={entry} guest={linking} onChange={onChange}
                onClose={() => {setAdding(false); setLinking(null)}}/>}/> : null}
        {actionPlayer ? <Modal visible title={playerName(actionPlayer)} onClose={() => setActionPlayer(null)} Content={() => <div className={Styles.playerActionsMenu}>
            {(canViewRoster(tournament, actionPlayer, MOCK_USER_ID) || canSubmitRoster(tournament, actionPlayer, MOCK_USER_ID)) ? <Button type='secondary' onClick={() => viewRoster(actionPlayer)}>Army list</Button> : null}
            {canViewValidationPhotos(tournament, actionPlayer, MOCK_USER_ID) ? <Button type='secondary' onClick={() => {setActionPlayer(null); navigate('/tournaments/army-photos', {state: {title: playerName(actionPlayer), tournamentId: tournament.id, playerId: actionPlayer.id}})}}>Army photo validation</Button> : null}
            {canManage && !actionPlayer.userId ? <Button type='secondary' onClick={() => {setLinking(actionPlayer); setActionPlayer(null)}}>Link profile</Button> : null}
            {canManage && actionPlayer.userId && actionPlayer.id !== entry.captainId ? <Button type='secondary' onClick={() => openLineupChange('captain')}>Make captain</Button> : null}
            {canManage && team && actionPlayer.reserve ? <Button type='secondary' onClick={() => openLineupChange('activate')}>Make active</Button> : null}
            {canManage && team && !actionPlayer.reserve ? <>
                <Button type='secondary' disabled={!reserves.length} onClick={() => openLineupChange('replace')}>Replace with reserve</Button>
                <Button type='secondary' onClick={() => openLineupChange('reserve')}>Move to reserves</Button>
            </> : null}
            {canManage && canDrop(tournament) && actionPlayer.id !== entry.captainId ? <Button type='danger'
                onClick={() => {setRemoving(actionPlayer); setActionPlayer(null); setError('')}}>Remove player</Button> : null}
        </div>}/> : null}
        {lineupChange ? <Modal visible title={playerName(lineupChange.player)} onClose={() => setLineupChange(null)}
            Content={() => <LineupChange tournament={tournament} entry={entry} target={lineupChange.player} mode={lineupChange.mode}
                onChange={onChange} onClose={() => setLineupChange(null)}/>}/> : null}
        {removing ? <Modal visible title='Remove player' onClose={() => setRemoving(null)} Content={() => <>
            <p>Remove {playerName(removing)} from this {team ? 'team' : 'pair'}?</p>
            {error ? <p role='alert' className={Styles.error}>{error}</p> : null}
            <ModalActions>
                <ModalButton onClick={() => setRemoving(null)}>Keep player</ModalButton>
                <ModalButton type='danger' onClick={remove}>Remove player</ModalButton>
            </ModalActions>
        </>}/> : null}
    </div>
}

export default TeamPlayers
