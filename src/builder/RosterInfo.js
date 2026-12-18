import React, {useMemo, useState} from 'react'
import {useLocation, useNavigate} from 'react-router-dom'
import {camelCase, compact, groupBy, keys, map, partition} from 'lodash'
import {useTab} from '../navigation/TabContext'
import {buildCompanion, phases} from '../utilities/armyCompanion'
import {findTacticRules, getDropsCount, getUnitsRowRightText, replaceAsterisks} from '../utilities/utils'
import {t} from '../utilities/i18n'
import Constants from '../Constants'
import Ability from '../components/Ability'
import Accordion from '../components/Accordion'
import BattleTactic from '../components/BattleTactic'
import Roster from '../components/Roster'
import Row from '../components/Row'
import switchStyles from '../components/styles/RosterViewSwitch.module.css'
import styles from './Companion.module.css'
import stageStyles from './styles/BuilderGreatPlanStages.module.css'

function Switch({options, value, select}) {
    return <div className={switchStyles.switch} style={{gridTemplateColumns: 'repeat(' + options.length + ', 1fr)'}}>
        {options.map(option => <button key={option} aria-pressed={value === option}
            className={switchStyles.option + (value === option ? ' ' + switchStyles.active : '')}
            onClick={() => select(option)}>{t(option)}</button>)}
    </div>
}

function sourceLink(entry, army) {
    const {list, context, entries} = army
    const {source: title, unit, group} = entry
    if (unit) return ['/warscroll', {title: unit.name, unit, ...context}]
    if (group === 'Battle Tactics') {
        const tactic = findTacticRules(title)
        return tactic ? ['/tactic', {title, tactic}] : null
    }
    if (group === 'Regiment of Renown') return ['/regimentOfRenown', {title, regiment: list.regimentOfRenown}]
    const sections = {
        'Spell Lore': 'Spell Lores',
        'Prayer Lore': 'Prayer Lores',
        'Battle Formation': 'Battle Formations'
    }
    if (!sections[group]) return null
    const abilities = entries.filter(item => item.group === group && item.source === title).map(item => item.ability)
    const info = {title: sections[group], abilities: [{id: title, name: title, abilities}]}
    return ['/armyInfo', {title, info, allegiance: {name: list.allegiance}}]
}

function Source({entry, army}) {
    const navigate = useNavigate()
    const link = sourceLink(entry, army)
    if (!link) return null
    const [path, state] = link
    return <button className={styles.source} onClick={() => navigate(path, {state})}>
        {entry.source}
        <span aria-hidden="true">›</span>
    </button>
}

function Rule({entry, army}) {
    const {ability, kind, group} = entry
    if (group === 'Great Plan Stages') return <article className={styles.stage}>
        <strong className={stageStyles.heading}>{ability.name}</strong>
        <span className={stageStyles.rules}>{replaceAsterisks(ability.rulesText)}</span>
    </article>
    const footer = <Source entry={entry} army={army}/>
    if (kind === 'tactic') return <BattleTactic tactic={ability} footer={footer}/>
    if (kind === 'note') {
        const lines = compact([ability.restrictionText, ability.subsectionRulesText, ability.rulesText])
        return <div className={styles.note}>
            <strong>{ability.name}</strong>
            {lines.map((line, i) => <p key={i}>{replaceAsterisks(line)}</p>)}
            {footer}
        </div>
    }
    return <Ability ability={ability} footer={footer} abilityKeywordsName={kind + '_keyword'}
        abilityIdName={camelCase(kind) + 'Id'} isRegimentOfRenown={group === 'Regiment of Renown'}/>
}

const phaseColors = {
    ...Constants.abilitiesTypes,
    deployment: Constants.abilitiesTypes.startOfTurn,
    startOfBattleRound: Constants.abilitiesTypes.startOfTurn,
    endOfBattleRound: '#483459',
    passive: '#465560'
}

