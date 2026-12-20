import React, {useLayoutEffect, useState} from 'react'
import {useLocation, useNavigate} from 'react-router-dom'
import {orderBy} from 'lodash'
import {useTab} from '../navigation/TabContext'
import {t} from '../utilities/i18n'
import Accordion from '../components/Accordion'
import Button from '../components/Button'
import ImageCard from '../components/ImageCard'
import Editor, {Counter, labels} from './Editor'
import {armyModels, armyPoints, armyStats, modelSections, squadSize} from './catalog'
import {addSet, changeCount, counters, empty, saveCollection, total} from './storage'
import CollectionCard from './CollectionCard'
import Backup from './Backup'
import useCollection from './useCollection'
import styles from './Collection.module.css'

const shortcuts = [
    {mode: 'manifestations', title: 'Manifestations'},
    {mode: 'regiments', title: 'Regiments of Renown'}
]

const prompts = {
    assembled: [
        'Every army starts with a single model.',
        'Got ten minutes? Build a hero.',
        'Clippers ready? Your reinforcements await.',
        'Pick a sprue and start with one pair of boots.',
        'Who gets the first spot on your shelf?'
    ],
    painted: [
        'Your grey miniatures are waiting for a splash of colour.',
        'Next tournament coming up? Start with your general.',
        'One brush, one colour, one model. Give it a go!',
        'Dust off your brushes. The Mortal Realms need colour.',
        'What colour will your first shield be?'
    ]
}

function EmptyProgress({field, onClick, action}) {
    const [message] = useState(() => {
        const options = prompts[field]
        return options[Math.floor(Math.random() * options.length)]
    })
    return <div className={styles.motivation}>
        <svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor"
            strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {field === 'painted'
                ? <path d="M9 14C12 8 19 1 21 3S16 13 11 16M11 16c1 5-6 6-9 5 4-2 1-8 7-7z"/>
                : <path d="M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5V14"/>}
        </svg>
        <p>{t(message)}</p>
        <Button size="sm" type="secondary" onClick={onClick}>{t(action)}</Button>
    </div>
}

function profileCost(unit) {
    if (unit?.points == null) return null
    return unit.points + ' ' + t('pts')
}

function ModelRow({model, row = empty, change, edit, allegianceId, loreId}) {
    const navigate = useNavigate()
    const unit = model.unit
    const showScroll = () => navigate('/warscroll', {state: {title: unit.name, unit, allegianceId, loreId}})
    return <div className={styles.row}>
        <button className={styles.model} onClick={unit ? showScroll : edit}>
            {unit?.rowImage && <img alt="" src={unit.rowImage} loading="lazy"/>}
            <span>
                <strong>{unit?.name || model.name}</strong>
                <small>{[
                    unit?.isLegends && 'Legends',
                    model.amount ? model.amount + ' ' + t('Models') : profileCost(unit),
                    row.owned > 0 && t('Painted') + ' ' + row.painted + '/' + row.owned,
                    row.wishlist > 0 && t('Wishlist') + ' ' + row.wishlist
                ].filter(Boolean).join(' · ')}</small>
            </span>
        </button>
        <button className={styles.edit} aria-label={t('Edit') + ' · ' + model.name} onClick={edit}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
                <path d="m4 16 12-12a2.8 2.8 0 0 1 4 4L8 20l-5 1 1-5Z M14 6l4 4"/>
            </svg>
        </button>
        {row.owned
            ? <Counter label={model.name} value={row.owned} change={change}/>
            : <Button className={styles.quick} size="sm" type="secondary" onClick={() => change(squadSize(unit))}>
                {t('Add')}
            </Button>}
    </div>
}

function Progress({label, value, owned, queue, remaining}) {
    const percent = Math.floor(value * 100 / owned)
    return <div>
        <div className={styles.progressLabel}>{label} {percent}%</div>
        <progress className={styles.progress} max={owned} value={value} aria-label={label}/>
        {remaining > 0 && <div className={styles.queue}>{queue} ({remaining})</div>}
    </div>
}

function overview(models, counts, armyId, catalog) {
    const scoped = armyId ? Object.fromEntries(models.map(({key}) => [key, counts[key]]).filter(([, row]) => row)) : counts
    const totals = Object.fromEntries(counters.map(field => [field, total(scoped, field)]))
    const army = catalog.sections.find(item => item.id === armyId)
    const range = army ? models.length : 0
    const collected = range ? Object.values(scoped).filter(row => row.owned > 0).length : 0
    return {...totals, range, collected, complete: range > 0 && collected === range,
        title: army?.name || t(armyId ? 'Other' : 'My Collection'), image: army?.selectFactionImage,
        points: armyPoints(models, scoped)}
}

