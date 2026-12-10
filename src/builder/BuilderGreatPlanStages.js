import React, {useReducer} from 'react'
import {useNavigate} from 'react-router-dom'
import map from 'lodash/map'
import filter from 'lodash/filter'
import {t} from '../utilities/i18n'
import {roster} from '../utilities/appState'
import {getGreatPlanGroup, getGreatPlanStages, GREAT_PLAN_STAGES, GREAT_PLAN_LIMIT} from '../utilities/greatPlan'
import {replaceAsterisks} from '../utilities/utils'
import Button from '../components/Button'
import Styles from './styles/BuilderGreatPlanStages.module.css'
import TacticsStyles from './styles/BuilderChooseTacticsCard.module.css'

const BuilderGreatPlanStages = () => {
    const [, forceUpdate] = useReducer(value => value + 1, 0)
    const navigate = useNavigate()
    const selected = map(getGreatPlanStages(roster.greatPlanStages), 'id')
    const group = getGreatPlanGroup()

    const toggleStage = stage => {
        roster.greatPlanStages = selected.includes(stage.id)
            ? filter(selected, id => id !== stage.id)
            : [...selected, stage.id]
        forceUpdate()
    }

    return <div id='column' className={`Chapter ${Styles.screen}`}>
        <h2>{group.subsectionName}</h2>
        <p className={Styles.description}>{replaceAsterisks(group.subsectionRulesText)}</p>
        {map(GREAT_PLAN_STAGES, stage => {
            const checked = selected.includes(stage.id)
            return <button
                key={stage.id}
                type='button'
                role='checkbox'
                aria-checked={checked}
                disabled={!checked && selected.length === GREAT_PLAN_LIMIT}
                className={`${Styles.stage} ${checked ? Styles.selected : ''}`}
                onClick={() => toggleStage(stage)}
            >
                <span className={Styles.heading}>
                    <strong>{stage.name}</strong>
                    <span className={`${TacticsStyles.check} ${Styles.check} ${checked ? TacticsStyles.checkOn : ''}`} aria-hidden='true'>
                        {checked ? <svg width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='3' strokeLinecap='round' strokeLinejoin='round'>
                            <path d='M5 12.5l4.5 4.5L19 7.5' />
                        </svg> : null}
                    </span>
                </span>
                <span className={Styles.rules}>{replaceAsterisks(stage.rulesText)}</span>
            </button>
        })}
        <div className={Styles.bottomBar}>
            <div className={Styles.progress} role='status' aria-live='polite' aria-atomic='true'>
                <span className={Styles.progressLabel}>{t('Great Plan Stages')}</span>
                <strong className={Styles.counter}>{selected.length} / {GREAT_PLAN_LIMIT}</strong>
            </div>
            <Button className={Styles.backButton} type='secondary' onClick={() => navigate(-1)}>{t('Back')}</Button>
        </div>
    </div>
}

export default BuilderGreatPlanStages
