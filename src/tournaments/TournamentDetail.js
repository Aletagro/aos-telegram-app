import React, {useEffect, useState} from 'react'
import {useNavigate} from 'react-router-dom'
import map from 'lodash/map'
import {STATUS, FORMAT, isOrganizer} from './model'
import {MOCK_USER_ID} from './mockData'
import {dayLabel} from './schedule'
import {formatTimeZone} from './timeZones'
import {tournamentMenu, tournamentStatusLabel} from './tournamentMenu'
import {getTimerState} from './roundTimer'
import {useTab} from '../navigation/TabContext'
import Modal from '../components/Modal'
import {ModalActions, ModalButton} from '../components/ModalActions'
import {deleteDraft, registerSolo, dropRegistration} from './repository'
import {main} from '../utilities/appState'
import {canDrop, myRegistration, isWaiting, registrationIsOpen} from './registration'
import defaultLogo from './defaultLogo.svg'
import Styles from './TournamentDetail.module.css'

const RoundStatus = ({tournament}) => {
    const {active} = useTab()
    const [, tick] = useState(0)
    const running = tournament.eventType !== 'online' && tournament.status === STATUS.RUNNING && tournament.isRoundActive
    useEffect(() => {
        if (!active || !running || !tournament.roundEndsAt) return
        const id = setInterval(() => tick(value => value + 1), 1000)
        return () => clearInterval(id)
    }, [active, running, tournament.roundEndsAt])
    const timer = getTimerState({endsAt: tournament.roundEndsAt, offset: tournament.clockOffset, isRoundActive: running})
    const online = tournament.eventType === 'online'
    const label = online || timer.status === 'off'
        ? tournamentStatusLabel(tournament)
        : `Round ${tournament.round} · ${timer.status === 'over' ? 'Time is up' : timer.text}`
    return <span className={`${Styles.status} ${!online && timer.status === 'critical' ? Styles.critical : ''}`}>
        {label}
    </span>
}

