import React, {useEffect, useMemo, useState} from 'react'
import {useNavigate} from 'react-router-dom'
import map from 'lodash/map'
import filter from 'lodash/filter'
import find from 'lodash/find'
import some from 'lodash/some'
import {toast, ToastContainer} from 'react-toastify'
import Constants from '../Constants'
import {useTab} from '../navigation/TabContext'
import Section from '../components/Section'
import Button from '../components/Button'
import SelectField from '../components/SelectField'
import DateField from '../components/DateField'
import Modal from '../components/Modal'
import {ModalActions, ModalButton} from '../components/ModalActions'
import {MOCK_USER_ID} from './mockData'
import {FORMAT, STATUS, isOrganizer} from './model'
import {rosterSettings} from './rosterPolicy'
import {canPrepareTournament, tournamentPreparation} from './preparation'
import {pairingName, pairingCity, sameCity, matchChallenge, missedChallenges, firstRoundBasis,
    pairSelectedEntries, firstRoundMissionOptions, drawFirstRoundMissions, roundMissionCount} from './firstRound'
import {getTournament, createFirstRoundPairings, editFirstRoundPairings, setFirstRoundMissions,
    publishFirstRoundPairings, withdrawFirstRoundPairings, startFirstRound} from './repository'
import {formatTimeZone} from './timeZones'
import Styles from './FirstRoundPairings.module.css'

