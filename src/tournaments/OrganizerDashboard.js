import React, {useEffect, useMemo, useState} from 'react'
import map from 'lodash/map'
import filter from 'lodash/filter'
import flatMap from 'lodash/flatMap'
import {toast, ToastContainer} from 'react-toastify'
import Constants from '../Constants'
import {useTab} from '../navigation/TabContext'
import Section from '../components/Section'
import ToggleRow from '../components/ToggleRow'
import MenuRow from '../components/MenuRow'
import Button from '../components/Button'
import Modal from '../components/Modal'
import {ModalActions, ModalButton} from '../components/ModalActions'
import {MOCK_USER_ID} from './mockData'
import {FORMAT, STATUS, isOrganizer} from './model'
import {getTournament, updateOrganizerSettings, queueTournamentMessage} from './repository'
import {entryStatus} from './participantUtils'
import {rosterDeadlinePassed, rosterSettings} from './rosterPolicy'
import {acceptedChallenges} from './challengeRules'
import {organizerControls, announcementRecipients} from './organizerSettings'
import {canPrepareTournament, tournamentPreparation} from './preparation'
import {tournamentStatusLabel} from './tournamentMenu'
import RostersDownload from './RostersDownload'
import Styles from './OrganizerDashboard.module.css'

const OrganizerDashboard = ({tournament: initial}) => {
    const {active, ui} = useTab()
    const [tournament, setTournament] = useState(initial)
    const [message, setMessage] = useState(ui.organizerMessages?.[initial?.id] || '')
    const [pending, setPending] = useState(null)
    const [error, setError] = useState('')
    useEffect(() => {
        if (active && initial) setTournament(getTournament(initial.id))
    }, [active, initial])
    const preparation = useMemo(() => tournament && isOrganizer(tournament, MOCK_USER_ID) && canPrepareTournament(tournament)
        ? tournamentPreparation(tournament) : null, [tournament])
    if (!tournament || !isOrganizer(tournament, MOCK_USER_ID)) return <div className='Chapter'>Only organizers can access this dashboard.</div>
    if (tournament.status === STATUS.DRAFT) return <div className='Chapter'>Save the tournament to open the organizer dashboard.</div>
    const settings = rosterSettings(tournament)
    const controls = organizerControls(tournament)
    const mainEntries = filter(tournament.entries, entry => entryStatus(tournament, entry) === 'Main list')
    const waiting = filter(tournament.entries, entry => entryStatus(tournament, entry) === 'Waiting list')
    const players = flatMap(mainEntries, entry => filter(tournament.players, player =>
        entry.playerIds.includes(player.id) && player.active !== false && !player.reserve))
    const submitted = filter(players, player => player.roster).length
    const photoReview = filter(players, player => player.validation_photo_path?.length && !player.paint_checked).length
    const recipients = announcementRecipients(tournament)
    const state = {tournamentId: tournament.id}
    const entryLabel = tournament.format === FORMAT.SOLO ? 'Players' : tournament.format === FORMAT.TEAM ? 'Teams' : 'Pairs'
    const ended = [STATUS.FINISHED, STATUS.CANCELLED].includes(tournament.status)
    const rememberMessage = value => {
        setMessage(value)
        ui.organizerMessages = {...ui.organizerMessages, [tournament.id]: value}
    }
    const update = (field, value) => {
        setError('')
        try {
            setTournament(updateOrganizerSettings(tournament.id, {[field]: value}))
        } catch (err) {setError(err.message)}
    }
    const confirm = () => {
        setError('')
        try {
            if (pending.type === 'message') {
                const updated = queueTournamentMessage(tournament.id, message)
                setTournament(updated)
                rememberMessage('')
                toast.success('Message queued', {...Constants.toastParams, containerId: 'tournament-organizer'})
            } else setTournament(updateOrganizerSettings(tournament.id, {[pending.field]: pending.value}))
            setPending(null)
        } catch (err) {setError(err.message)}
    }
    const renderControl = control => <ToggleRow key={control.field}
        label={control.label} hint={control.hint} checked={control.checked} disabled={control.disabled}
        onChange={() => {
            setError('')
            // Перед публикацией ростеров подтверждаем, что они станут доступны всем игрокам.
            if (control.field === 'isRostersShow' && !control.checked) setPending({type: 'publish', field: control.field, value: true})
            else update(control.field, !control.checked)
        }}/>
    return <div id='column' className='Chapter'>
        <div className={Styles.overview}>
            <h2>{tournament.name}</h2>
            <p className={Styles.status}>{tournamentStatusLabel(tournament)}</p>
            <div className={Styles.stats}>
                <div><strong>{mainEntries.length} / {settings.entryLimit}</strong><span>{entryLabel}</span></div>
                <div><strong>{waiting.length}</strong><span>Waiting list</span></div>
                <div><strong>{submitted} / {players.length}</strong><span>Army lists</span></div>
            </div>
        </div>
        {error && !pending ? <p className={Styles.error} role='alert'>{error}</p> : null}
        {preparation ? <Section title='Prepare for start Tournament' tone={!preparation.approved && preparation.errors.length ? 'danger' : undefined}>
            <div className={`${Styles.links} ${!preparation.approved && preparation.errors.length ? Styles.preparationAlert : ''}`}>
                <MenuRow title='Review preparation' text={preparation.approved ? 'Approved by organizer' : `${preparation.errors.length} errors · ${preparation.warnings.length} warnings`}
                    navigateTo='tournaments/preparation' state={{...state, title: 'Tournament preparation'}}/>
            </div>
        </Section> : null}
        {preparation || tournament.rounds?.[1] ? <Section title='Round 1 pairings'>
            <div className={Styles.links}>
                <MenuRow title={tournament.rounds?.[1] ? 'Manage round 1' : 'Prepare pairings'} text={tournament.rounds?.[1] ? tournament.isRoundActive ? 'In progress' : 'Pairings published' : preparation?.approved ? 'Preparation approved' : 'Review preparation before generating pairings'}
                    navigateTo='tournaments/pairings' state={{...state, title: 'Round 1 pairings'}}/>
            </div>
        </Section> : null}
        <Section title='Registration and submissions'>
            {map(filter(controls, {group: 'registration'}), renderControl)}
            {tournament.rostersBeingAccepted && rosterDeadlinePassed(tournament) ? <p className={Styles.hint}>The submission deadline has passed. Army lists are still being accepted.</p> : null}
            {ended ? <p className={Styles.hint}>This tournament has ended. Settings are read-only.</p> : null}
        </Section>
        <Section title='What players can see'>
            {map(filter(controls, {group: 'visibility'}), renderControl)}
        </Section>
        <Section title='Manage tournament'>
            <div className={Styles.links}>
                <MenuRow title='Players' text={`${mainEntries.length} on the main list · ${waiting.length} waiting`} navigateTo='tournaments/participants' state={state}/>
                <MenuRow title='Army lists' text={`${submitted} / ${players.length} submitted`} navigateTo='tournaments/rosters' state={state}/>
                {settings.photoValidation ? <MenuRow title='Army photo validation' text={`${photoReview} awaiting review`} navigateTo='tournaments/photo-validation' state={state}/> : null}
                {settings.challenges ? <MenuRow title='First-round challenges' text={`${acceptedChallenges(tournament).length} accepted`} navigateTo='tournaments/challenges' state={state}/> : null}
                <MenuRow title='Reglament' navigateTo='tournaments/reglament' state={state}/>
            </div>
        </Section>
        <Section title='Message players'>
            <div className={Styles.message}>
                <textarea aria-label='Message to players' placeholder='Message to players' value={message} onChange={event => rememberMessage(event.target.value)}/>
                <Button disabled={!message.trim() || !recipients.length} onClick={() => {setError(''); setPending({type: 'message'})}}>Send message</Button>
            </div>
        </Section>
        <Section title='Tools'>
            <RostersDownload tournament={tournament} toastOptions={{...Constants.toastParams, containerId: 'tournament-organizer'}} label='Download all army lists (PDF)' className={Styles.download}/>
        </Section>
        {pending ? <Modal visible title={pending.type === 'message' ? `Queue a message for ${recipients.length} players?` : 'Publish army lists?'} onClose={() => {setPending(null); setError('')}} Content={() => <>
            <p className={Styles.confirmText}>{pending.type === 'message' ? message : 'All submitted army lists will become visible to players.'}</p>
            {error ? <p className={Styles.error} role='alert'>{error}</p> : null}
            <ModalActions>
                <ModalButton onClick={() => {setPending(null); setError('')}}>Cancel</ModalButton>
                <ModalButton type='primary' onClick={confirm}>{pending.type === 'message' ? 'Queue message' : 'Publish'}</ModalButton>
            </ModalActions>
        </>}/> : null}
        <ToastContainer containerId='tournament-organizer'/>
    </div>
}

export default OrganizerDashboard
