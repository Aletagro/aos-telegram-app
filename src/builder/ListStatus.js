import {t, tr} from '../utilities/i18n'
import React from 'react'

import {roster} from '../utilities/appState'

import map from 'lodash/map'
import startsWith from 'lodash/startsWith'
import size from 'lodash/size'

import Styles from './styles/ListStatus.module.css'

const Svg = ({children}) => <svg width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2.6' strokeLinecap='round' strokeLinejoin='round' aria-hidden='true'>{children}</svg>

export const getRegimentIndexFromIssue = (text, generalRegimentIndex = roster.generalRegimentIndex) => {
    if (startsWith(text, "In General's Regiment")) {
        return generalRegimentIndex
    }
    const match = /^In Regiment (\d+) /.exec(text)
    return match ? Number(match[1]) - 1 : null
}

export const getStatusText = (errors, warnings) => {
    const parts = []
    if (size(errors)) {
        parts.push(t('{{count}} error|{{count}} errors', {count: size(errors)}))
    }
    if (size(warnings)) {
        parts.push(t('{{count}} warning|{{count}} warnings', {count: size(warnings)}))
    }
    return parts.join(' · ')
}

// Состояние списка прямо в билдере: готов к сохранению или есть ошибки и предупреждения. Раскрывается в перечень
// getAction(text) возвращает функцию, которая ведёт к месту исправления, или null, если у проблемы нет понятного места
const ListStatus = ({errors, warnings, expanded, onToggle, statusRef, getAction, title, subtitle, renderIssueContent, className = ''}) => {
    const hasErrors = size(errors) > 0
    const hasWarnings = size(warnings) > 0
    const state = hasErrors ? Styles.error : hasWarnings ? Styles.warning : Styles.ok

    const renderIssue = (type) => (text, index) => {
        const action = getAction ? getAction(text) : null
        return <li key={`${type}-${index}`} className={`${Styles.issue} ${type === 'error' ? Styles.issueError : Styles.issueWarning}`}>
            {action
                ? <button type='button' className={Styles.issueButton} onClick={action}>
                    <span className={Styles.issueText}>{renderIssueContent ? renderIssueContent(text) : tr(text)}</span>
                    <span className={Styles.issueFix}>{t('Fix')}<Svg><path d='M9 5l7 7-7 7' /></Svg></span>
                </button>
                : renderIssueContent ? renderIssueContent(text) : tr(text)
            }
        </li>
    }

    return <div ref={statusRef} className={`${Styles.card} ${state} ${className}`}>
        <button
            type='button'
            className={Styles.head}
            onClick={hasErrors || hasWarnings ? onToggle : undefined}
            aria-expanded={expanded}
            disabled={!hasErrors && !hasWarnings}
        >
            <span className={Styles.mark}>
                <Svg>{hasErrors || hasWarnings ? <path d='M12 7v6M12 17h.01' /> : <path d='M5 12.5l4.5 4.5L19 7.5' />}</Svg>
            </span>
            <span className={Styles.text}>
                <span className={Styles.title}>{title || (hasErrors ? t('List needs fixes') : hasWarnings ? t('List is valid, check hints') : t('List is ready'))}</span>
                <span className={Styles.subtitle}>{subtitle || (hasErrors || hasWarnings ? getStatusText(errors, warnings) : t('No errors found'))}</span>
            </span>
            {hasErrors || hasWarnings ? <span className={`${Styles.chevron} ${expanded ? Styles.chevronOpen : ''}`}><Svg><path d='M6 9l6 6 6-6' /></Svg></span> : null}
        </button>
        {expanded && (hasErrors || hasWarnings)
            ? <ul className={Styles.list}>
                {map(errors, renderIssue('error'))}
                {map(warnings, renderIssue('warning'))}
            </ul>
            : null
        }
    </div>
}

export default ListStatus