const database = require('../utilities/db')
const useCurrentTournament = initial => {
    const [tournament, setTournament] = useState(initial)
    const {active} = useTab()
    useEffect(() => {if (active && initial) setTournament(getTournament(initial.id))}, [active, initial])
    return [tournament, setTournament]
}
const dateInZone = (tournament, days = 0) => {
    const parts = new Intl.DateTimeFormat('en-CA', {timeZone: tournament.timeZone || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit'}).formatToParts(new Date(Date.now() + days * 86400000))
    const get = type => find(parts, {type}).value
    return `${get('year')}-${get('month')}-${get('day')}`
}
const MatchList = ({tournament, matches, selected = [], onSelect, focusEntryId}) => {
    const navigate = useNavigate()
    const visible = focusEntryId ? filter(matches, match => match.entryIds.includes(focusEntryId)) : matches
    return <div className={Styles.matches}>
        {map(visible, match => <section key={match.table || 'bye'} className={Styles.match}>
            <div className={Styles.matchHead}>
                <strong>{match.entryIds.length === 1 ? 'Bye' : tournament.format === FORMAT.TEAM ? `Tables ${match.tableStart}–${match.tableEnd}` : `Table ${match.table}`}</strong>
                <div className={Styles.badges}>
                    {matchChallenge(tournament, match) ? <span>Challenge</span> : null}
                    {sameCity(tournament, match) ? <span className={Styles.city}>Same city</span> : null}
                </div>
            </div>
            {map(match.entryIds, entryId => <button key={entryId} type='button'
                aria-pressed={onSelect ? selected.includes(entryId) : undefined}
                className={`${Styles.entrant} ${selected.includes(entryId) ? Styles.selected : ''}`}
                onClick={() => onSelect ? onSelect(entryId) : navigate('/tournaments/participant', {state: {
                    title: pairingName(tournament, entryId), tournamentId: tournament.id, entryId
                }})}>
                <span className={Styles.entrantInfo}><strong>{pairingName(tournament, entryId)}</strong>{pairingCity(tournament, entryId) ? <span>{pairingCity(tournament, entryId)}</span> : null}</span>
                {onSelect ? <span className={Styles.check} aria-hidden='true'>{selected.includes(entryId) ? '✓' : ''}</span> : <span className={Styles.chevron} aria-hidden='true'/>}
            </button>)}
            {match.entryIds.length === 1 ? <p className={Styles.bye}>No opponent this round.</p> : null}
        </section>)}
        {!visible.length ? <p className={Styles.hint}>No pairing is available for this entrant.</p> : null}
    </div>
}
const PublishedMissions = ({tournament, missions}) => {
    const navigate = useNavigate()
    return <Section title='Round 1 missions'>
        <div className={Styles.missions}>
            {map(missions, (id, index) => {
                const mission = find(database.data.rule_container, {id})
                return <button key={`${id}-${index}`} type='button' className={Styles.mission} onClick={() => navigate('/battleplan', {state: {title: mission.title, battleplan: mission}})}>
                    <span>{tournament.format === FORMAT.TEAM ? <small>Games {index * 2 + 1}–{index * 2 + 2}</small> : null}<strong>{mission.title}</strong></span><span className={Styles.chevron} aria-hidden='true'/>
                </button>
            })}
        </div>
    </Section>
}

export const RoundPairings = ({tournament: initial, focusEntryId}) => {
    const [tournament] = useCurrentTournament(initial)
    const navigate = useNavigate()
    const round = tournament?.rounds?.[1]
    if (!round) return <div className='Chapter'>Round 1 pairings have not been published.</div>
    return <div id='column' className='Chapter'>
        <p className={Styles.hint}>{round.startedAt ? 'Round 1 is in progress.' : 'Pairings are published. The organizer has not started round 1 yet.'}</p>
        {focusEntryId ? <Button type='secondary' className={Styles.fullButton} onClick={() => navigate('/tournaments/round', {replace: true, state: {title: 'Round 1', tournamentId: tournament.id}})}>View all pairings</Button> : null}
        <PublishedMissions tournament={tournament} missions={round.missions}/>
        <MatchList tournament={tournament} matches={round.matches} focusEntryId={focusEntryId}/>
        {tournament.format === FORMAT.TEAM ? <p className={Styles.hint}>Captains assign individual matchups within each team match.</p> : null}
    </div>
}

const FirstRoundPairings = ({tournament: initial}) => {
    const [tournament, setTournament] = useCurrentTournament(initial)
    const [selected, setSelected] = useState([])
    const [pending, setPending] = useState(null)
    const [error, setError] = useState('')
    const [endDate, setEndDate] = useState(() => initial ? dateInZone(initial, 7) : '')
    const navigate = useNavigate()
    const preparation = useMemo(() => tournament && isOrganizer(tournament, MOCK_USER_ID) ? tournamentPreparation(tournament) : null, [tournament])
    if (!tournament || !isOrganizer(tournament, MOCK_USER_ID)) return <div className='Chapter'>Only organizers can manage pairings.</div>
    const round = tournament.rounds?.[1]
    if (!round && !canPrepareTournament(tournament)) return <div className='Chapter'>First-round pairings are not available.</div>
    const draft = tournament.firstRoundDraft
    const current = draft && preparation.approved && draft.basis === firstRoundBasis(tournament, preparation)
    const settings = rosterSettings(tournament)
    const missingChallenges = draft ? missedChallenges(tournament, draft.matches) : []
    const options = map(firstRoundMissionOptions(tournament), mission => ({value: mission.id, label: mission.title}))
    const missionsComplete = draft && draft.missions.length === roundMissionCount(tournament) && !some(draft.missions, id => !some(options, {value: id}))
    const update = (operation, message) => {
        setError('')
        try {
            setTournament(operation())
            setSelected([])
            setPending(null)
            if (message) toast.success(message, {...Constants.toastParams, containerId: 'tournament-pairings'})
        } catch (err) {
            setTournament(getTournament(tournament.id))
            setSelected([])
            setPending(null)
            setError(err.message)
        }
    }
    const choose = id => setSelected(values => values.includes(id) ? filter(values, value => value !== id) : values.length < 2 ? [...values, id] : values)
    const pairSelected = () => {
        setError('')
        try {
            const proposed = pairSelectedEntries(tournament, draft.matches, selected)
            const newlyMissed = filter(missedChallenges(tournament, proposed), challenge => !some(missingChallenges, {id: challenge.id}))
            if (newlyMissed.length) setPending({type: 'edit', draftId: draft.id, selected, missed: newlyMissed})
            else update(() => editFirstRoundPairings(tournament.id, draft.id, selected), 'Pairings updated')
        } catch (err) {setError(err.message)}
    }
    const confirm = () => {
        if (pending.type === 'generate') update(() => createFirstRoundPairings(tournament.id), 'Pairings generated')
        if (pending.type === 'edit') update(() => editFirstRoundPairings(tournament.id, pending.draftId, pending.selected), 'Pairings updated')
        if (pending.type === 'publish') update(() => publishFirstRoundPairings(tournament.id, pending.draftId, true), 'Round 1 pairings published')
        if (pending.type === 'withdraw') update(() => withdrawFirstRoundPairings(tournament.id, pending.publishedAt), 'Pairings withdrawn')
        if (pending.type === 'start') update(() => startFirstRound(tournament.id, pending.publishedAt, endDate), 'Round 1 started')
    }
    const missedList = challenges => <ul className={Styles.warningList}>{map(challenges, challenge => <li key={challenge.id}>{pairingName(tournament, challenge.fromEntryId)} — {pairingName(tournament, challenge.toEntryId)}</li>)}</ul>
    return <div id='column' className='Chapter'>
        {error ? <p className={Styles.error} role='alert'>{error}</p> : null}
        {round ? <>
            <Section title='Round 1'>
                <div className={Styles.actions}>
                    <p className={Styles.hint}>{round.startedAt ? 'Round 1 has started.' : 'Players can now view their opponents and tables.'}</p>
                    {round.startedAt && tournament.roundEndsAt ? <p className={Styles.hint}>Ends: {new Intl.DateTimeFormat('en-GB', {dateStyle: 'medium', timeStyle: 'short', timeZone: tournament.timeZone || 'UTC'}).format(new Date(tournament.roundEndsAt))}</p> : null}
                    {!round.startedAt && tournament.status === STATUS.RUNNING ? <>
                        {tournament.eventType === 'online' ? <>
                            <DateField label='Round end date' value={endDate} min={dateInZone(tournament)} onChange={setEndDate}/>
                            <p className={Styles.hint}>Ends at 23:59 · {formatTimeZone(tournament.timeZone || 'UTC', endDate ? new Date(`${endDate}T12:00:00Z`) : undefined)}</p>
                        </> : <p className={Styles.hint}>Round duration: {settings.roundMinutes} minutes.</p>}
                        <Button onClick={() => setPending({type: 'start', publishedAt: round.publishedAt})}>Start round 1</Button>
                        <Button type='secondary' onClick={() => setPending({type: 'withdraw', publishedAt: round.publishedAt})}>Withdraw pairings</Button>
                    </> : null}
                </div>
            </Section>
            <PublishedMissions tournament={tournament} missions={round.missions}/>
            <MatchList tournament={tournament} matches={round.matches}/>
        </> : <>
            {!preparation.approved ? <div className={Styles.notice}>
                <p>Review and approve tournament preparation before generating pairings. You can approve it with unresolved issues.</p>
                <Button type='secondary' onClick={() => navigate('/tournaments/preparation', {state: {title: 'Tournament preparation', tournamentId: tournament.id}})}>Review preparation</Button>
            </div> : null}
            <Button className={Styles.fullButton} disabled={!preparation.approved} onClick={() => draft ? setPending({type: 'generate'}) : update(() => createFirstRoundPairings(tournament.id), 'Pairings generated')}>{draft ? 'Regenerate pairings' : 'Generate pairings'}</Button>
            {draft ? <>
                {!current ? <p className={Styles.error}>Tournament data has changed. Review preparation and generate pairings again.</p> : null}
                <p className={Styles.hint}>Draft pairings are visible only to organizers. Select two entrants from different matches to pair them together.</p>
                {missingChallenges.length ? <div className={Styles.notice}><strong>Accepted challenges not included</strong>{missedList(missingChallenges)}</div> : null}
                <MatchList tournament={tournament} matches={draft.matches} selected={selected} onSelect={current ? choose : undefined}/>
                <Button className={Styles.fullButton} type='secondary' disabled={!current || selected.length !== 2} onClick={pairSelected}>Pair selected entrants ({selected.length} / 2)</Button>
                <Section title='Round 1 missions'>
                    <div className={Styles.actions}>
                        {map(draft.missions, (id, index) => <SelectField key={index} label={tournament.format === FORMAT.TEAM ? `Games ${index * 2 + 1}–${index * 2 + 2}` : 'Mission'} value={id} options={options} disabled={!current}
                            onChange={value => update(() => setFirstRoundMissions(tournament.id, draft.id, map(draft.missions, (mission, slot) => slot === index ? value : mission)))}/>) }
                        {settings.missionMode !== 'by-round' ? <Button type='secondary' disabled={!current} onClick={() => update(() => setFirstRoundMissions(tournament.id, draft.id, drawFirstRoundMissions(tournament)))}>Draw missions randomly</Button> : null}
                        {!missionsComplete ? <p className={Styles.hint}>Choose a mission for every game group before publishing.</p> : null}
                    </div>
                </Section>
                <Button className={Styles.fullButton} disabled={!current || !missionsComplete} onClick={() => setPending({type: 'publish', draftId: draft.id, missed: missingChallenges})}>Publish round 1 pairings</Button>
            </> : null}
        </>}
        {pending ? <Modal visible title={{generate: 'Regenerate pairings?', edit: 'Change an accepted challenge?', publish: 'Publish round 1 pairings?', withdraw: 'Withdraw published pairings?', start: 'Start round 1?'}[pending.type]} onClose={() => setPending(null)} Content={() => <>
            <p>{{generate: 'The current draft and manual changes will be replaced.', edit: 'These accepted challenges will no longer be applied:', publish: 'Players will see their opponents, tables and missions. The round timer will not start yet.', withdraw: 'Players will no longer see these pairings. You can review preparation and generate them again.', start: tournament.eventType === 'online' ? `Round 1 will end at 23:59 on ${endDate} in the tournament time zone.` : `The ${settings.roundMinutes}-minute round timer will start.`}[pending.type]}</p>
            {pending.missed?.length ? <><p>Accepted challenges not applied:</p>{missedList(pending.missed)}</> : null}
            <ModalActions><ModalButton onClick={() => setPending(null)}>Cancel</ModalButton><ModalButton type={pending.type === 'withdraw' ? 'danger' : 'primary'} onClick={confirm}>Confirm</ModalButton></ModalActions>
        </>}/> : null}
        <ToastContainer containerId='tournament-pairings'/>
    </div>
}

export default FirstRoundPairings
