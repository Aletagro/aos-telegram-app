import React from 'react'
import {styles} from '../builder/armyStyles'
import {rosterNote} from '../utilities/generatedRoster'
import {t} from '../utilities/i18n'
import css from './styles/GeneratedBadge.module.css'

export default function GeneratedBadge({roster}) {
    const id = rosterNote(roster).generated?.style
    if (!id || !Object.prototype.hasOwnProperty.call(styles, id)) return null
    const name = styles[id].name
    return <span className={css.badge}>✦ {t('Generated')} · {t(name)}</span>
}
