import React from 'react'
import {useLocation} from 'react-router-dom'
import {canPreviewTournaments, canCreateTournament} from './access'
import {getMyTournaments, getPublicTournaments, getTournament} from './repository'
import {FORMAT, STATUS} from './model'
import MenuRow from '../components/MenuRow'
import SupportCard from '../components/SupportCard'
import TournamentTemplates from './TournamentTemplates'
import CreateTournament from './CreateTournament'
import Reglament, {ReglamentAppendix} from './ReglamentScreen'
import find from 'lodash/find'
import {getAppendices} from './appendices'
import {MOCK_USER_ID} from './mockData'
import {Facts, Fact} from '../components/RosterParts'
import TournamentCard from './TournamentCard'
import Styles from './Tournaments.module.css'

const formats = {[FORMAT.SOLO]: 'Singles', [FORMAT.DOUBLES]: 'Doubles', [FORMAT.TEAM]: 'Teams'}
const statuses = {[STATUS.DRAFT]: 'Draft', [STATUS.REGISTRATION]: 'Registration open', [STATUS.RUNNING]: 'In progress', [STATUS.FINISHED]: 'Finished', [STATUS.CANCELLED]: 'Cancelled'}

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
    const catalog = pathname === '/tournaments/catalog'
    const archive = pathname === '/tournaments/archive'
    const detail = pathname === '/tournaments/detail'
    const items = catalog ? getPublicTournaments() : getMyTournaments(archive)
    const tournament = detail ? getTournament(state?.tournamentId) : null
    return <div id='column' className='Chapter'>
        {detail ? tournament ? <>
            <h3>{tournament.name || 'Untitled tournament'}</h3>
            {tournament.status === STATUS.DRAFT && tournament.creatorId === MOCK_USER_ID ? <MenuRow title='Edit draft' navigateTo='tournaments/create/1' state={{tournamentId: tournament.id}}/> : null}
            <MenuRow title='Reglament' navigateTo='tournaments/reglament' state={{tournamentId: tournament.id}}/>
            <Facts>
                <Fact label='Format' value={formats[tournament.format]}/>
                <Fact label='Status' value={statuses[tournament.status]}/>
                <Fact label='City' value={tournament.location.city}/>
            </Facts>
        </> : <p>Tournament not found</p> : <>
            <div className={Styles.grid}>
                {items.map(item => <TournamentCard key={item.id} tournament={item}/>)}
            </div>
            {!catalog && !archive ? <div className={Styles.links}>
                <MenuRow title='Your history' navigateTo='tournaments/archive'/>
                <MenuRow title='Find tournaments' navigateTo='tournaments/catalog'/>
                <MenuRow title='Create tournament' navigateTo='tournaments/new' disabled={!canCreateTournament()} text={!canCreateTournament() ? 'A subscription is needed to host more than one active tournament.' : undefined}/>
            </div> : null}
            {!catalog && !archive ? <SupportCard tournament/> : null}
        </>}
    </div>
}

export default Tournaments
