import uniq from 'lodash/uniq'
import filter from 'lodash/filter'
import React, {useState, useEffect, lazy, Suspense} from 'react'
import {ToastContainer} from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'
import {useLocation, useNavigate} from 'react-router-dom'
import {main} from '../utilities/appState'
import {Group} from '../components/RosterParts'
import Button from '../components/Button'
import TextField from '../components/TextField'
import DateField from '../components/DateField'
import LogoUploader from '../components/LogoUploader'
import SelectField from '../components/SelectField'
import ToggleRow from '../components/ToggleRow'
import SupportCard from '../components/SupportCard'
import {hasTournamentSubscription} from '../utilities/support'
import countries from '../utilities/countries'
import {defaultSettings, defaultDeadlines, normalizeScoring, defaultTeamCaps, areTeamCapsValid} from './settings'
import {canPreviewTournaments} from './access'
import {FORMAT, STATUS, TEAM_SIZES} from './model'
import {getTournament, saveDraft, saveTournament} from './repository'
import {MOCK_USER_ID} from './mockData'
import Modal from '../components/Modal'
import InfoIcon from '../icons/InfoIcon'
import {getAppendices} from './appendices'
import PlacingMetrics from './PlacingMetrics'
import MissionSettings from './MissionSettings'
import ScheduleSettings from './ScheduleSettings'
import {scheduleDays} from './schedule'
import {useTab} from '../navigation/TabContext'
import {readProgress, writeProgress, clearProgress} from './draftProgress'
import {deviceTimeZone, timeZoneOptions} from './timeZones'
import Styles from './CreateTournament.module.css'

const LocationPicker = lazy(() => import('./LocationPicker'))