function Summary({stats, open, armyId}) {
    const {owned, assembled, painted, range, collected, complete, points, image} = stats
    return <section className={styles.summary + (complete ? ' ' + styles.complete : '')}>
        <div className={styles.overview} style={armyId && image ? {
            backgroundImage: 'linear-gradient(110deg, #100d07e8, #100d07ad), url("' + image + '")'
        } : undefined}>
            <strong>≈ {points} {t('pts')}</strong>
            {range > 0 && <div className={styles.range}>
                <div>{t('Model range')} {complete && '✦ '}{collected} / {range}</div>
                <progress className={styles.progress} max={range} value={collected} aria-label={t('Model range')}/>
            </div>}
            {owned > 0 && <div className={styles.progressGrid}>
                <Progress label={t('Assembled')} value={assembled} owned={owned}
                    queue={t('To assemble')} remaining={owned - assembled}/>
                <Progress label={t('Painted')} value={painted} owned={owned}
                    queue={t('Ready to paint')} remaining={assembled - painted}/>
            </div>}
        </div>
        <div className={styles.stats}>
            {counters.map(field => <button key={field} onClick={() => open(t(labels[field]), field, armyId)}>
                <strong>{stats[field]}</strong>{t(labels[field])}
            </button>)}
        </div>
    </section>
}

function ArmyCards({catalog, counts, home, open}) {
    const assigned = new Set()
    const cards = catalog.sections.map(army => {
        const members = armyModels(catalog, army.id)
        members.forEach(model => assigned.add(model.key))
        return {...army, ...armyStats(members, counts)}
    })
    const rest = Object.entries(counts).filter(([key, row]) => row.owned && !assigned.has(key))
    const extra = rest.map(([key]) => catalog.byName[key] || {key})
    if (home && extra.length) cards.push({name: t('Other'), id: 'other', ...armyStats(extra, counts)})
    if (!home && catalog.other.length) cards.push({name: t('Other'), id: 'other', ...armyStats(catalog.other, counts)})
    return orderBy(cards, [army => Boolean(army.owned), 'name'], ['desc', 'asc'])
        .filter(army => !home || army.owned)
        .map(army => <ImageCard key={army.id} title={army.name} image={army.selectFactionImage}
            badge={army.isLegends ? 'Legends' : ''}
            subtitle={army.owned ? army.owned + ' ' + t('Models') + ' · ≈ ' + army.points + ' ' + t('pts') : null}
            onClick={() => open(army.name, home ? 'mine' : 'army', army.id)}/>)
}

function SetActions({members, add}) {
    return <div className={styles.links}>
        <Button size="sm" onClick={() => add(members, 'owned')}>{t('Add all')}</Button>
        <Button size="sm" type="secondary" onClick={() => add(members, 'wishlist')}>+ {t('Wishlist')}</Button>
    </div>
}

export default function Collection() {
    const {key} = useLocation()
    const {catalog, rows} = useCollection()
    return <CollectionScreen key={key} catalog={catalog} rows={rows}/>
}

