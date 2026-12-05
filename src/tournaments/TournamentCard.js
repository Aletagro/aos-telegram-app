import React, {useState} from 'react'
import {useNavigate} from 'react-router-dom'
import {STATUS, isOrganizer} from './model'
import {MOCK_USER_ID} from './mockData'
import defaultLogo from './defaultLogo.svg'
import Styles from './Tournaments.module.css'

const formatDate = value => value ? new Intl.DateTimeFormat('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
}).format(new Date(`${value}T12:00:00Z`)) : 'Date to be announced'

// Общие карточки для активных турниров, истории и каталога.
const TournamentCard = ({tournament}) => {
    const navigate = useNavigate()
    const [failedLogo, setFailedLogo] = useState(false)
    const organizer = isOrganizer(tournament, MOCK_USER_ID)
    const draft = tournament.status === STATUS.DRAFT
    return <button type='button' className={`${Styles.card} ${draft ? Styles.draft : ''}`} onClick={() => navigate('/tournaments/detail', {
        state: {title: tournament.name || 'Untitled tournament', tournamentId: tournament.id}
    })}>
        <img className={Styles.logo} src={!failedLogo && tournament.logoUrl ? tournament.logoUrl : defaultLogo} alt='' onError={() => setFailedLogo(true)}/>
        <span className={Styles.badges}>{organizer ? <span>Organizer</span> : null}{draft ? <span>Draft</span> : null}</span>
        <span className={Styles.caption}>
            <span className={Styles.name}>{tournament.name || 'Untitled tournament'}</span>
            <span className={Styles.meta}>{formatDate(tournament.startDate)}{tournament.endDate && tournament.endDate !== tournament.startDate ? ` – ${formatDate(tournament.endDate)}` : ''} {tournament.eventType === 'online' ? 'Online' : tournament.location.city}</span>
        </span>
    </button>
}

export default TournamentCard
