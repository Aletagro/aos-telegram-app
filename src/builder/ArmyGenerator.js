import {generatedMarker, rosterNote} from '../utilities/generatedRoster'
import Playstyle from './Playstyle'
import React, {useEffect, useMemo, useState} from 'react'
import {useLocation, useNavigate} from 'react-router-dom'
import {cloneDeep, sortBy} from 'lodash'
import {t, tr} from '../utilities/i18n'
import {getDropsCount, getWarnings, getWoundsCount} from '../utilities/utils'
import {navigationState, roster} from '../utilities/appState'
import RosterEasy from '../components/RosterEasy'
import SelectField from '../components/SelectField'
import {rosterSnapshot, snapshotAsList} from '../tournaments/rosterSnapshot'
import {clearRosterSession} from '../tournaments/rosterSession'
import useCollection from '../collection/useCollection'
import CollectionCheck from '../collection/CollectionCheck'
import Button from '../components/Button'
import ImageCard from '../components/ImageCard'
import Modal from '../components/Modal'
import {ModalActions, ModalButton} from '../components/ModalActions'
import ToggleRow from '../components/ToggleRow'
import {armyOptions, defaults, armySearch} from './generateArmy'
import styles from './styles/Generator.module.css'

const db = require('../utilities/db')

function ActionBar({children, onClick}) {
    return <div className={styles.bar}><Button onClick={onClick}>{children}</Button></div>
}

function Results({lists, original, apply, reroll, back}) {
    const [index, select] = useState(0)
    const list = lists[index]
    return <>
        <div className={styles.tabs}>
            {lists.map((item, i) => <button key={i} aria-pressed={i === index} onClick={() => select(i)}>
                {item.points.all} {t('pts')}<small>{getDropsCount(item)} {t('Drops')}</small>
            </button>)}
        </div>
        <RosterEasy original={original} roster={snapshotAsList(rosterSnapshot(list), {drops: getDropsCount(list), wounds: getWoundsCount(list)})}/>
        {getWarnings(list).map((text, i) => <small key={i}>{tr(text)}</small>)}
        <CollectionCheck roster={list}/>
        <div className={styles.pair}>
            <Button className={styles.resultAction} type="soft" onClick={back}>{t('Settings')}</Button>
            <Button className={styles.resultAction} type="soft" onClick={reroll}>{t('Generate again')}</Button>
        </div>
        <ActionBar onClick={() => apply(list)}>{t('Open in Builder')}</ActionBar>
    </>
}

