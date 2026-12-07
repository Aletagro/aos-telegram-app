import React, {useLayoutEffect, useRef, useState} from 'react'
import {useNavigate} from 'react-router-dom'
import find from 'lodash/find'
import map from 'lodash/map'
import {toast} from 'react-toastify'
import Constants from '../Constants'
import {useTab} from '../navigation/TabContext'
import Button from '../components/Button'
import MenuRow from '../components/MenuRow'
import Modal from '../components/Modal'
import ToggleRow from '../components/ToggleRow'
import {ModalActions, ModalButton} from '../components/ModalActions'
import Section from '../components/Section'
import PlayerHero from '../components/PlayerHero'
import PlayerResults from '../components/PlayerResults'
import PlayerGames from '../components/PlayerGames'
import PlayerBadges from '../components/PlayerBadges'
import PlayerShareCard from '../components/PlayerShareCard'
import {FORMAT, STATUS, isOrganizer} from './model'
import {MOCK_USER_ID} from './mockData'
import {canViewParticipants, participantName, entryStatus} from './participantUtils'
import {ownsRoster, canViewRoster, rosterSettings} from './rosterPolicy'
import {canViewValidationPhotos} from './photoValidation'
import {canDrop} from './registration'
import {TournamentRoster} from './TournamentRosters'
import {TournamentPlayerPhotos} from './TournamentPhotos'
import {buildPlayerCard} from './playerCard'
import {usePlayerShare} from './usePlayerShare'
import {linkSoloPlayer, removeTeamPlayer, updateTournamentPlayer, updateTournamentEntry, queuePlayerMessage} from './repository'
import EntryActions from './EntryActions'
import AddPlayer from './AddPlayer'
import defaultLogo from './defaultLogo.svg'
import CardStyles from '../components/styles/PlayerCard.module.css'
import Styles from './TournamentPlayer.module.css'

const TournamentPlayer = ({tournament, playerId, entryId}) => {
    const entry = find(tournament?.entries, {id: entryId})
    const player = find(tournament?.players, {id: playerId || entry?.playerIds[0]})
    if (!player || !(canViewParticipants(tournament) || ownsRoster(tournament, player, MOCK_USER_ID))) return <div id='column' className='Chapter'>Player not available.</div>
    return <PlayerDetails key={`${tournament.id}:${player.id}`} initial={tournament} playerId={player.id}/>
}

