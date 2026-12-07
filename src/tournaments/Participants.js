import React, {useState} from 'react'
import {useNavigate} from 'react-router-dom'
import map from 'lodash/map'
import filter from 'lodash/filter'
import find from 'lodash/find'
import findIndex from 'lodash/findIndex'
import some from 'lodash/some'
import SearchBar from '../components/SearchBar'
import TextField from '../components/TextField'
import Button from '../components/Button'
import Modal from '../components/Modal'
import MenuRow from '../components/MenuRow'
import {Group} from '../components/RosterParts'
import {useTab} from '../navigation/TabContext'
import {isOrganizer, FORMAT} from './model'
import {MOCK_USER_ID} from './mockData'
import {canDrop} from './registration'
import {canViewRoster, canSubmitRoster, needsRosterConfirmation, rosterSettings} from './rosterPolicy'
import {canViewValidationPhotos} from './photoValidation'
import {participantName, entryStatus, canViewParticipants} from './participantUtils'
import {addTournamentEntry, linkSoloPlayer} from './repository'
import AddPlayer from './AddPlayer'
import EntryActions from './EntryActions'
import Styles from './Participants.module.css'

const database = require('../utilities/db')

const AddEntry = ({tournament, onChange, onClose}) => {
    const [name, setName] = useState('')
    const [city, setCity] = useState('')
    const paired = tournament.format !== FORMAT.SOLO
    const submit = profile => addTournamentEntry(tournament.id, profile, {name, city})
    return <div className={Styles.actions}>
        {paired ? <>
            <TextField label={tournament.format === FORMAT.TEAM ? 'Team name' : 'Pair name'} value={name} onChange={event => setName(event.target.value)}/>
            <TextField label='City' value={city} onChange={event => setCity(event.target.value)}/>
            <p className={Styles.hint}>Select the captain below. Other players can be added afterwards.</p>
        </> : null}
        <AddPlayer tournament={tournament} showCity={!paired} onSubmit={submit} onChange={onChange} onClose={onClose} submitLabel={paired ? 'Add entry' : 'Add player'}/>
    </div>
}

