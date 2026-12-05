import React, {useState} from 'react'
import {useNavigate} from 'react-router-dom'
import {main} from '../utilities/appState'
import {Group} from '../components/RosterParts'
import InfoNote from '../components/InfoNote'
import Button from '../components/Button'
import {getCreatedTournaments, saveDraft} from './repository'
import {templates, applyTemplate} from './templates'
import {deviceTimeZone} from './timeZones'
import {canCreateTournament} from './access'
import {hasTournamentSubscription} from '../utilities/support'
import {defaultSettings} from './settings'
import {FORMAT, STATUS} from './model'
import {MOCK_USER_ID} from './mockData'
import Styles from './CreateTournament.module.css'

const TournamentTemplates = () => {
    const navigate = useNavigate()
    const [error, setError] = useState('')
    const available = canCreateTournament()
    const begin = (templateId, source) => {
        if (!canCreateTournament()) {setError('A subscription is needed to host more than one active tournament.'); return}
        let draft = {id: null, name: '', eventType: 'in-person', timeZone: deviceTimeZone(), format: FORMAT.SOLO, teamSize: null, status: STATUS.DRAFT,
            createdWithSubscription: hasTournamentSubscription(main.user), creatorId: MOCK_USER_ID, organizerIds: [], participantUserIds: [],
            location: {country: main.user?.country || '', city: '', address: ''},
            startDate: null, endDate: null, contact: '', logoUrl: null, settings: defaultSettings(FORMAT.SOLO)}
        if (templateId) draft = applyTemplate(draft, templateId)
        if (source) draft = {...draft, name: `${source.name || 'Untitled tournament'}-2`, format: source.format,
            teamSize: source.teamSize, eventType: source.eventType || 'in-person', timeZone: source.timeZone || deviceTimeZone(), logoUrl: source.logoUrl, location: {...source.location},
            settings: {...defaultSettings(source.format, source.teamSize || 4), ...JSON.parse(JSON.stringify(source.settings)), rulesFreezeDate: '', rosterDeadline: ''}}
        try {
            const saved = saveDraft({...draft, formatLocked: false, wizard: {maxStep: 1}})
            navigate('/tournaments/create/1', {state: {title: 'Create Tournament', tournamentId: saved.id}})
        } catch { setError('Could not create the draft. Please free up storage and try again.') }
    }
    const own = getCreatedTournaments()
    return <div id='column' className={`Chapter ${Styles.wizardPage}`}>
        <InfoNote>Choose preset settings for your tournament, or create a new tournament from scratch.</InfoNote>
        {own.length ? <Group title='Your tournaments'>
            {own.map(item => <Button key={item.id} className={Styles.templateButton} type='secondary' disabled={!available} onClick={() => begin(null, item)}>{item.name || 'Untitled tournament'}</Button>)}
        </Group> : null}
        <Group title='Tournament templates'>
            {templates.map(item => <Button key={item.id} className={Styles.templateButton} type='secondary' disabled={!available} onClick={() => begin(item.id)}>{item.name}</Button>)}
        </Group>
        {!available ? <InfoNote>A subscription is needed to host more than one active tournament. You can continue editing your existing draft.</InfoNote> : null}
        {error ? <p role='alert' className={Styles.error}>{error}</p> : null}
        <div className={Styles.bottomBar}><Button disabled={!available} onClick={() => begin()}>Create New Tournament</Button></div>
    </div>
}
export default TournamentTemplates