const CreateTournament = () => {
    const {state, pathname} = useLocation()
    const step = Math.min(4, Math.max(1, Number(pathname.split('/').pop()) || 1))
    const navigate = useNavigate()
    const {resetStack} = useTab()
    const [draft, storeDraft] = useState(() => {
        const existing = (state?.tournamentId && readProgress(state.tournamentId)) || state?.unsavedDraft || (state?.tournamentId && getTournament(state.tournamentId))
        return existing ? {eventType: 'in-person', timeZone: deviceTimeZone(), ...JSON.parse(JSON.stringify(existing)), settings: {...defaultSettings(existing.format, existing.teamSize || 4), ...existing.settings, tiebreakers: existing.settings?.metricOrder ? existing.settings.tiebreakers : [...new Set([...(existing.settings?.tiebreakers || defaultSettings(existing.format).tiebreakers), 'victory-points'])], missionMode: existing.settings?.missionMode === 'single' ? 'by-round' : existing.settings?.missionMode || 'by-round'}} : {
            id: null, name: '', eventType: 'in-person', timeZone: deviceTimeZone(), format: FORMAT.SOLO, teamSize: null, status: STATUS.DRAFT,
            creatorId: MOCK_USER_ID, organizerIds: [], participantUserIds: [],
            location: {country: main.user?.country || '', city: '', address: ''},
            startDate: null, endDate: null, contact: '', logoUrl: null, settings: defaultSettings(FORMAT.SOLO),
        }
    })
    const setDraft = change => {
        storeDraft(current => ({
            ...(typeof change === 'function' ? change(current) : change),
            updatedAt: new Date().toISOString()
        }))
    }
    const [error, setError] = useState('')
    const [help, setHelp] = useState(null)
    const [appendix, setAppendix] = useState(null)
    const [locationOpen, setLocationOpen] = useState(false)
    useEffect(() => {
        if (!draft.id) return
        try { writeProgress(draft) } catch { setError('Could not save progress on this device.') }
    }, [draft])
    if (!canPreviewTournaments()) return null
    const subscribed = !hasTournamentSubscription(main.user)
    const freeEntryLimit = draft.format === FORMAT.DOUBLES ? 10 : 20
    // Уже опубликованные турниры можно закончить и после окончания подписки.
    const subscriptionRequired = draft.status === STATUS.DRAFT && !draft.createdWithSubscription && !subscribed &&
        (draft.format === FORMAT.TEAM || Number(draft.settings.entryLimit) > freeEntryLimit)
    const locked = draft.status !== STATUS.DRAFT
    const update = (field, value) => setDraft(current => ({...current, [field]: value}))
    const setting = (field, value) => setDraft(current => ({...current, settings: {...current.settings, [field]: value}}))
    const updateLocation = (field, value) => setDraft(current => ({...current, location: {...current.location, [field]: value, ...(field !== 'name' && value !== current.location[field] ? {latitude: null, longitude: null} : {})}}))
    const latestFreezeDate = draft.startDate ? new Date(new Date(`${draft.startDate}T12:00:00Z`).getTime() - 86400000).toISOString().slice(0, 10) : undefined
    const freezeError = !draft.settings.rulesFreezeDate ? 'Choose a rules freeze date to continue.' : draft.settings.rulesFreezeDate >= draft.startDate ? 'Choose a freeze date before the tournament starts.' : ''
    const capsEnabled = draft.format === FORMAT.TEAM && draft.settings.teamCaps
    const validCaps = !capsEnabled || areTeamCapsValid(draft.settings)
    const validStep = number => {
        const positive = key => Number.isInteger(Number(draft.settings[key])) && Number(draft.settings[key]) > 0
        if (number === 1) return Boolean(draft.name.trim() && draft.startDate && (draft.eventType === 'online' ? draft.timeZone && draft.endDate : draft.location.country && draft.location.city.trim()) && (!draft.endDate || draft.endDate >= draft.startDate))
        if (number === 2) return Boolean(draft.format && (draft.format !== FORMAT.TEAM || TEAM_SIZES.includes(draft.teamSize)) && positive('playerPoints') && positive('rounds') && (draft.eventType === 'online' || positive('roundMinutes')) && (draft.format !== FORMAT.DOUBLES || positive('pairPoints')) && validCaps && (!draft.settings.avoidSameCity || positive('avoidSameCityRounds')))
        if (number === 3) return !subscriptionRequired && positive('entryLimit') && Boolean(draft.settings.rulesFreezeDate && draft.settings.rulesFreezeDate < draft.startDate) && (draft.format !== FORMAT.TEAM || positive('tacticLimit'))
        return true
    }
    const preparedDraft = (finalize = false) => ({...draft, settings: {
        ...normalizeScoring(draft.settings, draft.format),
        schedule: draft.eventType === 'online' ? null : finalize || draft.settings.schedule ? scheduleDays(draft) : null,
    }})
    const next = () => {
        if (!validStep(step)) return
        try {
            const saved = saveDraft({...preparedDraft(), formatLocked: false,
                wizard: {maxStep: Math.max(draft.wizard?.maxStep || 1, step + 1)}})
            setDraft(saved)
            navigate(`/tournaments/create/${step + 1}`, {replace: true, state: {title: 'Create Tournament', tournamentId: saved.id}})
        } catch { setError('Could not save the draft. Please try again.') }
    }
    const save = publish => {
        if (publish && ![1, 2, 3, 4].every(validStep)) return
        try {
            const saved = publish ? saveTournament(preparedDraft(true)) : saveDraft(preparedDraft(true))
            clearProgress(saved.id)
            resetStack()
        } catch { setError('Could not save the tournament. Please try again.') }
    }
    const uploadLogo = event => {
        const file = event.target.files?.[0]
        if (!file) return
        const reader = new FileReader()
        reader.onload = () => update('logoUrl', reader.result)
        reader.onerror = () => setError('Could not read the image. Please choose another file.')
        reader.readAsDataURL(file)
    }
    const input = (label, value, onChange) => <TextField label={label} value={value || ''} onChange={event => onChange(event.target.value)}/>
    const number = (label, key) => <TextField label={label} inputMode='numeric' value={draft.settings[key] ?? ''} onChange={event => {const value = event.target.value; if (/^\d*$/.test(value)) setting(key, value === '' ? '' : Number(value))}}/>
    const toggle = (label, key) => <ToggleRow label={label} checked={Boolean(draft.settings[key])} onChange={() => setting(key, !draft.settings[key])}/>
    const viewMission = mission => {
        navigate(pathname, {replace: true, state: {...state, unsavedDraft: draft}})
        navigate('/battleplan', {state: {title: mission.title, battleplan: mission}})
    }
    const viewReglament = () => {
        navigate(pathname, {replace: true, state: {...state, unsavedDraft: draft}})
        navigate('/tournaments/reglament', {
            state: {title: 'Reglament', previewTournament: preparedDraft(true)}
        })
    }
    return <div id='column' className={`Chapter ${Styles.wizardPage}`}>
        <nav className={Styles.steps} aria-label='Tournament creation steps'>
            {['Event details', 'Game settings', 'Registration & rosters', 'Awards & reglament'].map((label, index) => <button type='button' key={label}
                className={index + 1 < step ? Styles.completedStep : undefined} disabled={index + 1 > step}
                aria-label={`Step ${index + 1}: ${label}`} aria-current={step === index + 1 ? 'step' : undefined}
                onClick={() => {if (index + 1 < step) navigate(`/tournaments/create/${index + 1}`, {replace: true, state: {title: 'Create Tournament', tournamentId: draft.id}})}}>
                <span className={Styles.stepNumber}>{index + 1 < step ? <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' aria-hidden='true'><path d='m5 12 4 4 10-10'/></svg> : index + 1}</span>
                <span className={Styles.stepLabel}>{[['Event', 'details'], ['Game', 'settings'], ['Registration', '& rosters'], ['Awards', '& reglament']][index].map(line => <span key={line}>{line}</span>)}</span>
            </button>)}
        </nav>
        {step === 1 ? <>
        <Group title='Basic information'>
            <div className={Styles.fields}>
                {input('Tournament name', draft.name, value => update('name', value))}
                <div className={Styles.eventTypes} role='group' aria-label='Event type'>
                    {[['in-person', 'In-person'], ['online', 'Online']].map(([value, label]) => <button type='button' key={value} aria-pressed={draft.eventType === value} onClick={() => update('eventType', value)}>{label}</button>)}
                </div>
                <LogoUploader value={draft.logoUrl} onChange={uploadLogo} onRemove={() => update('logoUrl', null)}/>
                <DateField label='Start date' value={draft.startDate} onChange={value => setDraft(current => {
                    const defaults = defaultDeadlines(value, current.timeZone)
                    return {...current, startDate: value || null, settings: {...current.settings,
                        rulesFreezeDate: current.settings.rulesFreezeDate || defaults.rulesFreezeDate,
                        rosterDeadline: current.settings.rosterDeadline || defaults.rosterDeadline}}
                })}/>
                <DateField label={draft.eventType === 'online' ? 'Expected end date' : 'End date (optional for a one-day event)'} min={draft.startDate || undefined} value={draft.endDate} onChange={value => update('endDate', value || null)}/>
                {input('Organizer contact (optional)', draft.contact, value => update('contact', value))}
            </div>
        </Group>
        </> : null}
        {step === 2 ? <>
        <Group title='Format'>
            <div className={Styles.fields}>
                <SelectField label='Tournament format' onInfo={() => setHelp({title: 'Tournament format', text: 'Singles: each player is a separate entry. Doubles: two players form one entry and submit two rosters. Teams: teams of 4, 6 or 8 players compete against other teams. Format and team size can be changed while this tournament is a draft; they are fixed when registration opens.'})} disabled={locked} value={draft.format}
                    options={[{value: FORMAT.SOLO, label: 'Singles'}, {value: FORMAT.DOUBLES, label: 'Doubles'}, {value: FORMAT.TEAM, label: 'Teams'}]}
                    onChange={format => setDraft(current => ({
                        ...current,
                        format,
                        teamSize: format === FORMAT.TEAM ? 4 : null,
                        settings: {
                            ...current.settings,
                            appendices: format === FORMAT.TEAM
                                ? uniq([...current.settings.appendices, 'team-pairings'])
                                : filter(current.settings.appendices, id => id !== 'team-pairings'),
                            entryLimit: defaultSettings(format).entryLimit,
                            playerPoints: defaultSettings(format).playerPoints,
                            tacticLimit: 2,
                            teamCaps: format === FORMAT.TEAM,
                            ...defaultTeamCaps(current.settings.scoring),
                            bestGenerals: format === FORMAT.DOUBLES ? false : current.settings.bestGenerals
                        }
                    }))}/>
                {draft.format === FORMAT.TEAM ? <SelectField label='Players per team' disabled={locked} value={draft.teamSize}
                    options={TEAM_SIZES.map(size => ({value: size, label: String(size)}))}
                    onChange={size => setDraft(current => ({...current, teamSize: size, settings: {...current.settings,
                        tacticLimit: size / 2, ...defaultTeamCaps(current.settings.scoring, size)}}))}/> : null}
                {number('Points per player', 'playerPoints')}
                <p className={Styles.hint}>Maximum army points for each player.</p>
                {draft.format === FORMAT.DOUBLES ? <>{number('Total points per pair', 'pairPoints')}<p className={Styles.hint}>Combined limit for both armies. Each player also has their own limit.</p></> : null}
            </div>
        </Group>
        </> : null}
        {step === 1 ? <>
        <Group title={draft.eventType === 'online' ? 'Tournament time zone' : 'Location'}>
            <div className={Styles.fields}>
                {draft.eventType === 'online' ? <>
                    <SelectField label='Time zone' options={timeZoneOptions} value={draft.timeZone} onChange={value => update('timeZone', value)}/>
                    <p className={Styles.hint}>All tournament deadlines use this time zone. End times are set to 23:59 automatically.</p>
                </> : <>
                <Button type='secondary' onClick={() => setLocationOpen(true)}>Choose on map</Button>
                {input('Location name (optional)', draft.location.name, value => updateLocation('name', value))}
                <SelectField label='Country' options={countries.map(country => ({value: country, label: country}))} value={draft.location.country} onChange={value => updateLocation('country', value)}/>
                {input('City', draft.location.city, value => updateLocation('city', value))}
                {input('Address', draft.location.address, value => updateLocation('address', value))}
                </>}
            </div>
        </Group>
        </> : null}
        {step === 3 ? <>
        <Group title='Registration'>
            <div className={Styles.fields}>
                {number(draft.format === FORMAT.SOLO ? 'Player limit' : draft.format === FORMAT.DOUBLES ? 'Pair limit' : 'Team limit', 'entryLimit')}
                <p className={`${Styles.hint} ${subscriptionRequired ? Styles.limitError : ''}`} aria-live='polite'>
                    {subscriptionRequired
                        ? draft.format === FORMAT.TEAM ? 'A tournament subscription is required to host team tournaments.' : `The free limit is ${freeEntryLimit} ${draft.format === FORMAT.DOUBLES ? 'pairs' : 'players'}. Reduce the limit or subscribe to continue.`
                        : `${draft.format === FORMAT.SOLO ? 'Number of players' : draft.format === FORMAT.DOUBLES ? 'Number of pairs, not individual players' : 'Number of teams, not individual players'}. Additional entries join the waiting list in registration order.`}
                </p>
                {!subscribed ? <SupportCard tournament/> : null}
            </div>
        </Group>
        <Group title='Army lists'>
            <div className={Styles.fields}>
                <div className={Styles.fieldHelp}>
                    <DateField label='Rules freeze date' error={Boolean(freezeError)} describedBy='rules-freeze-hint' value={draft.settings.rulesFreezeDate} onChange={value => setting('rulesFreezeDate', value)} max={latestFreezeDate}/>
                    <button type='button' className={Styles.appendixInfo} aria-label='About rules freeze' onClick={() => setHelp({title: 'Rules freeze', text: 'The tournament uses the latest rules database until this date, then keeps the version current on that date. The builder, unit rules, points and missions use the tournament database. If the rules change after a roster was submitted, the player and organizers see a warning. The player can open the roster, check its validation and confirm it without resubmitting. Organizers can still allow a roster with validation errors.'})}><InfoIcon/></button>
                </div>
                <p id='rules-freeze-hint' className={`${Styles.hint} ${freezeError ? Styles.limitError : ''}`} aria-live='polite'>{freezeError || 'Defaults to one week before the tournament, or today for a closer start. For a tournament starting today, the freeze date is yesterday.'}</p>
                <DateField label='Roster submission deadline (optional)' value={draft.settings.rosterDeadline} onChange={value => setting('rosterDeadline', value)}/>
                <p className={Styles.hint}>A reminder only: passing this date does not close submissions. Organizers open and close submissions and player edits manually for everyone.</p>
                <ToggleRow label='Army photo validation' hint='Players can submit up to three photos for organizer review. Photos are visible only to organizers.' checked={draft.settings.photoValidation} onChange={() => setting('photoValidation', !draft.settings.photoValidation)}/>
            </div>
        </Group>
        </> : null}
        {step === 2 ? <>
        <Group title='Rounds and pairings'>
            <div className={Styles.fields}>
                {number('Number of rounds', 'rounds')}
                <p className={Styles.hint}>Tournament rounds, not battle rounds within a game.</p>
                {draft.eventType !== 'online' ? number('Round duration (minutes)', 'roundMinutes') : <p className={Styles.hint}>Choose an end date before starting each round. Rounds end at 23:59 in the tournament time zone.</p>}
                <SelectField label='Swiss pairing priority' onInfo={() => setHelp({title: 'Swiss pairings', text: 'Round 1 is random, with accepted challenges applied. Number of wins pairs entrants within the same win group and randomizes within that group. Standings position pairs 1st against 2nd, 3rd against 4th, and so on, using the enabled standings metrics in their chosen order. Repeat opponents are avoided where possible.'})} value={draft.settings.pairing} onChange={value => setting('pairing', value)} options={[
                    {value: 'wins-random', label: 'Number of wins'}, {value: 'swiss', label: 'Standings position'}]}/>
                <ToggleRow label='Allow first-round challenges' hint='Both sides must accept the challenge.' checked={draft.settings.challenges} onChange={() => setting('challenges', !draft.settings.challenges)}/>
                {toggle('Avoid players from the same city in early rounds', 'avoidSameCity')}
                {draft.settings.avoidSameCity ? number('Number of rounds to avoid the same city', 'avoidSameCityRounds') : null}
                <p className={Styles.hint}>Swiss pairings are used after the random first round.</p>
            </div>
        </Group>
        </> : null}
        {step === 2 ? <MissionSettings draft={draft} onChange={setting} onView={viewMission}/> : null}
        {step === 2 ? <>
        <Group title='Standings tiebreakers'>
            <div className={Styles.fields}>
                <p className={Styles.hint}>Higher metrics take priority. Disable unused metrics and drag the handle to change their order.</p>
                <PlacingMetrics settings={draft.settings} onInfo={(title, text) => setHelp({title, text})}
                    onChange={(order, enabled) => setDraft(current => ({...current, settings: {...current.settings, metricOrder: order, tiebreakers: enabled}}))}/>

            </div>
        </Group>
        </> : null}
        {step === 2 ? <>
        <Group title='Scoring'>
            <div className={Styles.fields}>
                <SelectField label='Game scoring' onInfo={() => setHelp({title: 'Game scoring', text: {'20-0': 'Players submit victory points for both sides. The server converts these using the tournament’s 20–0 table.', vp: 'Victory points are used directly without conversion. Tournament points therefore equal the submitted victory points.', '50-difference': 'Subtract the loser’s VP from the winner’s VP. The winner adds that difference to 50 and the loser subtracts it from 50. The resulting scores are limited to 0–100. A tie gives 50–50.'}[draft.settings.scoring]})} value={draft.settings.scoring} onChange={value => setDraft(current => ({...current, settings: normalizeScoring({...current.settings, scoring: value, ...defaultTeamCaps(value, current.teamSize || 4)}, current.format)}))} options={[
                    {value: '20-0', label: '20–0'}, {value: 'vp', label: 'Victory points'}, {value: '50-difference', label: '50 ± VP difference (0–100)'}]}/>
                {draft.format === FORMAT.TEAM ? <>
                    <p className={Styles.hint}>The team total is the sum of its players’ game scores using the selected scoring system.</p>
                    <ToggleRow label='Apply team score caps' hint='Limit the final team total to a minimum and a maximum. Turn off to use the uncapped sum.' checked={draft.settings.teamCaps} onChange={() => setting('teamCaps', !draft.settings.teamCaps)}/>
                    {draft.settings.teamCaps ? <>{number('Lower team cap', 'capMin')}{number('Upper team cap', 'capMax')}</> : null}
                    {!validCaps ? <p role='alert' className={Styles.error}>Both caps must be positive whole numbers. The lower cap cannot exceed the upper cap.</p> : null}
                </> : null}
            </div>
        </Group>
        </> : null}
        {step === 3 && draft.format === FORMAT.TEAM ? <Group title='Team roster restrictions'>
            <div className={Styles.fields}>
                <p className={Styles.hint}>Checked across the active players’ saved rosters. Violations appear on the team screen as warnings; they do not block individual roster submissions.</p>
                {toggle('No repeated factions', 'uniqueFactions')}
                {draft.settings.uniqueFactions ? toggle('Treat Armies of Renown as separate factions', 'armiesOfRenownSeparate') : null}
                <ToggleRow label='No shared units between players' hint='Includes Regiments of Renown. Repeats within one player’s roster are allowed.' checked={draft.settings.uniqueUnits} onChange={() => setting('uniqueUnits', !draft.settings.uniqueUnits)}/>
                {number('Maximum uses of each tactic card per team', 'tacticLimit')}
                <p className={Styles.hint}>Each player chooses two tactic cards. Default maximum per card: 2 for four players, 3 for six, and 4 for eight.</p>
                {toggle('No repeated manifestation lores', 'uniqueManifestationLores')}
            </div>
        </Group> : null}
        {step === 4 ? <>
        <Group title='Awards'>
            <div className={Styles.fields}>
                <ToggleRow label='First place' hint={draft.format === FORMAT.SOLO ? 'Top player in the final standings.' : draft.format === FORMAT.DOUBLES ? 'Top pair in the final standings.' : 'Top team in the final standings.'} checked={draft.settings.firstPlace} onChange={() => setting('firstPlace', !draft.settings.firstPlace)}/>
                {toggle('Second and third place', 'secondThird')}
                {[
                    ...(draft.format !== FORMAT.DOUBLES ? [{key: 'bestGenerals', title: 'Best general in each Grand Alliance', text: 'Players with the best overall performance in each Grand Alliance. The player who takes first place is excluded from the best general awards.'}] : []),
                    {key: 'sportsmanship', title: 'Sportsmanship', hint: 'The most pleasant opponent', text: 'Players vote for the most pleasant of their opponents. Voting opens automatically when the last round starts and closes when the tournament ends.'},
                    {key: 'painting', title: 'Best painted', hint: 'The most beautiful army', text: "Players vote for the best-looking army at the tournament. To take part in the contest, a player must upload a photo of their army. The organizers decide when to hold the painting competition. A button to start the contest can be found in the organizer's dashboard."},
                    {key: 'hardestPath', title: 'Hardest path', hint: draft.format === FORMAT.DOUBLES ? 'The pair with the highest opponent strength.' : 'The player with the highest opponent strength.', text: 'Uses the sum of opponents’ tournament points (SoS). In team tournaments it goes to an individual player.'},
                ].map(award => <div key={award.key} className={Styles.appendix}>
                    <ToggleRow label={award.title} hint={award.hint} checked={draft.settings[award.key]} onChange={() => setting(award.key, !draft.settings[award.key])}/>
                    <button type='button' className={Styles.appendixInfo} aria-label={`About ${award.title}`} onClick={() => setHelp({title: award.title, text: award.text})}><InfoIcon/></button>
                </div>)}
            </div>
        </Group>
        <Group title='Rules appendices'>
            <div className={Styles.fields}>
                <p className={Styles.hint}>Include ready-made rule blocks in the reglament. Tap the info icon to read a block before adding it.</p>
                {getAppendices(draft.teamSize || 4).filter(item => !item.teamOnly || draft.format === FORMAT.TEAM).map(item => <div key={item.id} className={Styles.appendix}>
                    <ToggleRow label={item.title} checked={draft.settings.appendices.includes(item.id)} onChange={() => setting('appendices', draft.settings.appendices.includes(item.id) ? draft.settings.appendices.filter(id => id !== item.id) : [...draft.settings.appendices, item.id])}/>
                    <button type='button' className={Styles.appendixInfo} aria-label={`Read ${item.title}`} onClick={() => setAppendix(item)}><InfoIcon/></button>
                </div>)}
            </div>
        </Group>
        <Group title='Event Description'>
            <div className={Styles.fields}>
                <p className={Styles.hint}>Optional. Add entry fees, payment details or other event-specific information.</p>
                <textarea aria-label='Event Description' className={Styles.control} rows={5} value={draft.settings.regulationNotes} onChange={event => setting('regulationNotes', event.target.value)}/>
            </div>
        </Group>
        {draft.eventType !== 'online' ? <ScheduleSettings draft={draft} onChange={value => setDraft(current => ({...current, settings: {...current.settings, schedule: value, scheduleCustomized: Boolean(value)}}))}/> : null}
        <div className={Styles.finalActions}>
            <Button type='secondary' onClick={viewReglament}>Preview reglament</Button>
            <p className={Styles.hint}>Save draft to keep setting up your event. Save Tournament publishes it and opens registration.</p>
        </div>
        </> : null}
        {error ? <p role='alert' className={Styles.error}>{error}</p> : null}
        <div className={Styles.bottomBar}>
            {step < 4 ? <Button disabled={!validStep(step)} onClick={next}>Next: {['', '', 'Game settings', 'Registration & rosters', 'Awards & reglament'][step + 1]}</Button> : <>
                <Button type='secondary' disabled={!validStep(4)} onClick={() => save(false)}>Save draft</Button>
                <Button disabled={![1, 2, 3, 4].every(validStep)} onClick={() => save(true)}>Save Tournament</Button>
            </>}
        </div>
        <ToastContainer/>
        {help ? <Modal visible title={help.title} text={help.text} onClose={() => setHelp(null)}/> : null}
        {locationOpen ? <Suspense fallback={<p>Loading map…</p>}><LocationPicker location={draft.location} onClose={() => setLocationOpen(false)} onSave={location => {update('location', location); setLocationOpen(false)}}/></Suspense> : null}
        {appendix ? <Modal visible title={appendix.title} onClose={() => setAppendix(null)} Content={() => <div>{appendix.paragraphs.map((paragraph, index) => <p key={index} style={{marginBottom: 12}}>{paragraph}</p>)}</div>}/> : null}
    </div>
}

export default CreateTournament