// Структура и оформление групп перенесены из MainMenu турнирного приложения.
const TournamentDetail = ({tournament: initialTournament}) => {
    const [tournament, setTournament] = useState(initialTournament)
    const {resetStack} = useTab()
    const [deleteOpen, setDeleteOpen] = useState(false)
    const [dropOpen, setDropOpen] = useState(false)
    const [error, setError] = useState('')
    const navigate = useNavigate()
    const [failedLogo, setFailedLogo] = useState(false)
    if (!tournament) return <div id='column' className='Chapter'>Tournament not found</div>
    const organizer = isOrganizer(tournament, MOCK_USER_ID)
    const participant = tournament.participantUserIds.includes(MOCK_USER_ID)
    const draft = tournament.status === STATUS.DRAFT
    const online = tournament.eventType === 'online'
    const ended = tournament.status === STATUS.FINISHED || tournament.status === STATUS.CANCELLED
    const format = tournament.format === FORMAT.TEAM ? `Teams of ${tournament.teamSize}` : tournament.format === FORMAT.DOUBLES ? 'Doubles' : 'Singles'
    const dates = tournament.startDate ? `${dayLabel(tournament.startDate)}${tournament.endDate && tournament.endDate !== tournament.startDate ? ` – ${dayLabel(tournament.endDate)}` : ''}` : 'Date to be announced'
    const zone = online && tournament.timeZone ? formatTimeZone(tournament.timeZone, tournament.startDate ? new Date(`${tournament.startDate}T12:00:00Z`) : undefined) : ''
    const showDeadline = online && tournament.status === STATUS.RUNNING && tournament.isRoundActive && tournament.roundEndsAt
    const register = !participant && registrationIsOpen(tournament)
    const {player, entry} = myRegistration(tournament, MOCK_USER_ID)
    const paired = tournament.format !== FORMAT.SOLO
    const captain = entry && entry.captainId === player?.id
    const dropLabel = !paired ? 'Drop from tournament' : captain ? tournament.format === FORMAT.TEAM ? 'Drop team' : 'Drop pair' : tournament.format === FORMAT.TEAM ? 'Leave team' : 'Leave pair'

    const registerForTournament = () => {
        setError('')
        if (!paired) {
            try {
                setTournament(registerSolo(tournament.id, main.user))
            } catch (err) {
                setError(err.message)
            }
            return
        }
        navigate('/tournaments/registration', {
            state: {title: paired ? tournament.format === FORMAT.TEAM ? 'Register a team' : 'Register a pair' : 'Registration', tournamentId: tournament.id}
        })
    }

    const removeDraft = () => {
        try {
            deleteDraft(tournament.id)
            resetStack()
        } catch (err) {
            setError(err.message)
            setDeleteOpen(false)
        }
    }

    const drop = () => {
        try {
            setTournament(dropRegistration(tournament.id))
            setDropOpen(false)
            setError('')
        } catch (err) {
            setError(err.message)
            setDropOpen(false)
        }
    }

    const renderItem = item => <button key={item.title} type='button' disabled={!item.to}
        className={`${Styles.row} ${item.primary ? Styles.primary : ''} ${item.danger ? Styles.danger : ''}`}
        onClick={() => navigate(`/${item.to}`, {state: {title: item.title, ...item.state}})}>
        <span className={Styles.body}>
            <span className={Styles.title}>{item.title}</span>
            {item.hint ? <span className={Styles.hint}>{item.hint}</span> : null}
            {item.hidden ? <span className={Styles.hidden}>Hidden from players</span> : null}
        </span>
        <span className={Styles.chevron} aria-hidden='true'/>
    </button>

    return <div id='column' className={`Chapter ${Styles.page}`}>
        <header className={Styles.hero}>
            <img className={`${Styles.image} ${draft ? Styles.draft : ''}`} src={!failedLogo && tournament.logoUrl ? tournament.logoUrl : defaultLogo}
                alt='' onError={() => setFailedLogo(true)}/>
            <div className={Styles.shade}/>
            {organizer ? <span className={Styles.organizer}>Organizer</span> : null}
            <div className={Styles.heroText}>
                <RoundStatus tournament={tournament}/>
                <h1>{tournament.name || 'Untitled tournament'}</h1>
                <p>{dates}</p>
                <p>{format} · {online ? 'Online' : tournament.location.city || 'Location to be announced'}</p>
            </div>
        </header>
        {online ? zone && <p className={Styles.location}>{zone}</p> : tournament.location.address ? <p className={Styles.location}>
            {tournament.location.name ? `${tournament.location.name} · ` : ''}{tournament.location.address}
        </p> : null}
        {showDeadline ? <p className={Styles.notice}>Round deadline: {new Intl.DateTimeFormat('en-GB', {
            dateStyle: 'medium', timeStyle: 'short', timeZone: tournament.timeZone
        }).format(new Date(tournament.roundEndsAt))}{zone ? ` · ${zone}` : ''}</p> : null}
        {register ? <button type='button' className={`${Styles.row} ${Styles.primary}`} onClick={registerForTournament}>
            <span className={Styles.body}><span className={Styles.title}>{tournament.format === FORMAT.SOLO ? 'Register for tournament' : tournament.format === FORMAT.TEAM ? 'Register a team' : 'Register a pair'}</span></span>
            <span className={Styles.chevron} aria-hidden='true'/>
        </button> : null}
        {participant && !draft && !ended && isWaiting(tournament, MOCK_USER_ID) ? <p className={Styles.notice}>
            You are on the waiting list. You will move into the main list when a place becomes available.
        </p> : null}
        {error ? <p className={Styles.error} role='alert'>{error}</p> : null}
        {map(tournamentMenu(tournament, MOCK_USER_ID), section => <section key={section.title} className={Styles.section}>
            <h2 className={Styles.sectionTitle}><span>{section.title}</span></h2>
            {map(section.items, renderItem)}
        </section>)}
        {draft && tournament.creatorId === MOCK_USER_ID ? <button type='button' className={Styles.dropButton} onClick={() => setDeleteOpen(true)}>Delete draft</button> : null}
        {deleteOpen ? <Modal visible title='Delete draft?' onClose={() => setDeleteOpen(false)} Content={() => <>
            <p>This will permanently delete the tournament draft and its saved settings.</p>
            <ModalActions>
                <ModalButton onClick={() => setDeleteOpen(false)}>Keep draft</ModalButton>
                <ModalButton type='danger' onClick={removeDraft}>Delete draft</ModalButton>
            </ModalActions>
        </>}/> : null}
        {participant && canDrop(tournament) ? <button type='button' className={Styles.dropButton} onClick={() => setDropOpen(true)}>{dropLabel}</button> : null}
        {dropOpen ? <Modal visible title={dropLabel} onClose={() => setDropOpen(false)} Content={() => <>
            <p>{paired ? captain ? 'The entire entry and its players will be removed from this tournament.' : 'You will leave this entry. The other players will remain registered.' : 'Your entry will be removed from this tournament.'} You can register again while registration is open.</p>
            <ModalActions>
                <ModalButton onClick={() => setDropOpen(false)}>Keep registration</ModalButton>
                <ModalButton type='danger' onClick={drop}>{dropLabel}</ModalButton>
            </ModalActions>
        </>}/> : null}
    </div>
}

export default TournamentDetail
