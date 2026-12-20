import React, {useState} from 'react'
import {t} from '../utilities/i18n'
import Button from '../components/Button'
import {availability, fillWishlist, rosterNeeds} from './inventory'
import {saveCollection} from './storage'
import Editor from './Editor'
import useCollection from './useCollection'
import styles from './Collection.module.css'

export default function CollectionCheck({roster}) {
    const {catalog, rows} = useCollection()
    const [expanded, setExpanded] = useState(false)
    const [editing, setEditing] = useState(null)
    const [error, setError] = useState(false)
    if (!rows) return <p role="alert">{t('Collection storage unavailable')}</p>
    const {required, covered, missing} = availability(rosterNeeds(catalog, roster), rows)
    if (!required) return null
    const complete = !missing.length
    const pending = missing.some(({key, amount}) => amount > (rows[key]?.wishlist || 0))
    const commit = next => {
        try {
            saveCollection(next)
            setEditing(null)
            setError(false)
        } catch {
            setEditing(null)
            setError(true)
        }
    }
    return <div className={styles.check}>
        <button className={styles.checkHeader} disabled={complete} aria-expanded={complete ? undefined : expanded} onClick={() => setExpanded(!expanded)}>
            {t('My Collection')}
            <span className={styles.checkCount}>
                {covered} / {required}
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor"
                    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d={complete ? 'M2 8l4 4 8-8' : expanded ? 'M3 10l5-5 5 5' : 'M3 6l5 5 5-5'}/>
                </svg>
            </span>
        </button>
        {!complete && expanded && <>
            <strong>{t('Missing models')}</strong>
            {missing.map(({key, amount}) => <button key={key} className={styles.missingRow} onClick={() => setEditing(catalog.byName[key])}>
                <span>{catalog.byName[key].name}</span><span className={styles.checkCount}>
                    <b>×{amount}</b>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                        strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
                        <path d="m4 16 12-12a2.8 2.8 0 0 1 4 4L8 20l-5 1 1-5Z M14 6l4 4"/>
                    </svg>
                </span>
            </button>)}
            {pending ? <Button size="sm" type="secondary" className={styles.addMissing} onClick={() => commit(fillWishlist(catalog, rows, missing))}>{t('Add missing models to Wishlist')}</Button>
                : <p role="status">✓ {t('Already on Wishlist')}</p>}
            {editing && <Editor model={editing} rows={rows} close={() => setEditing(null)} save={commit}/>}
            {error && <p role="alert">{t('Collection storage unavailable')}</p>}
        </>}
    </div>
}