function Settings({faction, state, catalog, rows, apply}) {
    const config = useMemo(() => armyOptions(faction, state.complete ? roster : null), [faction, state.complete])
    const {army, units, battleFormations} = config
    const [options, setOptions] = useState(() => ({
        ...defaults, limit: army.pointsLimit, pool: state.collection ? 'owned' : '',
        legends: Boolean(faction.isLegends || army.regiments.some(group => group.units.some(unit => unit.isLegends))),
        renown: !!army.regimentOfRenown, auxiliaries: !!army.auxiliaryUnits.length
    }))
    const [expanded, setExpanded] = useState(false)
    const [preferred, selectStyle] = useState('balanced')
    const [preview, setPreview] = useState(null)
    const examples = preview?.options === options && preview.rows === rows ? preview.examples : null
    const style = examples?.[preferred] ? preferred : 'balanced'
    const discover = !examples && (expanded || preferred !== 'balanced')
    const [lists, setLists] = useState(null)
    const [busy, setBusy] = useState(false)
    const [failure, setFailureState] = useState(null)
    const setFailure = (message, missing) => setFailureState({message, missing})
    const [choice, setChoice] = useState('')
    const change = patch => {
        setLists(null)
        setOptions({...options, ...patch})
    }
    const constraints = [...Object.keys(options.required), ...options.excluded]
    useEffect(() => {
        if (!busy && !discover) return
        const search = armySearch(config, catalog, rows, {...options, style, discover})
        let timer
        const run = () => {
            try {
                const start = performance.now()
                let step
                do {
                    step = search.next()
                } while (!step.done && performance.now() - start < 12)
                if (!step.done) {
                    timer = setTimeout(run, 0)
                    return
                }
                if (discover) {
                    const found = step.value.examples || {}
                    setPreview({options, rows, examples: found})
                    if (!found[preferred]) selectStyle('balanced')
                    return
                }
                const {lists, reason, missing} = step.value
                if (lists.length) setLists(lists)
                else if (examples?.[style]) setLists([cloneDeep(examples[style])])
                else setFailure(t(reason), missing)
                setBusy(false)
            } catch (error) {
                console.error(error)
                if (discover) setPreview({options, rows, examples: {}})
                setFailure(t('Try again'))
                setBusy(false)
            }
        }
        timer = setTimeout(run, 0)
        return () => clearTimeout(timer)
    }, [busy, config, catalog, rows, options, discover, examples, style, preferred])
    const generate = () => {
        if (!Number.isSafeInteger(+options.limit) || +options.limit <= 0 ||
            (options.drops !== '' && (!Number.isSafeInteger(+options.drops) || +options.drops < 1))) {
            return setFailure(t('Enter positive whole numbers for the points and drop limits.'))
        }
        if (army.points.all > +options.limit) return setFailure(t('Points limit') + ' · ' + army.points.all + ' / ' + options.limit)
        if (options.drops && getDropsCount(army) > +options.drops) return setFailure(t('Max drops') + ' · ' + getDropsCount(army) + ' / ' + options.drops)
        if (options.pool && !rows) return setFailure(t('Collection storage unavailable'))
        setLists(null)
        setBusy(true)
        window.scrollTo(0, 0)
    }
    if (busy) return <p role="status" className={styles.notice}>{t('Generating…')}</p>
    const applyResult = list => {
        if (state.complete) return apply(list)
        const note = {...rosterNote(list), generated: generatedMarker(list, style)}
        apply({...list, note: JSON.stringify(note)})
    }
    if (lists?.length) return <Results original={state.complete ? {...roster, regiments: army.regiments} : null}
        lists={lists} apply={applyResult} reroll={generate} back={() => setLists(null)}/>
    const toggle = (key, label, disabled) => <ToggleRow label={t(label)} checked={options[key]}
        disabled={disabled} onChange={() => change({[key]: !options[key]})}/>
    return <>
        {failure && <Modal visible title="Could not generate a list." onClose={() => setFailureState(null)} Content={() =>
            <div role="alert">
                <p>{failure.message}</p>
                {failure.missing && <ul className={styles.shortages}>
                    {failure.missing.map(({key, name, amount}) =>
                        <li key={key}><span>{name}</span><b>×{amount}</b></li>)}
                </ul>}
            </div>}/>}
        <section className={styles.card}>
            <h3>{faction.name}</h3>
            <div className={styles.body}>
                {state.complete && <small>{t('Your current selections will be kept.')} · {army.points.all} {t('pts')}</small>}
                <div className={styles.pair}>
                    <label>{t('Points limit')}<input type="number" inputMode="numeric" disabled={state.lockedLimit} min="1"
                        value={options.limit} onChange={e => change({limit: e.target.value})}/></label>
                    <label>{t('Max drops')}<input type="number" inputMode="numeric" placeholder={t('Any')} min="1"
                        value={options.drops} onChange={e => change({drops: e.target.value})}/></label>
                </div>
                <SelectField label={t('Models')} value={options.pool} onChange={pool => change({pool})}
                    options={[{value: '', label: t('No collection limit')}, ...['owned', 'assembled', 'painted'].map((value, i) => ({
                        value, label: t('My Collection') + ' · ' + t(['Owned', 'Assembled', 'Painted'][i])
                    }))]}/>
                {!!battleFormations.length && <SelectField label={t('Battle Formation')} disabled={!!army.battleFormation}
                    value={battleFormations.find(item => item.name === army.battleFormation)?.id || options.formation}
                    onChange={formation => change({formation})}
                    options={[{value: '', label: t('Any')}, ...battleFormations.map(item => ({value: item.id, label: item.name}))]}/>}
            </div>
        </section>
        <Playstyle examples={examples} selected={style} select={selectStyle}
            expanded={expanded} expand={() => setExpanded(!expanded)}/>
        <section className={styles.card}>
            <h3>{t('Units')}</h3>
            <div className={styles.body}>
                {constraints.map(id => <div key={id} className={styles.line}>
                    <span>{units.find(unit => unit.id === id)?.name}<small>{options.required[id] ? t('Required') : t('Excluded')}</small></span>
                    {options.required[id] && <input aria-label={t('Units')} type="number" min="1" inputMode="numeric"
                        value={options.required[id]} onChange={e => change({required: {...options.required, [id]: Math.max(1, Math.floor(+e.target.value))}})}/>}
                    <button aria-label={t('Remove')} onClick={() => {
                        const required = {...options.required}
                        delete required[id]
                        change({required, excluded: options.excluded.filter(value => value !== id)})
                    }}>×</button>
                </div>)}
                <SelectField label={t('Units')} value={choice} onChange={setChoice}
                    options={[{value: '', label: t('Choose unit')}, ...sortBy(units, 'name')
                        .filter(unit => !constraints.includes(unit.id))
                        .map(unit => ({value: unit.id, label: unit.name + ' · ' + unit.points + ' ' + t('pts')}))]}/>
                <div className={styles.pair}>
                    <Button disabled={!choice} size="sm" type="secondary" onClick={() => {
                        change({required: {...options.required, [choice]: 1}})
                        setChoice('')
                    }}>{t('Require')}</Button>
                    <Button disabled={!choice} size="sm" type="soft" onClick={() => {
                        change({excluded: [...options.excluded, choice]})
                        setChoice('')
                    }}>{t('Exclude')}</Button>
                </div>
            </div>
        </section>
        <details className={styles.card}>
            <summary>
                {t('More options')}
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor"
                    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M3 6l5 5 5-5"/>
                </svg>
            </summary>
            {toggle('legends', 'Legends', faction.isLegends)}
            {toggle('potential', 'Potential Legends')}
            {toggle('renown', 'Regiments of Renown', !!army.regimentOfRenown)}
            {toggle('auxiliaries', 'Auxiliary Units', !!army.auxiliaryUnits.length)}
        </details>
        <ActionBar onClick={generate}>{t(state.complete ? 'Complete my army' : 'Generate army list')}</ActionBar>
    </>
}

