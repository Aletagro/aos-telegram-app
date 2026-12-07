import React, {useState} from 'react'
import compact from 'lodash/compact'
import some from 'lodash/some'
import {main} from '../utilities/appState'
import {fetchPlayerByCode} from '../utilities/playerCode'
import Button from '../components/Button'
import TextField from '../components/TextField'
import {MOCK_USER_ID} from './mockData'
import {hasRegistration} from './registration'
import {addTeamPlayer, linkTeamPlayer} from './repository'
import {participantName} from './participantUtils'
import Styles from './TournamentRegistration.module.css'

const AddPlayer = ({tournament, entry, guest, onChange, onClose, onSubmit, submitLabel = 'Add player', showCity = !entry}) => {
    const [mode, setMode] = useState('code')
    const [code, setCode] = useState('')
    const [candidate, setCandidate] = useState(null)
    const [firstname, setFirstname] = useState('')
    const [lastname, setLastname] = useState('')
    const [city, setCity] = useState('')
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
            const profile = mode === 'code' ? candidate : {firstname: firstname.trim(), lastname: lastname.trim(), city: city.trim()}
            const updated = onSubmit ? onSubmit(profile) : guest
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
        </div> : <p className={Styles.hint}>Link an account to {participantName(guest)}. Their army list and results will be kept.</p>}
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
                {showCity ? <TextField label='City (optional)' value={city} onChange={event => setCity(event.target.value)}/> : null}
            </>}
        </fieldset>
        {error ? <p role='alert' className={Styles.error}>{error}</p> : null}
        <Button disabled={finding || saving || (mode === 'code' ? !candidate : !firstname.trim() || !lastname.trim())} onClick={add}>
            {saving ? 'Saving…' : guest ? 'Link profile' : submitLabel}
        </Button>
    </div>
}

export default AddPlayer
