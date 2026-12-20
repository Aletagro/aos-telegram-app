import React, {useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react'
import {MemoryRouter, UNSAFE_NavigationContext as NavigationContext, useLocation} from 'react-router-dom'
import {ToastContainer} from 'react-toastify'
import {TabContext, createTabUiState} from './TabContext'
import {t} from '../utilities/i18n'
import './tabs.css'
import {rosterSession, clearRosterSession} from '../tournaments/rosterSession'
import {canPreviewTournaments} from '../tournaments/access'

export const TABS = [
    {id: 'main', root: '/', label: 'Main', icon: 'home'},
    {id: 'builder', root: '/userLists', label: 'Builder', icon: 'banner'},
    {id: 'dashboard', root: '/dashboard', label: 'Dashboard', icon: 'swords'},
    {id: 'collection', root: '/collection', label: 'Collection', icon: 'collection'},
    {id: 'tournaments', root: '/tournaments', label: 'Tournaments', icon: 'trophy'},
]
const builderPaths = new Set(['/userLists', '/builder', '/chooseGrandAlliance', '/chooseFaction', '/addUnit', '/chooseEnhancement', '/builderChooseTacticsCard', '/builderGreatPlanStages', '/chooseOption', '/chooseWeapon', '/export', '/pasteList'])
const dashboardPaths = new Set(['/dashboard', '/gameSetup', '/gameChooseArmy', '/gameMission', '/gameHistory', '/game'])
export const getRouteTab = pathname => {
    if (pathname === '/collection' || pathname === '/collection/models') return 'collection'
    return pathname?.startsWith('/tournaments') ? 'tournaments' : builderPaths.has(pathname) ? 'builder' : dashboardPaths.has(pathname) ? 'dashboard' : pathname === '/' ? 'main' : null
}

function Stack({tab, active, onOpen, controllers, children}) {
    const context = useContext(NavigationContext)
    const location = useLocation()
    const positions = useRef(new Map())
    const [ui] = useState(createTabUiState)
    const [headerAction, setHeaderAction] = useState(null)
    const positionKey = location.pathname.startsWith('/tournaments/create/') ? `${location.pathname}:${location.state?.tournamentId || ''}` : location.key
    const currentKey = useRef(positionKey)
    const currentLocation = useRef(location)
    const activeRef = useRef(active)
    const remember = useCallback(() => {
        if (activeRef.current) positions.current.set(currentKey.current, window.scrollY)
    }, [])
    const navigator = useMemo(() => {
        const route = (method) => (to, state, options) => {
            remember()
            const pathname = typeof to === 'string' ? to.split(/[?#]/)[0] : to.pathname
            const tournamentEditor = tab.id === 'tournaments' && rosterSession.target && builderPaths.has(pathname) && pathname !== '/userLists'
            const target = tournamentEditor ? tab.id : getRouteTab(pathname)
            if (target && target !== tab.id) {
                onOpen(target, {...(typeof to === 'string' ? {pathname: to} : to), state})
            } else {
                // Обновление состояния текущего экрана не создаёт новую позицию прокрутки.
                // Это важно перед открытием правил: форма сохраняет свой черновик через replace.
                const current = currentLocation.current
                const sameLocation = method === 'replace' && typeof to !== 'string' &&
                    to.pathname === current.pathname && (to.search || '') === current.search && (to.hash || '') === current.hash
                context.navigator[method](sameLocation ? {...to, key: current.key} : to, state, options)
            }
        }
        return {...context.navigator, get index() {return context.navigator.index}, push: route('push'), replace: route('replace'), go: (delta) => {
            remember()
            if (tab.id === 'tournaments' && rosterSession.target && context.navigator.index + delta <= rosterSession.target.sourceIndex) clearRosterSession()
            const current = currentLocation.current
            const wizard = current.pathname.match(/^\/tournaments\/create\/([2-4])$/)
            if (wizard && delta < 0) {
                context.navigator.replace({pathname: `/tournaments/create/${Math.max(1, Number(wizard[1]) + delta)}`}, current.state)
            } else context.navigator.go(delta)
        }}
    }, [context.navigator, onOpen, remember, tab.id])

    useLayoutEffect(() => { currentLocation.current = location }, [location])

    useLayoutEffect(() => {
        currentKey.current = positionKey
        activeRef.current = active
        controllers.current[tab.id] = remember
        if (active) window.scrollTo(0, positions.current.get(positionKey) || 0)
    }, [active, location.key, positionKey, controllers, remember, tab.id])

    useEffect(() => {
        if (!active) return
        const back = window.Telegram?.WebApp?.BackButton
        const handler = () => navigator.go(-1)
        if (location.pathname === tab.root) back?.hide()
        else back?.show()
        back?.onClick(handler)
        return () => { back?.offClick(handler) }
    }, [active, location.pathname, navigator, tab.root])

    const navigationContext = useMemo(() => ({...context, navigator}), [context, navigator])
    const resetStack = useCallback(() => onOpen(tab.id, null, [tab.root]), [onOpen, tab.id, tab.root])
    const tabContext = useMemo(() => ({active, root: tab.root, tab: tab.id, ui, resetStack, headerAction, setHeaderAction}), [active, tab, ui, resetStack, headerAction])
    return <TabContext.Provider value={tabContext}>
        <NavigationContext.Provider value={navigationContext}>
            {children}
            {tab.id === 'tournaments' ? <ToastContainer containerId='tournament-rosters'/> : null}
        </NavigationContext.Provider>
    </TabContext.Provider>
}

function TabIcon({name}) {
    if (name === 'collection') return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 2 2 7l10 5 10-5-10-5ZM2 7v10l10 5 10-5V7M12 12v10M7 4.5l10 5V14"/>
    </svg>
    if (name === 'trophy') return <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.7' strokeLinecap='round' strokeLinejoin='round' aria-hidden='true'><path d='M7 3h10v6a5 5 0 0 1-10 0V3ZM7 5H3v2a4 4 0 0 0 4 4M17 5h4v2a4 4 0 0 1-4 4M12 14v6M8 21h8'/></svg>
    return <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.7' strokeLinecap='round' strokeLinejoin='round' aria-hidden='true'>
        {name === 'home' ? <><path d='m3 10 9-7 9 7v11H3Z'/><path d='M9 21v-8h6v8'/></> : name === 'banner' ? <><path d='M2 4h20M12 1v3M12 16v7'/><path d='M4 4h16v15l-8-3-8 3V4Z'/></> : <><path d='m14.5 17.5 3-3L4 1H1v3l13.5 13.5ZM13 19l6-6M16 16l4 4M19 21l2-2M14.5 6.5 20 1h3v3l-5.5 5.5M5 13l6 6M8 16l-4 4M3 19l2 2'/></>}
    </svg>
}

export default function TabShell({children}) {
    const tabs = TABS.filter(tab => tab.id !== 'tournaments' || canPreviewTournaments())
    const [active, setActive] = useState('main')
    const activeId = useRef('main')
    // Посещённые табы остаются смонтированными. Сброс таба меняет только ключ его роутера.
    const [workspaces, setWorkspaces] = useState({main: {version: 0, entries: ['/']}})
    const controllers = useRef({})
    const [keyboard, setKeyboard] = useState(false)
    useEffect(() => {
        const viewport = window.visualViewport
        if (!viewport) return
        let baseline = viewport.height
        const update = () => {
            const editing = document.activeElement?.matches('input, textarea, [contenteditable="true"]')
            if (!editing) baseline = Math.max(baseline, viewport.height)
            setKeyboard(Boolean(editing && baseline - viewport.height > 140))
        }
        viewport.addEventListener('resize', update)
        document.addEventListener('focusout', update)
        return () => {
            viewport.removeEventListener('resize', update)
            document.removeEventListener('focusout', update)
        }
    }, [])
    const open = useCallback((target, destination, stackEntries) => {
        if (target === 'tournaments' && !canPreviewTournaments()) return
        const current = activeId.current
        controllers.current[current]?.()
        document.activeElement?.blur?.()
        const root = TABS.find(tab => tab.id === target).root
        setWorkspaces(previous => {
            if (!destination && !stackEntries && previous[target] && target !== current) return previous
            const entries = stackEntries || (destination && destination.pathname !== root ? [root, destination] : [root])
            return {...previous, [target]: {version: (previous[target]?.version || 0) + 1, entries}}
        })
        activeId.current = target
        setKeyboard(false)
        setActive(target)
    }, [])
    return <div className={`app-tabs${keyboard ? ' app-tabs--keyboard' : ''}`}>
        {tabs.map(tab => workspaces[tab.id] && <section key={tab.id} hidden={active !== tab.id} aria-label={t(tab.label)}>
            <MemoryRouter key={workspaces[tab.id].version} initialEntries={workspaces[tab.id].entries}>
                <Stack tab={tab} active={active === tab.id} onOpen={open} controllers={controllers}>{children}</Stack>
            </MemoryRouter>
        </section>)}
        <nav className='app-tabbar' aria-label={t('Navigation')} hidden={keyboard}>
            {tabs.map(tab => <button key={tab.id} type='button' aria-current={active === tab.id ? 'page' : undefined} onClick={() => open(tab.id)}>
                <TabIcon name={tab.icon}/><span>{t(tab.label)}</span>
            </button>)}
        </nav>
    </div>
}