export default function ArmyGenerator() {
    const {state} = useLocation()
    const navigate = useNavigate()
    const {catalog, rows} = useCollection()
    const id = state?.factionId
    const [pending, setPending] = useState(null)
    const faction = db.data.faction_keyword.find(item => item.id === id)
    const apply = list => {
        if (!state?.complete && navigationState.isBuilder && (roster.allegianceId || roster.auxiliaryUnits.length)) {
            setPending(list)
        } else {
            openList(list)
        }
    }
    const openList = list => {
        setPending(null)
        if (!state?.complete) clearRosterSession()
        Object.assign(roster, cloneDeep(list))
        navigationState.isBuilder = true
        if (state?.complete) navigate(-1)
        else navigate('/builder', {replace: true, state: {title: list.allegiance, alliganceId: id}})
    }
    return <div className={'Chapter ' + styles.screen}>
        {!faction && <div>
            <h3>{t('Choose your Faction')}</h3>
            {catalog.sections.filter(item => !state?.collection ||
                catalog.models.some(model => model.armies.includes(item.id) && rows?.[model.key]?.owned)).map(item =>
                <ImageCard key={item.id} title={item.name} image={item.selectFactionImage} badge={item.isLegends ? 'Legends' : ''}
                    onClick={() => navigate('/armyGenerator', {state: {...state, factionId: item.id}})}/>)}
        </div>}
        {pending && <Modal visible title={t('Replace your current army list?')} onClose={() => setPending(null)}
            Content={() => <ModalActions>
                <ModalButton onClick={() => setPending(null)}>{t('No')}</ModalButton>
                <ModalButton type="danger" onClick={() => openList(pending)}>{t('Yes')}</ModalButton>
            </ModalActions>}/>}
        {faction && <Settings key={id} state={state || {}} faction={faction} rows={rows} catalog={catalog} apply={apply}/>}
    </div>
}
