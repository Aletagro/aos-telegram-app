import React, {useMemo, useState} from 'react'
import {useNavigate} from 'react-router-dom'
import {escapeRegExp, map, uniq} from 'lodash'
import {t} from '../utilities/i18n'
import {getUnitsRowRightText} from '../utilities/utils'
import {getSearchIndex, normalize, searchIndex} from '../utilities/searchIndex'
import {useTab} from '../navigation/TabContext'
import useDebounce from '../utilities/useDebounce'
import Accordion from '../components/Accordion'
import Row from '../components/Row'
import Ability from '../components/Ability'
import SearchBar from '../components/SearchBar'
import ToggleRow from '../components/ToggleRow'
import Styles from './styles/Search.module.css'

const db = require('../utilities/db')
const historyKey = 'aos.search.history'
const readHistory = () => {
    try {
        return JSON.parse(localStorage.getItem(historyKey)) || []
    } catch {
        return []
    }
}

const destination = ({category, item, unit, card}) => {
    switch (category) {
        case 'Warscrolls': return ['warscroll', {unit: item}]
        case 'Weapons':
        case 'Warscroll Abilities': return ['warscroll', {unit, focusId: item.id}]
        case 'Allegiances': return ['army', {allegiance: item}]
        case 'Armies of Renown': return ['armyOfRenown', {allegiance: item, isArmyOfRenown: true}]
        case 'Rules': return ['rules', {rules: [item]}]
        case 'Battleplans': return ['battleplan', {battleplan: item}]
        case 'Battle Tactics Cards':
        case 'Battle Tactics': return ['tactic', {tactic: card || item}]
        case 'Regiment of Renown': return ['regimentOfRenown', {regiment: item}]
        default: return null
    }
}

const keywordProps = {
    'Battle Formation': ['battle_formation_rule_keyword', 'battleFormationRuleId'],
    'Lore Abilities': ['lore_ability_keyword', 'loreAbilityId']
}

function highlight(text, pattern, snippet = false) {
    if (!pattern) return text
    if (snippet) {
        const start = Math.max(0, text.search(pattern) - 36)
        const end = start + 144
        text = (start ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '')
    }
    return text.split(pattern).map((part, i) => i % 2 ? <mark key={i}>{part}</mark> : part)
}

function Result({entry, pattern, remember}) {
    const navigate = useNavigate()
    const [open, setOpen] = useState(false)
    const {category, title, item, unit, rank, source, keywords, legend, potential} = entry
    const route = destination(entry)
    const [abilityKeywordsName, abilityIdName] = keywordProps[category] || ['ability_keyword', 'abilityId']
    const subtitle = [legend ? 'Legends' : potential ? t('Potential Legends') : '', source, rank === 4 && keywords]
        .filter(Boolean).join(' · ')

    const select = () => {
        remember()
        if (!route) return setOpen(!open)
        const [path, state] = route
        navigate('/' + path, {state: {title: unit?.name || entry.card?.title || title, ...state}})
    }

    return <>
        <Row
            title={title}
            displayTitle={highlight(title, pattern)}
            subtitle={highlight(subtitle, pattern)}
            image={unit?.rowImage || item.rowImage}
            rightText={category === 'Warscrolls' ? getUnitsRowRightText(item) : undefined}
            extra={rank === 5 ? <p className={Styles.snippet}>{highlight(entry.text, pattern, true)}</p> : null}
            onClick={select}
        />
        {open && <Ability ability={item} {...{abilityKeywordsName, abilityIdName}} />}
    </>
}

const Search = () => {
    const {ui: {search}} = useTab()
    const [state, setState] = useState(() => ({...search}))
    const {value, options, category, collapsed, limit} = state
    const [query, setQuery] = useState(value)
    const [recent, setRecent] = useState(readHistory)
    const [filters, setFilters] = useState(false)

    const update = changes => {
        Object.assign(search, changes)
        setState({...search})
    }
    useDebounce(() => setQuery(value), [value], 160)

    const groups = useMemo(() => normalize(query) ? searchIndex(getSearchIndex(db.data), query, options) : {}, [query, options])
    const terms = uniq(normalize(query).split(' ').filter(Boolean)).sort((a, b) => b.length - a.length)
    const pattern = terms.length ? new RegExp('(' + terms.map(escapeRegExp).join('|') + ')', 'iu') : null

    const saveHistory = items => {
        setRecent(items)
        try {
            localStorage.setItem(historyKey, JSON.stringify(items))
        } catch {
            // Storage can be unavailable in a private webview.
        }
    }
    const remember = () => saveHistory(uniq([query.trim(), ...recent]).slice(0, 8))
    const selectCategory = (name, limit = 30) => {
        update({category: name, limit, collapsed: {...collapsed, [name]: false}})
        window.scrollTo(0, 0)
    }
    const change = text => update({value: text, category: '', collapsed: {}, limit: 30})
    const toggle = key => update({options: {...options, [key]: !options[key]}})
    const active = groups[category] ? category : ''
    const chip = (key, label) => <button key={key} type='button' aria-pressed={active === key}
        onClick={() => selectCategory(key)}>{label}</button>

    const hasQuery = Boolean(normalize(value))
    const categories = uniq(['Warscrolls', 'Rules', ...Object.keys(groups)]).filter(name => groups[name])

    const section = name => {
        const results = groups[name]
        const count = active ? limit : 5
        const showAll = () => {
            if (active) update({limit: Infinity})
            else selectCategory(name, Infinity)
        }

        return <Accordion
            key={name}
            title={t(name) + ' (' + results.length + ')'}
            expanded={!collapsed[name]}
            onChangeExpand={() => update({collapsed: {...collapsed, [name]: !collapsed[name]}})}
            data={results.slice(0, count)}
            renderItem={entry => <Result key={entry.item.id + query} {...{entry, pattern, remember}} />}
        >
            {results.length > count && <button type='button' className={Styles.more} onClick={showAll}>
                {t('Show all')} ({results.length})
            </button>}
        </Accordion>
    }

    return <>
        <SearchBar onChange={e => change(e.target.value)} value={value} autoFocus placeholder={t('Start Typing')} />
        <div className={Styles.page}>
            {hasQuery && <div className={Styles.chips} key={query}>
                <button type='button' aria-expanded={filters} aria-pressed={filters || options.hideLegends || options.hidePotential}
                    onClick={() => setFilters(!filters)}>{t('Filters')}</button>
                {chip('', t('All'))}
                {map(categories, name => chip(name, t(name)))}
            </div>}
            {hasQuery && filters && <div className={Styles.settings}>
                <ToggleRow label={t('Hide Legends')} checked={options.hideLegends} onChange={() => toggle('hideLegends')} />
                <ToggleRow label={t('Hide Potential Legends')} checked={options.hidePotential} onChange={() => toggle('hidePotential')} />
            </div>}
            {!hasQuery && recent.length > 0 && <>
                <div className={Styles.heading}>{t('Recent searches')}
                    <button type='button' onClick={() => saveHistory([])}>{t('Clear')}</button>
                </div>
                {recent.map(text => <div key={text} className={Styles.recent}>
                    <button type='button' onClick={() => change(text)}>{text}</button>
                    <button type='button' aria-label={t('Delete') + ' ' + text}
                        onClick={() => saveHistory(recent.filter(item => item !== text))}>×</button>
                </div>)}
            </>}
            {hasQuery && query === value && (
                !Object.keys(groups).length ? <p role='status'>{t('No results found')}</p>
                    : active ? section(active) : map(categories, section)
            )}
        </div>
    </>
}

export default Search
