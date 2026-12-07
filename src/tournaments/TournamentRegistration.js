import React, {useState} from 'react'
import find from 'lodash/find'
import EntryActions from './EntryActions'
import {entryStatus, canViewParticipants} from './participantUtils'
import {useNavigate} from 'react-router-dom'
import {main} from '../utilities/appState'
import {Group} from '../components/RosterParts'
import TextField from '../components/TextField'
import Button from '../components/Button'
import {FORMAT} from './model'
import {MOCK_USER_ID} from './mockData'
import {registerSolo, registerTeam, updateEntryDetails} from './repository'
import {myRegistration, canManageEntry, hasRegistration, registrationIsOpen, entryLabel} from './registration'
import TeamPlayers from './TeamPlayers'
import Styles from './TournamentRegistration.module.css'

const TournamentRegistration = ({tournament: initialTournament, entryId}) => {
    const [tournament, setTournament] = useState(initialTournament)
    const navigate = useNavigate()
    const entry = tournament ? entryId ? find(tournament.entries, {id: entryId}) : myRegistration(tournament, MOCK_USER_ID).entry : null
    const [name, setName] = useState(entry?.name || '')
    const [city, setCity] = useState(entry?.city || main.user.city || '')
    const [error, setError] = useState('')
    const [saving, setSaving] = useState(false)
    if (!tournament) return <div id='column' className='Chapter'>Tournament not found</div>
    const paired = tournament.format !== FORMAT.SOLO
    if (entryId && (!entry || !canViewParticipants(tournament))) return <div id='column' className='Chapter'>Entry not available.</div>
    const registered = entryId ? Boolean(entry) : hasRegistration(tournament, MOCK_USER_ID)
    const canEdit = registered && paired && canManageEntry(tournament, entry, MOCK_USER_ID)
    const allowed = registered ? canEdit : registrationIsOpen(tournament)
    const changed = name.trim() !== entry?.name || city.trim() !== entry?.city
    const label = entryLabel(tournament)

    const save = () => {
        if (!allowed || saving) return
        setSaving(true)
        setError('')
        try {
            if (registered) updateEntryDetails(tournament.id, {name, city}, entryId)
            else if (paired) registerTeam(tournament.id, main.user, {name, city})
            else registerSolo(tournament.id, main.user)
            navigate(-1)
        } catch (err) {
            setError(err.message)
            setSaving(false)
        }
    }

    return <div id='column' className={`Chapter ${Styles.page}`}>
        {!registered && !registrationIsOpen(tournament) ? <p className={Styles.notice}>Registration is closed.</p> : null}
        {registered && entryStatus(tournament, entry) === 'Waiting list' ? <p className={Styles.notice}>
            {entryId ? 'This' : 'Your'} {paired ? label : 'entry'} is on the waiting list. A place opens automatically when an earlier entry drops out.
        </p> : null}
        {paired ? <Group title={entryId ? label === 'team' ? 'Team' : 'Pair' : registered ? label === 'team' ? 'Your team' : 'Your pair' : label === 'team' ? 'Create a team' : 'Create a pair'}>
            <fieldset className={Styles.fields} disabled={saving || (registered && !canEdit)}>
                <TextField label={label === 'team' ? 'Team name' : 'Pair name'} value={name} onChange={event => setName(event.target.value)}/>
                <TextField label='City' value={city} onChange={event => setCity(event.target.value)}/>
                {!registered ? <p className={Styles.hint}>You become the captain and the first player. The {label} takes a place immediately; the other players can be added later.</p> : null}
            </fieldset>
        </Group> : null}
        {registered && paired && entry ? <Group title='Players'>
            <TeamPlayers tournament={tournament} entry={entry} onChange={setTournament}/>
        </Group> : null}
        {entryId && entry ? <EntryActions tournament={tournament} entry={entry} onChange={setTournament}/> : null}
        {error ? <p className={Styles.error} role='alert'>{error}</p> : null}
        {!registered || canEdit ? <Button className={Styles.submit} disabled={!allowed || saving || (paired && (!name.trim() || !city.trim())) || (registered && !changed)} onClick={save}>
            {saving ? 'Saving…' : registered ? 'Save changes' : paired ? `Register ${label}` : 'Register for tournament'}
        </Button> : null}
    </div>
}

export default TournamentRegistration
