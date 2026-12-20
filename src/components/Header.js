import {t} from '../utilities/i18n'
import React from 'react';
import {useTab} from '../navigation/TabContext'
import {useNavigate, useLocation} from 'react-router-dom';
import CompanionButton from './CompanionButton'
import {navigationState, lists, roster} from '../utilities/appState'
import Constants from '../Constants'
import {isVkMobile} from '../utilities/platform'
import Search from '../icons/search.svg'
import ArrowBack from '../icons/arrowBack.svg'
import Export from '../icons/export.svg'
import Home from '../icons/home.svg'
import RostersDownload from '../tournaments/RostersDownload'
import ReglamentDownload from '../tournaments/ReglamentDownload'
import {getTournament} from '../tournaments/repository'
import {canPreviewTournaments} from '../tournaments/access'

import forEach from 'lodash/forEach'

import Styles from './styles/Header.module.css'

const Header = () => {
    const navigate = useNavigate()
    const {root, tab, headerAction, ui: {search, isCollapseUnitsTypes, isCollapseRegimentAlliances}} = useTab()
    const {pathname, state} = useLocation()
    const rootTitle = {
        main: 'Age of Sigmar',
        builder: 'Builder',
        dashboard: 'Dashboard',
        collection: 'My Collection',
        tournaments: 'Tournaments'
    }[tab]
    const title = pathname.startsWith('/tournaments/create') ? 'Create Tournament' : state?.title || (pathname === root ? rootTitle : 'Age of Sigmar')

    const clearCollapseUnitsType = (_, key) => {
        isCollapseUnitsTypes[key] = false
    }

    const clearCollapseRegimentAlliance = (_, key) => {
        isCollapseRegimentAlliances[key] = false
    }

    const clearAppState = () => {
        if (pathname === '/builder') {
            navigationState.isBuilder = false
        } else if (pathname === '/search') {
            search.value = ''
            search.category = ''
            search.collapsed = {}
        } else if (pathname === '/units') {
            forEach(Constants.defaultIsCollapseUnitsTypes, clearCollapseUnitsType)
        } else if (pathname === '/regimentOfRenownList') {
            forEach(Constants.defaultIsCollapseRegimentAlliances, clearCollapseRegimentAlliance)
        } else if (pathname === '/lists') {
            lists.data = []
            lists.meta = {}
            lists.isFirstReq = true
            lists.filters = {all: true, points_limit: 2000}
        }
    }

    const handleGoBack = () => {
        navigate(-1)
        clearAppState()
    }

    const handleNavigateToSearch = () => {navigate('/search')}

    const handleNavigateToExport = () => {navigate('/export', {state: {title: 'Export List'}})}

    const handleNavigateToHome = () => {
        navigate('/')
        clearAppState()
    }

    const renderRightButton = () => {
        const playerPage = pathname === '/tournaments/player' || (pathname === '/tournaments/participant' && getTournament(state?.tournamentId)?.format === 'solo')
        if (playerPage) return headerAction?.type === 'player-share' ? <button id={Styles.rightButton} type='button' aria-label='Share player card' title='Share player card' aria-busy={headerAction.disabled} disabled={headerAction.disabled} onClick={headerAction.onClick}>
            <svg width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='white' strokeWidth='1.8' strokeLinecap='round' strokeLinejoin='round' aria-hidden='true'><path d='M12 16V3m-5 5 5-5 5 5M4 13v8h16v-8'/></svg>
        </button> : null
        switch (pathname) {
            case '/tournaments/rosters':
                return canPreviewTournaments() ? <RostersDownload id={Styles.rightButton} tournament={getTournament(state?.tournamentId)}/> : null
            case '/tournaments/reglament':
                return canPreviewTournaments() ? <ReglamentDownload
                    id={Styles.rightButton}
                    tournament={state?.previewTournament || getTournament(state?.tournamentId)}
                /> : null
            case '/collection/models':
            case '/collection':
                return headerAction?.type === 'collection-share' ? <button id={Styles.rightButton}
                    aria-label={t(headerAction.label || 'Export & backup')} onClick={headerAction.onClick}>
                    <img src={Export} alt=""/>
                </button> : null
            case '/armyGenerator':
            case '/search':
                return null
            case '/builder':
                return <div id={Styles.rightButtons}>
                    <CompanionButton source={roster} id={Styles.rightButton} className={Styles.companion} iconSize={24}/>
                    <button id={Styles.rightButton} onClick={handleNavigateToExport}><img src={Export} alt='' /></button>
                </div>
            default:
                return <div id={Styles.rightButtons}>
                    <button id={Styles.rightButton} onClick={handleNavigateToSearch}><img src={Search} alt='' /></button>
                    {pathname === root || pathname === '/export' || (tab === 'builder' && navigationState.isBuilder)
                        ? null
                        : <button id={Styles.rightButton} onClick={handleNavigateToHome}><img src={Home} alt='' /></button>
                    }
                </div>
        }
    }

    return <div id={Styles.header} className={isVkMobile ? Styles.vkMobile : undefined}>
        {pathname === root
            ? null
            : <button aria-label={t('Back')} id={Styles.leftButton} onClick={handleGoBack}><img src={ArrowBack} alt='' /></button>
        }
        <p id={Styles.title}>{t(title)}</p>
        {renderRightButton()}
    </div>
}

export default Header