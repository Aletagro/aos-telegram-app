import React, {useState} from 'react'
import {t} from '../utilities/i18n'
import Modal from '../components/Modal'
import {styles as types} from './armyStyles'
import styles from './styles/Generator.module.css'

const paths = {
    balanced: 'M12 3v17M6 21h12M3 6h18M6 6l-4 9h8L6 6m12 0-4 9h8l-4-9',
    heroes: 'M4 16 2 6l6 5 4-8 4 8 6-5-2 10zM5 20h14',
    monsters: 'M3 3q0 6 6 6h6q6 0 6-6v6l-3 4-1 6-5 3-5-3-1-6-3-4zM8 13l2 1m6-1-2 1M11 18h2',
    msu: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    horde: 'M9 8a3 3 0 1 0 6 0 3 3 0 1 0-6 0M6 20v-2a6 6 0 0 1 12 0v2M5 6a3 3 0 0 0 0 6M2 19v-3l3-2M19 6a3 3 0 0 1 0 6m3 7v-3l-3-2',
    elite: 'M12 2 3 6v6q1 6 9 10 8-4 9-10V6zM12 7l3 5-3 4-3-4z',
    magic: 'M12 2q1 9 10 10-9 1-10 10-1-9-10-10Q11 11 12 2M19 2v5m-2.5-2.5h5M4 17v4m-2-2h4',
    shooting: 'M3 21 21 3m-6 0h6v6M3 4q16 1 17 17L3 4',
    castle: 'M3 21V4h4v4h3V4h4v4h3V4h4v17h-7v-4a2 2 0 0 0-4 0v4z',
    fast: 'M13 2 4 14h7l-1 8 10-13h-8z'
}

export default function Playstyle({examples, selected, select, expand, expanded}) {
    const [info, setInfo] = useState(null)
    return <section className={styles.card}>
        <button className={styles.styleHeader} aria-expanded={expanded} onClick={expand}>
            {t('Army playstyle')}<span>{t(types[selected].name)}</span>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 6l5 5 5-5"/></svg>
        </button>
        {expanded && (!examples ? <div role="status" className={styles.body}>{t('Generating…')}</div> :
            <div className={styles.playstyles}>
                {Object.entries(types).map(([id, type]) => (id === 'balanced' || examples[id]) &&
                    <div key={id} className={styles.tile} data-active={id === selected}>
                        <button aria-pressed={id === selected} onClick={() => select(id)}>
                            <svg width="27" height="27" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
                                strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[id]}/></svg>
                            {t(type.name)}
                        </button>
                        <button aria-label={t('Info') + ' — ' + t(type.name)} onClick={() => setInfo(type)}>
                            <svg width="19" height="19" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="1.7" fill="none" aria-hidden="true">
                                <circle cx="10" cy="10" r="8"/><path d="M10 9v5M10 6v1.5"/>
                            </svg>
                        </button>
                    </div>)}
            </div>)}
        {info && <Modal visible title={info.name} text={t(info.description)} onClose={() => setInfo(null)}/>}
    </section>
}