function CollectionScreen({catalog, rows}) {
    const {state, key} = useLocation()
    const navigate = useNavigate()
    const {ui, setHeaderAction} = useTab()
    const [wishlistKeys] = useState(() => new Set(Object.keys(rows || {}).filter(id => rows[id].wishlist)))
    const [error, setError] = useState(false)
    const [editing, setEditing] = useState(null)
    const [dialog, setDialog] = useState(null)
    const [collapsed, setCollapsed] = useState(ui.collectionCollapsed?.[key] || {})
    const toggle = (id, open) => {
        const next = {...collapsed, [id]: open}
        ui.collectionCollapsed = {...ui.collectionCollapsed, [key]: next}
        setCollapsed(next)
    }
    const mode = state?.mode
    useLayoutEffect(() => {
        if ((mode && mode !== 'mine') || !setHeaderAction) return
        setHeaderAction({type: 'collection-share', label: mode ? 'Collection card' : 'Export & backup',
            onClick: () => setDialog(mode ? 'card' : 'backup')})
        return () => setHeaderAction(null)
    }, [mode, setHeaderAction])
    const open = (title, mode, id) => navigate('/collection/models', {state: {title, mode, id}})
    const commit = next => {
        try {
            saveCollection(next)
            setError(false)
            setEditing(null)
            setDialog(null)
        } catch {
            setEditing(null)
            setDialog(null)
            setError(true)
        }
    }
    const warning = <p role="alert" className={styles.error}>{t('Collection storage unavailable')}</p>
    if (!rows && dialog !== 'backup') return <div className="Chapter">{warning}
        <Button onClick={() => setDialog('backup')}>{t('Restore backup')}</Button>
    </div>

    const counts = rows || {}
    const group = mode === 'regiment' && catalog.groups.find(item => item.id === state.id)
    const home = !mode
    const browsing = mode === 'catalog'
    const mine = mode === 'mine'
    const armyId = mine || mode === 'army' || counters.includes(mode) ? state.id : undefined
    const allegianceId = armyId === 'other' ? undefined : armyId
    let models = catalog.models
    if (group) models = group.members
    else if (allegianceId) models = armyModels(catalog, allegianceId)
    else if (mode === 'army') models = catalog.other
    else if (mine || counters.includes(mode)) {
        models = Object.entries(counts).map(([key, row]) => catalog.byName[key] || {...row, key})
        if (armyId === 'other') models = models.filter(model => !catalog.sections.some(army => model.armies?.includes(army.id)))
    }
    const stats = home || mine ? overview(models, counts, armyId, catalog) : null
    const field = mine ? 'owned' : mode
    const results = counters.includes(field) ? models.filter(model =>
        counts[model.key]?.[field] || (field === 'wishlist' && counts[model.key]?.owned && wishlistKeys.has(model.key))
    ) : models
    const add = (members, field) => commit(addSet(counts, members, field))
    const renderModel = (model, loreId) => <ModelRow key={model.key} model={model} row={counts[model.key]}
        allegianceId={allegianceId} loreId={loreId} edit={() => setEditing(model)}
        change={value => commit(changeCount(counts, model, 'owned', value))}/>

    const renderSections = () => {
        const isLore = mode === 'manifestations'
        const sections = isLore ? catalog.lores : modelSections(results)
        if (!sections.length && prompts[mode]) {
            const hasModels = models.some(model => counts[model.key]?.owned)
            const action = hasModels ? 'Owned' : 'Add miniatures'
            return <EmptyProgress field={mode} action={action}
                onClick={() => open(t(action), hasModels ? 'owned' : 'catalog', armyId)}/>
        }
        if (!sections.length) return <p>{t('No results found')}</p>
        return sections.map(section => {
            const id = section.id || section.title
            const expanded = !(collapsed[id] ?? isLore)
            return <Accordion key={id} title={section.title || section.name} subtitle={section.faction}
                expanded={expanded} onChangeExpand={() => toggle(id, expanded)}>
                {expanded && <>
                    {isLore && id !== 'other' && <SetActions members={section.members} add={add}/>}
                    {section.members.map(model => renderModel(model, isLore ? section.id : undefined))}
                </>}
            </Accordion>
        })
    }

    return <div id="column" className="Chapter">
        {(home || mine) && <Summary stats={stats} open={open} armyId={armyId}/>}
        {home && !stats.owned && <p className={styles.empty}>{t('Your collection is empty')}</p>}
        {(home || (mine && allegianceId && !stats.complete)) && <Button className={styles.add}
            onClick={() => home ? open(t('Add miniatures'), 'catalog') : open(stats.title, 'army', allegianceId)}>
            {t('Add miniatures')}
        </Button>}
        {((home && stats.owned > 0) || (mine && allegianceId)) && <Button className={styles.add} type="secondary"
            onClick={() => navigate('/armyGenerator', {state: {title: 'Army Generator', collection: true, factionId: allegianceId}})}>
            {t('Generate army list')}
        </Button>}
        {error && <div className={styles.warning}>{warning}</div>}
        {browsing ? <>
            <div className={styles.links}>
                {shortcuts.map(({title, mode}) =>
                    <Button key={title} size="sm" type="soft"
                        onClick={() => open(t(title), mode)}>{t(title)}</Button>)}
            </div>
            <ArmyCards catalog={catalog} counts={counts} open={open}/>
        </> : home ? <>
            <ArmyCards catalog={catalog} counts={counts} home open={open}/>
        </> : mode === 'regiments' ? <>
            {catalog.alliances.map(({title, regiments}) => {
                const expanded = !collapsed[title]
                return <Accordion key={title} title={t(title)} expanded={expanded} onChangeExpand={() => toggle(title, expanded)}>
                    {expanded && regiments.map(item => <ImageCard key={item.id} title={item.name} image={item.image}
                        onClick={() => open(item.name, 'regiment', item.id)}/>)}
                </Accordion>
            })}
        </> : <>
            {group && <SetActions members={group.members} add={add}/>}
            {renderSections()}
        </>}
        {editing && <Editor model={editing} rows={counts} close={() => setEditing(null)} save={commit}/>}
        {dialog === 'card' && stats && <CollectionCard stats={stats} close={() => setDialog(null)}/>}
        {dialog === 'backup' && <Backup rows={rows} catalog={catalog} restore={commit}
            showCard={stats?.owned ? () => setDialog('card') : null} close={() => setDialog(null)}/>}
    </div>
}
