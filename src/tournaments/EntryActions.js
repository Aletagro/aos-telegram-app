import React, {useState} from 'react'
import {useNavigate} from 'react-router-dom'
import Button from '../components/Button'
import ToggleRow from '../components/ToggleRow'
import Modal from '../components/Modal'
import {ModalActions, ModalButton} from '../components/ModalActions'
import Section from '../components/Section'
import {FORMAT, isOrganizer} from './model'
import {MOCK_USER_ID} from './mockData'
import {canDrop} from './registration'
import {updateTournamentEntry, removeTournamentEntry} from './repository'
import Styles from './Participants.module.css'

const EntryActions = ({tournament, entry, onChange}) => {
    const navigate = useNavigate()
    const [pending, setPending] = useState(null)
    const [error, setError] = useState('')
    if (!isOrganizer(tournament, MOCK_USER_ID)) return null
    const subject = tournament.format === FORMAT.SOLO ? 'player' : tournament.format === FORMAT.TEAM ? 'team' : 'pair'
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
        <Section title='Tournament participation'>
            <div className={Styles.organizerActions}>
                <ToggleRow label='Entry fee paid' hint={subject === 'player' ? undefined : `Applies to the whole ${subject}.`} checked={Boolean(entry.paid)} onChange={() => update({paid: !entry.paid})}/>
                <ToggleRow label={`${subject[0].toUpperCase()}${subject.slice(1)} active`} checked={entry.active !== false} onChange={() => {setError(''); setPending('active')}}/>
                {canDrop(tournament) ? <Button type='danger' onClick={() => {setError(''); setPending('remove')}}>Drop {subject}</Button> : null}
                {error && !pending ? <p role='alert' className={Styles.error}>{error}</p> : null}
            </div>
        </Section>
        {pending ? <Modal visible title={pending === 'remove' ? `Drop ${subject}?` : entry.active === false ? `Make ${subject} active?` : `Make ${subject} inactive?`} onClose={() => setPending(null)} Content={() => <>
            <p>{pending === 'remove' ? `This ${subject} will be dropped from the tournament.` : 'Army lists and game history will be kept.'}</p>
            {error ? <p role='alert' className={Styles.error}>{error}</p> : null}
            <ModalActions><ModalButton onClick={() => setPending(null)}>Cancel</ModalButton><ModalButton type={pending === 'remove' ? 'danger' : 'primary'} onClick={confirm}>Confirm</ModalButton></ModalActions>
        </>}/> : null}
    </>
}
export default EntryActions