export const Participants = ({tournament: initial}) => {
    const [tournament, setTournament] = useState(initial)
    const {ui} = useTab()
    const saved = ui.participantFilters?.[initial?.id] || {}
    const [query, setQuery] = useState(saved.query || '')
    const [selected, setSelected] = useState(saved.selected || 'All')
    const [adding, setAdding] = useState(false)
    const [filtersOpen, setFiltersOpen] = useState(false)
    const navigate = useNavigate()
    if (!tournament || !canViewParticipants(tournament)) return <div id='column' className='Chapter'>The player list is hidden.</div>
    const organizer = isOrganizer(tournament, MOCK_USER_ID)
    const solo = tournament.format === FORMAT.SOLO
    const settings = rosterSettings(tournament)
    const membersOf = entry => filter(tournament.players, player => entry.playerIds.includes(player.id))
    const requiresConfirmation = player => needsRosterConfirmation(tournament, player, database.metadata.data_version)
    const filters = ['All', 'Main list', 'Waiting list', 'Inactive', ...(organizer ? ['Missing army list', 'Unpaid',
        ...(settings.photoValidation ? ['Photo validation pending'] : []),
        ...(some(tournament.players, requiresConfirmation) ? ['Needs confirmation'] : [])] : [])]
    const currentFilter = filters.includes(selected) ? selected : 'All'
    const remember = (key, value) => {
        ui.participantFilters = {...ui.participantFilters, [tournament.id]: {...ui.participantFilters?.[tournament.id], [key]: value}}
        if (key === 'query') setQuery(value)
        else setSelected(value)
    }
    const matches = entry => {
        const members = membersOf(entry)
        const status = entryStatus(tournament, entry)
        const text = [entry.name, entry.city, ...map(members, player => `${participantName(player)} ${player.city || ''} ${canViewRoster(tournament, player, MOCK_USER_ID) ? JSON.parse(player.roster_stat || '{}').allegiance || '' : ''}`)].join(' ').toLowerCase()
        if (!text.includes(query.trim().toLowerCase())) return false
        if (['Main list', 'Waiting list', 'Inactive'].includes(currentFilter)) return status === currentFilter
        if (currentFilter === 'Unpaid') return !entry.paid
        if (currentFilter === 'Missing army list') return some(members, player => !player.reserve && !player.roster)
        if (currentFilter === 'Photo validation pending') return some(members, player => !player.reserve && !player.paint_checked)
        if (currentFilter === 'Needs confirmation') return some(members, requiresConfirmation)
        return true
    }
    const renderGroup = status => {
        const entries = filter(tournament.entries, entry => entryStatus(tournament, entry) === status && matches(entry))
        if (!entries.length) return null
        return <section className={Styles.section} key={status}>
            <h3>{status}</h3>
            <div className={`${Styles.table} ${!solo ? Styles.paired : ''}`}>
                <div className={`${Styles.row} ${Styles.header}`}><span>№</span><span>{solo ? 'Player' : tournament.format === FORMAT.TEAM ? 'Team' : 'Pair'}</span>{solo ? <span>Army</span> : <span/>}</div>
                {map(entries, entry => {
                    const player = membersOf(entry)[0]
                    const info = solo && canViewRoster(tournament, player, MOCK_USER_ID) ? JSON.parse(player.roster_stat || '{}') : {}
                    const army = info.allegianceId ? find(database.data.faction_keyword, {id: info.allegianceId}) : null
                    return <button key={entry.id} type='button' className={`${Styles.row} ${status === 'Inactive' ? Styles.inactive : ''}`} onClick={() => navigate('/tournaments/participant', {state: {title: solo ? participantName(player) : entry.name, tournamentId: tournament.id, entryId: entry.id}})}>
                        <span className={Styles.number}>{status === 'Main list' ? findIndex(filter(tournament.entries, item => entryStatus(tournament, item) === 'Main list'), {id: entry.id}) + 1 : '—'}</span>
                        <span><strong>{solo ? participantName(player) : entry.name}</strong><span className={Styles.hint}>{solo ? player.city : entry.city}</span>{organizer && entry.paid ? <span className={Styles.paid}>Paid</span> : null}</span>
                        {solo ? <span className={Styles.army}>{army?.moreInfoImage ? <img src={army.moreInfoImage} alt='' loading='lazy'/> : null}<span>{info.allegiance || (player.roster ? 'Not published' : '—')}</span></span> : <span className={Styles.chevron} aria-hidden='true'/>}
                    </button>
                })}
            </div>
        </section>
    }
    const visible = some(tournament.entries, matches)
    return <div id='column' className='Chapter'>
        <div className={Styles.toolbar}>
            <div className={Styles.searchRow}>
                <SearchBar type='inline' placeholder={solo ? 'Search players, cities or armies' : 'Search teams or players'} defaultValue={query} onChange={event => remember('query', event.target.value)}/>
                <button type='button' className={`${Styles.filterButton} ${currentFilter !== 'All' ? Styles.filterActive : ''}`} onClick={() => setFiltersOpen(true)} aria-label='Filters' aria-haspopup='dialog' aria-expanded={filtersOpen}>
                    <svg width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.8' strokeLinecap='round' aria-hidden='true'><path d='M4 6h16M4 12h16M4 18h16'/><circle cx='8' cy='6' r='2' fill='white'/><circle cx='16' cy='12' r='2' fill='white'/><circle cx='10' cy='18' r='2' fill='white'/></svg>
                </button>
            </div>
            {organizer && canDrop(tournament) ? <Button onClick={() => setAdding(true)}>{solo ? 'Add player' : tournament.format === FORMAT.TEAM ? 'Add team' : 'Add pair'}</Button> : null}
        </div>
        {map(['Main list', 'Waiting list', 'Inactive'], renderGroup)}
        {!visible ? <p className={Styles.hint}>No players match this search.</p> : null}
        {filtersOpen ? <Modal visible title='Filters' onClose={() => setFiltersOpen(false)} Content={() => <div className={Styles.filterOptions} role='radiogroup' aria-label='Player filters'>
            {map(filters, value => <button key={value} type='button' className={Styles.filterOption} role='radio' aria-checked={currentFilter === value} onClick={() => {remember('selected', value); setFiltersOpen(false)}}>
                <span>{value}</span><span className={Styles.filterMark} aria-hidden='true'>{currentFilter === value ? '✓' : ''}</span>
            </button>)}
        </div>}/> : null}
        {adding ? <Modal visible title={solo ? 'Add player' : 'Add entry'} onClose={() => setAdding(false)} Content={() => <AddEntry tournament={tournament} onChange={setTournament} onClose={() => setAdding(false)}/>}/> : null}
    </div>
}

export const Participant = ({tournament: initial, entryId}) => {
    const [tournament, setTournament] = useState(initial)
    const [linking, setLinking] = useState(false)
    const entry = find(tournament?.entries, {id: entryId})
    const player = entry && find(tournament.players, {id: entry.playerIds[0]})
    if (!entry || !player || !canViewParticipants(tournament)) return <div id='column' className='Chapter'>Participant not available.</div>
    const organizer = isOrganizer(tournament, MOCK_USER_ID)
    return <div id='column' className='Chapter'>
        <Group title={participantName(player)}>
            <div className={Styles.actions}>
                {player.city ? <p>{player.city}</p> : null}
                <p className={Styles.hint}>{entryStatus(tournament, entry)}{!player.userId ? ' · Without account' : ''}</p>
                {canViewRoster(tournament, player, MOCK_USER_ID) || canSubmitRoster(tournament, player, MOCK_USER_ID) ? <MenuRow title='Army list' navigateTo='tournaments/roster' state={{title: participantName(player), tournamentId: tournament.id, playerId: player.id}}/> : null}
                {canViewValidationPhotos(tournament, player, MOCK_USER_ID) ? <MenuRow title='Army photo validation' navigateTo='tournaments/army-photos' state={{title: participantName(player), tournamentId: tournament.id, playerId: player.id}}/> : null}
                {organizer && !player.userId ? <Button type='secondary' onClick={() => setLinking(true)}>Link profile</Button> : null}
            </div>
        </Group>
        <EntryActions tournament={tournament} entry={entry} onChange={setTournament}/>
        {linking ? <Modal visible title='Link profile' onClose={() => setLinking(false)} Content={() => <AddPlayer tournament={tournament} guest={player} onSubmit={profile => linkSoloPlayer(tournament.id, player.id, profile)} onChange={setTournament} onClose={() => setLinking(false)}/>}/> : null}
    </div>
}
