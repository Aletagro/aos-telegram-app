import React, {useEffect, useState} from 'react'
import {useNavigate} from 'react-router-dom'
import find from 'lodash/find'
import filter from 'lodash/filter'
import map from 'lodash/map'
import some from 'lodash/some'
import {toast, ToastContainer} from 'react-toastify'
import Button from '../components/Button'
import SearchBar from '../components/SearchBar'
import Section from '../components/Section'
import Modal from '../components/Modal'
import {ModalActions, ModalButton} from '../components/ModalActions'
import {useTab} from '../navigation/TabContext'
import Constants from '../Constants'
import {MOCK_USER_ID} from './mockData'
import {FORMAT} from './model'
import {getTournament, updateTournamentChallenge} from './repository'
import {myRegistration} from './registration'
import {canViewRoster} from './rosterPolicy'
import {participantName} from './participantUtils'
import {challengesOpen, challengeController, challengeEntryName, challengeEntryCity,
    availableChallengeEntries, validChallenges, acceptedChallenges, involvesEntry} from './challengeRules'
import Styles from './Challenges.module.css'

const Challenges = ({tournament: initial}) => {
    const {active, ui} = useTab()
    const saved = ui.challengeSearch?.[initial?.id] || {}
    const [tournament, setTournament] = useState(initial)
    const [searching, setSearching] = useState(saved.searching || false)
    const [query, setQuery] = useState(saved.query || '')
    const [pending, setPending] = useState(null)
    const [error, setError] = useState('')
    const navigate = useNavigate()
    useEffect(() => {
        if (active && initial) setTournament(getTournament(initial.id))
    }, [active, initial])
    if (!tournament) return <div className='Chapter'>Tournament not found.</div>
    if (!tournament.settings?.challenges) return <div className='Chapter'>First-round challenges are not enabled for this tournament.</div>
    const open = challengesOpen(tournament)
    const own = challengeController(tournament, MOCK_USER_ID)
    const registration = myRegistration(tournament, MOCK_USER_ID)
    const challenges = validChallenges(tournament)
    const accepted = acceptedChallenges(tournament)
    const ownAccepted = own && find(accepted, challenge => involvesEntry(challenge, own.id))
    const outgoing = own && find(challenges, {fromEntryId: own.id, status: 'pending'})
    const incoming = own ? filter(challenges, {toEntryId: own.id, status: 'pending'}) : []
    const opponents = filter(availableChallengeEntries(tournament, own), entry => {
        const players = filter(tournament.players, player => entry.playerIds.includes(player.id))
        const text = [entry.name, entry.city, ...map(players, player => {
            const army = canViewRoster(tournament, player, MOCK_USER_ID) ? JSON.parse(player.roster_stat || '{}') : {}
            return `${participantName(player)} ${player.city || ''} ${army.allegiance || ''} ${army.grandAlliance || ''}`
        })].join(' ').toLowerCase()
        return text.includes(query.trim().toLowerCase())
    })
    const remember = (key, value) => {
        ui.challengeSearch = {...ui.challengeSearch, [tournament.id]: {...ui.challengeSearch?.[tournament.id], [key]: value}}
        if (key === 'query') setQuery(value)
        else setSearching(value)
    }
    const name = entry => challengeEntryName(tournament, entry)
    const entryFor = id => find(tournament.entries, {id})
    const otherEntry = challenge => entryFor(challenge.fromEntryId === own.id ? challenge.toEntryId : challenge.fromEntryId)
    const ask = (action, id, entry) => {setError(''); setPending({action, id, entry})}
    const close = () => {setPending(null); setError('')}
    const confirm = () => {
        try {
            setTournament(updateTournamentChallenge(tournament.id, pending.action, pending.id))
            const messages = {issue: 'Challenge sent', accept: 'Challenge accepted', decline: 'Challenge declined', cancel: 'Challenge cancelled'}
            toast.success(messages[pending.action], {...Constants.toastParams, containerId: 'tournament-challenges'})
            remember('searching', false)
            close()
        } catch (err) {
            setTournament(getTournament(tournament.id))
            setError(err.message)
        }
    }
    const renderEntry = entry => <button type='button' className={Styles.entry} onClick={() => navigate('/tournaments/participant', {
        state: {title: name(entry), tournamentId: tournament.id, entryId: entry.id}
    })}>
        <strong>{name(entry)}</strong>
        {challengeEntryCity(tournament, entry) ? <span>{challengeEntryCity(tournament, entry)}</span> : null}
    </button>
    const renderRequest = (challenge, received) => <div className={Styles.request} key={challenge.id}>
        {renderEntry(otherEntry(challenge))}
        <div className={Styles.actions}>
            {received ? <>
                <Button size='sm' onClick={() => ask('accept', challenge.id, otherEntry(challenge))}>Accept</Button>
                <Button size='sm' type='secondary' onClick={() => ask('decline', challenge.id, otherEntry(challenge))}>Decline</Button>
            </> : <Button size='sm' type='secondary' onClick={() => ask('cancel', challenge.id, otherEntry(challenge))}>Cancel challenge</Button>}
        </div>
    </div>
    return <div id='column' className={`Chapter ${Styles.page}`}>
        {open ? <p className={Styles.hint}>Accepted challenges set your opponent for round 1. Both sides must agree.</p>
            : <p className={Styles.hint}>First-round challenges are closed.</p>}
        {open && !own && registration.player ? <p className={Styles.hint}>{tournament.format !== FORMAT.SOLO && registration.entry?.captainId !== registration.player.id
            ? 'Only the captain can send and respond to challenges for your team or pair.'
            : 'Challenges are available to active players, teams and pairs on the main list.'}</p> : null}
        {open && ownAccepted ? <Section title='Your challenge'>
            <div className={Styles.request}>
                {renderEntry(otherEntry(ownAccepted))}
                <Button size='sm' type='secondary' onClick={() => ask('cancel', ownAccepted.id, otherEntry(ownAccepted))}>Cancel challenge</Button>
            </div>
        </Section> : null}
        {open && own && !ownAccepted ? <>
            {incoming.length ? <Section title='Incoming challenges'>{map(incoming, challenge => renderRequest(challenge, true))}</Section> : null}
            {outgoing ? <Section title='Your challenge'>
                <div className={Styles.outgoing}>
                    {renderRequest(outgoing, false)}
                    <p className={Styles.hint}>Waiting for your opponent to accept.</p>
                </div>
            </Section>
                : <Section title='Send a challenge'>
                    {searching ? <>
                        <SearchBar type='inline' placeholder={tournament.format === FORMAT.SOLO ? 'Search by player, army or city' : 'Search by team, player or city'} defaultValue={query} onChange={event => remember('query', event.target.value)}/>
                        {opponents.length ? <div className={Styles.searchList}>{map(opponents, entry => <button key={entry.id} type='button' className={Styles.opponent} onClick={() => ask('issue', entry.id, entry)}>
                            <strong>{name(entry)}</strong><span>{challengeEntryCity(tournament, entry)}</span>
                        </button>)}</div> : <p className={Styles.hint}>No available opponents found.</p>}
                    </> : <Button className={Styles.sendButton} onClick={() => remember('searching', true)}>Send a challenge</Button>}
                </Section>}
        </> : null}
        <Section title='Accepted challenges'>
            {accepted.length ? <div className={Styles.matches}>{map(accepted, challenge => <div key={challenge.id} className={`${Styles.match} ${own && involvesEntry(challenge, own.id) ? Styles.ownMatch : ''}`}>
                {renderEntry(entryFor(challenge.fromEntryId))}<span className={Styles.versus}>vs</span>{renderEntry(entryFor(challenge.toEntryId))}
            </div>)}</div> : <p className={Styles.hint}>No accepted challenges yet.</p>}
        </Section>
        {pending ? <Modal visible title={`${{issue: 'Challenge', accept: 'Accept challenge from', decline: 'Decline challenge from', cancel: 'Cancel challenge with'}[pending.action]} ${name(pending.entry)}?`} onClose={close} Content={() => <>
            <p>{pending.action === 'cancel' && some(accepted, {id: pending.id}) ? 'Your round 1 opponent will no longer be fixed by this challenge.' : 'An accepted challenge pairs you together in round 1.'}</p>
            {error ? <p className={Styles.error} role='alert'>{error}</p> : null}
            <ModalActions><ModalButton onClick={close}>Back</ModalButton><ModalButton type={['cancel', 'decline'].includes(pending.action) ? 'danger' : 'primary'} onClick={confirm}>Confirm</ModalButton></ModalActions>
        </>}/> : null}
        <ToastContainer containerId='tournament-challenges'/>
    </div>
}
export default Challenges