export default function ArmyCompanion() {
    const {state, key} = useLocation()
    const {ui} = useTab()
    const army = useMemo(() => buildCompanion(state?.source || {}), [state])
    const [view, setView] = useState(() => ui.companion?.key === key ? ui.companion : {
        key, tab: 'By Phase', turn: state?.enemy ? 'Enemy Turn' : 'Your Turn',
        expanded: {}
    })
    const update = changes => {
        const next = {...view, ...changes}
        ui.companion = next
        setView(next)
    }
    const {tab, turn, expanded} = view
    const {list, entries, terrain, manifestations, context, missing} = army
    const byPhase = tab === 'By Phase'
    const side = turn === 'Your Turn' ? 'your' : 'enemy'
    const visible = byPhase
        ? entries.filter(entry => entry.phase && (entry.turn === 'both' || entry.turn === side))
        : entries.filter(entry => entry.group !== 'Unit abilities')
    const groups = byPhase ? {} : groupBy(visible, 'group')
    if (byPhase) {
        visible.forEach(entry => {
            const targets = [entry.phase, ...(entry.additionalPhases || [])]
            targets.forEach(phase => {
                if (!groups[phase]) groups[phase] = []
                groups[phase].push(entry)
            })
        })
    }
    const tactics = groupBy(groups['Battle Tactics'], 'source')
    const titles = byPhase ? phases.filter(phase => groups[phase]) : keys(groups).filter(title => title !== 'Battle Tactics')
    const scrolls = compact([terrain, ...manifestations])

    const toggle = id => update({expanded: {...expanded, [id]: !expanded[id]}})
    const renderRule = entry => <Rule key={entry.id} entry={entry} army={army}/>

    const heroPhase = items => {
        const [lores, other] = partition(items, entry => entry.kind === 'lore_ability' && !entry.reaction)
        return <>
            {map(groupBy(lores, 'group'), (rules, group) => {
                const id = 'hero-' + group
                const label = group === 'Manifestations' ? t(group) : rules[0].source
                return <div key={id}>
                    <button className={styles.lore} aria-expanded={!!expanded[id]} onClick={() => toggle(id)}>
                        {label} · {rules.length}
                        <span aria-hidden="true">{expanded[id] ? '−' : '+'}</span>
                    </button>
                    {expanded[id] && rules.map(renderRule)}
                </div>
            })}
            {other.map(renderRule)}
        </>
    }

    const tacticCard = (items, name) => {
        const id = 'card-' + name
        return <Accordion key={id} title={name} subtitle={t('Battle Tactics')}
            expanded={!!expanded[id]} onChangeExpand={() => toggle(id)}>
            {expanded[id] && items.map(renderRule)}
        </Accordion>
    }

    const section = title => {
        const id = tab + title
        const open = Boolean(expanded[id])
        return <Accordion key={id} title={t(title) + ' · ' + groups[title].length} expanded={open}
            color={byPhase ? phaseColors[camelCase(title)] : undefined}
            onChangeExpand={() => toggle(id)}>
            {open && (title === 'Hero Phase' ? heroPhase(groups[title]) : groups[title].map(renderRule))}
        </Accordion>
    }
    return <div id="column" className="Chapter">
        <div className={styles.summary}>
            <strong>{list.allegiance}</strong>
            <small>{compact([list.name, list.battleFormation, list.points.all != null && list.points.all + ' ' + t('pts'),
                getDropsCount(list) + ' ' + t('Drops')]).join(' · ')}</small>
        </div>
        {missing.length > 0 && <p>{t('Missing rules')} — {missing.join(', ')}</p>}
        <Switch options={['By Phase', 'Army', 'Units']} value={tab} select={tab => update({tab})}/>
        {byPhase && <Switch options={['Your Turn', 'Enemy Turn']} value={turn} select={turn => update({turn})}/>}
        {tab === 'Army' && map(tactics, tacticCard)}
        {tab === 'Units' ? <Roster roster={list} unitsOnly/> : titles.map(section)}
        {tab === 'Army' && map(scrolls, unit => <Row key={unit.id} title={unit.name} image={unit.rowImage}
            rightText={getUnitsRowRightText(unit, context)} navigateTo="warscroll" state={{unit, ...context}}/>)}
    </div>
}
