import React, {useState} from 'react'
import {useNavigate} from 'react-router-dom'
import Button from '../components/Button'
import ToggleRow from '../components/ToggleRow'
import Modal from '../components/Modal'
import {ModalActions, ModalButton} from '../components/ModalActions'
import {Group} from '../components/RosterParts'
import {isOrganizer} from './model'
import {MOCK_USER_ID} from './mockData'
import {canDrop} from './registration'
import {updateTournamentEntry, removeTournamentEntry} from './repository'
import Styles from './Participants.module.css'

const EntryActions = ({tournament, entry, onChange}) => {
    const navigate = useNavigate()
    const [pending, setPending] = useState(null)
    const [error, setError] = useState('')
    if (!isOrganizer(tournament, MOCK_USER_ID)) return null
    const update = changes => {
        setError('')
        try {onChange(updateTournamentEntry(tournament.id, entry.id, changes))} catch (err) {setError(err.message)}
    }
    const confirm = () => {
        setError('')
        try {
            if (pending === 'remove') {
                removeTournamentEntry(tournament.id, entry.id)
                navigate(-1)
            } else onChange(updateTournamentEntry(tournament.id, entry.id, {active: entry.active === false}))
            setPending(null)
        } catch (err) {setError(err.message)}
    }
    return <>
        <Group title='Organizer actions'>
            <div className={Styles.actions}>
                <ToggleRow label='Entry fee paid' hint='An optional mark for the whole entry. It does not affect registration order.' checked={Boolean(entry.paid)} onChange={() => update({paid: !entry.paid})}/>
                <ToggleRow label='Active entry' checked={entry.active !== false} onChange={() => {setError(''); setPending('active')}}/>
                {canDrop(tournament) ? <Button type='danger' onClick={() => {setError(''); setPending('remove')}}>Remove entry</Button> : null}
                {error && !pending ? <p role='alert' className={Styles.error}>{error}</p> : null}
            </div>
        </Group>
        {pending ? <Modal visible title={pending === 'remove' ? 'Remove entry?' : entry.active === false ? 'Make entry active?' : 'Make entry inactive?'} onClose={() => setPending(null)} Content={() => <>
            <p>{pending === 'remove' ? 'The entry and its players will be removed from this tournament.' : 'Army lists and game history will be kept.'}</p>
            {error ? <p role='alert' className={Styles.error}>{error}</p> : null}
            <ModalActions><ModalButton onClick={() => setPending(null)}>Cancel</ModalButton><ModalButton type={pending === 'remove' ? 'danger' : 'primary'} onClick={confirm}>Confirm</ModalButton></ModalActions>
        </>}/> : null}
    </>
}
export default EntryActions
