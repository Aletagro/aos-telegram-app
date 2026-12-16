import React from 'react'
import {useLocation} from 'react-router-dom'
import {canPreviewTournaments, canCreateTournament} from './access'
import {getMyTournaments, getPublicTournaments, getTournament} from './repository'
import MenuRow from '../components/MenuRow'
import SupportCard from '../components/SupportCard'
import TournamentTemplates from './TournamentTemplates'
import CreateTournament from './CreateTournament'
import Reglament, {ReglamentAppendix} from './ReglamentScreen'
import find from 'lodash/find'
import {getAppendices} from './appendices'
import TournamentCard from './TournamentCard'
import TournamentDetail from './TournamentDetail'
import {TournamentRosters, TournamentRoster, TournamentRosterSource} from './TournamentRosters'
import {TournamentPhotoList, TournamentPlayerPhotos} from './TournamentPhotos'
import TournamentPlayer from './TournamentPlayer'
import FirstRoundPairings, {RoundPairings} from './FirstRoundPairings'
import TournamentPreparation from './TournamentPreparation'
import OrganizerDashboard from './OrganizerDashboard'
import Challenges from './TournamentChallenges'
import {Participants, Participant} from './Participants'
import {FORMAT} from './model'
import TournamentRegistration from './TournamentRegistration'
import Styles from './Tournaments.module.css'

const Tournaments = () => {
    const {pathname, state} = useLocation()
    if (!canPreviewTournaments()) return null
    if (pathname === '/tournaments/reglament') {
        return <Reglament tournament={state?.previewTournament || getTournament(state?.tournamentId)}/>
    }
    if (pathname === '/tournaments/appendix') {
        return <ReglamentAppendix appendix={find(getAppendices(state?.teamSize), ['id', state?.appendixId])}/>
    }
    if (pathname === '/tournaments/new') return <TournamentTemplates/>
    if (pathname.startsWith('/tournaments/create')) return <CreateTournament/>
    if (pathname === '/tournaments/pairings') return <FirstRoundPairings key={state?.tournamentId} tournament={getTournament(state?.tournamentId)}/>
    if (pathname === '/tournaments/round') return <RoundPairings key={`${state?.tournamentId}:${state?.focusEntryId || ''}`} tournament={getTournament(state?.tournamentId)} focusEntryId={state?.focusEntryId}/>
    if (pathname === '/tournaments/preparation') return <TournamentPreparation key={state?.tournamentId} tournament={getTournament(state?.tournamentId)}/>
    if (pathname === '/tournaments/organizer') return <OrganizerDashboard key={state?.tournamentId} tournament={getTournament(state?.tournamentId)}/>
    if (pathname === '/tournaments/challenges') return <Challenges key={state?.tournamentId} tournament={getTournament(state?.tournamentId)}/>
    if (pathname === '/tournaments/player') return <TournamentPlayer key={`${state?.tournamentId}:${state?.playerId}`} tournament={getTournament(state?.tournamentId)} playerId={state?.playerId}/>
    if (pathname === '/tournaments/participants') return <Participants key={state?.tournamentId} tournament={getTournament(state?.tournamentId)}/>
    if (pathname === '/tournaments/participant') {
        const tournament = getTournament(state?.tournamentId)
        return tournament?.format === FORMAT.SOLO
            ? <Participant key={state?.entryId} tournament={tournament} entryId={state?.entryId}/>
            : <TournamentRegistration key={state?.entryId} tournament={tournament} entryId={state?.entryId}/>
    }
    if (pathname === '/tournaments/photo-validation') return <TournamentPhotoList key={state?.tournamentId} tournament={getTournament(state?.tournamentId)}/>
    if (pathname === '/tournaments/army-photos') return <TournamentPlayerPhotos key={`${state?.tournamentId}:${state?.playerId}`} tournament={getTournament(state?.tournamentId)} playerId={state?.playerId}/>
    if (pathname === '/tournaments/rosters') return <TournamentRosters key={state?.tournamentId} tournament={getTournament(state?.tournamentId)}/>
    if (pathname === '/tournaments/roster') return <TournamentRoster key={`${state?.tournamentId}:${state?.playerId}`} tournament={getTournament(state?.tournamentId)} playerId={state?.playerId}/>
    if (pathname === '/tournaments/roster-source') return <TournamentRosterSource tournament={getTournament(state?.tournamentId)} playerId={state?.playerId}/>
    if (pathname === '/tournaments/registration') {
        return <TournamentRegistration key={state?.tournamentId} tournament={getTournament(state?.tournamentId)}/>
    }
    if (pathname === '/tournaments/detail') {
        return <TournamentDetail key={state?.tournamentId} tournament={getTournament(state?.tournamentId)}/>
    }
    const catalog = pathname === '/tournaments/catalog'
    const archive = pathname === '/tournaments/archive'
    const items = catalog ? getPublicTournaments() : getMyTournaments(archive)
    return <div id='column' className='Chapter'>
        <div className={Styles.grid}>
            {items.map(item => <TournamentCard key={item.id} tournament={item}/>)}
        </div>
        {!catalog && !archive ? <div className={Styles.links}>
            <MenuRow title='Your history' navigateTo='tournaments/archive'/>
            <MenuRow title='Find tournaments' navigateTo='tournaments/catalog'/>
            <MenuRow title='Create tournament' navigateTo='tournaments/new' disabled={!canCreateTournament()} text={!canCreateTournament() ? 'A subscription is needed to host more than one active tournament.' : undefined}/>
        </div> : null}
        {!catalog && !archive ? <SupportCard tournament/> : null}
    </div>
}

export default Tournaments