const PlayerDetails = ({initial, playerId}) => {
    const [tournament, setTournament] = useState(initial)
    const {ui, setHeaderAction} = useTab()
    const viewKey = `${tournament.id}:${playerId}`
    const [tab, setTab] = useState(ui.playerViews?.[viewKey] || 'overview')
    const [linking, setLinking] = useState(false)
    const [pending, setPending] = useState(null)
    const [message, setMessage] = useState('')
    const [error, setError] = useState('')
    const navigate = useNavigate()
    const player = find(tournament.players, {id: playerId})
    const entry = find(tournament.entries, item => item.playerIds.includes(playerId))
    const solo = tournament.format === FORMAT.SOLO
    const organizer = isOrganizer(tournament, MOCK_USER_ID)
    const finished = tournament.status === STATUS.FINISHED
    const card = {...buildPlayerCard(tournament, playerId), fallbackImage: tournament.logoUrl || defaultLogo}
    const {shareRef, prepare, building, readyModal} = usePlayerShare(card, finished, tournament.name)
    const shareAllowed = card.standingsVisible && canViewRoster(tournament, player, MOCK_USER_ID)
    const shareAction = useRef(prepare)
    shareAction.current = prepare
    useLayoutEffect(() => {
        if (!setHeaderAction) return
        setHeaderAction(shareAllowed ? {owner: viewKey, type: 'player-share', disabled: building, onClick: () => shareAction.current()} : null)
        return () => setHeaderAction(current => current?.owner === viewKey ? null : current)
    }, [setHeaderAction, viewKey, shareAllowed, building])
    const participation = [
        entry && entryStatus(tournament, entry) === 'Waiting list' ? 'Waiting list' : '',
        entry?.active === false ? `Inactive ${solo ? 'player' : tournament.format === FORMAT.TEAM ? 'team' : 'pair'}` : player.active === false ? 'Inactive player' : '',
        player.reserve ? 'Reserve' : '', entry?.captainId === playerId ? 'Captain' : '', !player.userId ? 'Without account' : ''
    ].filter(Boolean).join(' · ')

    const tabs = [{key: 'overview', title: 'Overview'}, {key: 'roster', title: 'Army list'}, ...(organizer ? [{key: 'organizer', title: 'Organizer'}] : [])]
    const currentTab = tabs.some(item => item.key === tab) ? tab : 'overview'
    const changeTab = value => {
        ui.playerViews = {...ui.playerViews, [viewKey]: value}
        setTab(value)
    }
    const confirm = () => {
        setError('')
        try {
            if (pending === 'remove') {
                removeTeamPlayer(tournament.id, entry.id, playerId)
                navigate(-1)
            } else setTournament(updateTournamentPlayer(tournament.id, playerId, {active: player.active === false}))
            setPending(null)
        } catch (err) {setError(err.message)}
    }
    const pay = () => {
        setError('')
        try {setTournament(updateTournamentEntry(tournament.id, entry.id, {paid: !entry.paid}))} catch (err) {setError(err.message)}
    }
    const sendMessage = () => {
        setError('')
        try {
            setTournament(queuePlayerMessage(tournament.id, playerId, message))
            setMessage('')
            toast.success('Message queued', {...Constants.toastParams, containerId: 'tournament-rosters'})
        } catch (err) {setError(err.message)}
    }
    const openPlayer = opponent => () => navigate('/tournaments/player', {state: {title: participantName(opponent), tournamentId: tournament.id, playerId: opponent.id}})
    const openTeam = () => navigate('/tournaments/participant', {state: {title: entry.name, tournamentId: tournament.id, entryId: entry.id}})
    return <div id='column' className='Chapter'>
        <div className={CardStyles.tabs} role='tablist' aria-label='Player details'>
            {map(tabs, item => <button key={item.key} type='button' role='tab' aria-selected={currentTab === item.key} className={`${CardStyles.tab} ${currentTab === item.key ? CardStyles.tabActive : ''}`} onClick={() => changeTab(item.key)}>{item.title}</button>)}
        </div>
        {currentTab === 'overview' ? <>
            <PlayerHero card={card} isFinished={finished}/>
            {participation ? <p className={Styles.status}>{participation}</p> : null}
            {!solo && entry ? <MenuRow title={entry.name} text={tournament.format === FORMAT.TEAM ? 'View team' : 'View pair'} navigateTo='tournaments/participant' state={{title: entry.name, tournamentId: tournament.id, entryId: entry.id}}/> : null}
            {card.standingsVisible ? <>
                <PlayerResults card={card}/>
                {card.badgesVisible ? <PlayerBadges badges={card.badges}/> : null}
                <PlayerGames rounds={card.rounds} onOpenPlayer={openPlayer}/>
            </> : <p className={Styles.hint}>Tournament standings are hidden.</p>}
            {canViewValidationPhotos(tournament, player, MOCK_USER_ID) && !organizer ? <MenuRow title='Army photo validation' navigateTo='tournaments/army-photos' state={{title: participantName(player), tournamentId: tournament.id, playerId}}/> : null}
        </> : null}
        {currentTab === 'roster' ? <>
            <TournamentRoster key={`${playerId}:${player.rosterUpdatedAt || ''}`} tournament={tournament} playerId={playerId} embedded onChange={setTournament}/>
            {canViewRoster(tournament, player, MOCK_USER_ID) ? <Button className={Styles.fullButton} type='secondary' onClick={() => {
                const roster = JSON.parse(player.roster)
                navigate('/army', {state: {title: roster.allegiance, allegianceId: roster.allegianceId}})
            }}>Army rules</Button> : null}
        </> : null}
        {currentTab === 'organizer' && organizer ? <>
            {rosterSettings(tournament).photoValidation ? <TournamentPlayerPhotos key={playerId} tournament={tournament} playerId={playerId} embedded onChange={setTournament}/> : null}
            {solo && entry ? <EntryActions tournament={tournament} entry={entry} onChange={setTournament}/> : <Section title='Tournament participation'>
                <ToggleRow label='Player active' checked={player.active !== false} onChange={() => {setError(''); setPending('active')}}/>
                {entry ? <>
                    <ToggleRow label='Entry fee paid' hint='Applies to the whole team or pair.' checked={Boolean(entry.paid)} onChange={pay}/>
                    <Button className={Styles.fullButton} type='secondary' onClick={openTeam}>Manage {tournament.format === FORMAT.TEAM ? 'team' : 'pair'}</Button>
                    {canDrop(tournament) && entry.captainId !== playerId ? <Button className={Styles.fullButton} type='danger' onClick={() => {setError(''); setPending('remove')}}>Drop player</Button> : null}
                </> : null}
            </Section>}
            {!player.userId ? <Section title='Player account'><Button className={Styles.fullButton} type='secondary' onClick={() => setLinking(true)}>Link profile</Button></Section> : null}
            <Section title='Message player'>
                {!player.userId ? <p className={Styles.hint}>Link a profile to send messages to this player.</p> : <div className={Styles.message}>
                    <textarea aria-label='Message' placeholder='Message' value={message} onChange={event => setMessage(event.target.value)}/>
                    <Button disabled={!message.trim()} onClick={sendMessage}>Send message</Button>
                </div>}
            </Section>
            {error && !pending ? <p role='alert' className={Styles.error}>{error}</p> : null}
        </> : null}
        {card.standingsVisible && canViewRoster(tournament, player, MOCK_USER_ID) ? <PlayerShareCard ref={shareRef} card={card} isFinished={finished} tournamentName={tournament.name}/> : null}
        {readyModal}
        {linking ? <Modal visible title='Link profile' onClose={() => setLinking(false)} Content={() => <AddPlayer tournament={tournament} entry={solo ? undefined : entry} guest={player}
            onSubmit={solo ? profile => linkSoloPlayer(tournament.id, playerId, profile) : undefined} onChange={setTournament} onClose={() => setLinking(false)}/>}/> : null}
        {pending ? <Modal visible title={pending === 'remove' ? 'Drop player?' : player.active === false ? 'Make player active?' : 'Make player inactive?'} onClose={() => setPending(null)} Content={() => <>
            <p>{pending === 'remove' ? 'This player will be dropped from the team.' : 'Army lists and game history will be kept.'}</p>
            {error ? <p className={Styles.error} role='alert'>{error}</p> : null}
            <ModalActions><ModalButton onClick={() => setPending(null)}>Cancel</ModalButton><ModalButton type={pending === 'remove' ? 'danger' : 'primary'} onClick={confirm}>Confirm</ModalButton></ModalActions>
        </>}/> : null}
    </div>
}

export default TournamentPlayer
