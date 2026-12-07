import React from 'react'
import Styles from './styles/RosterViewSwitch.module.css'

// Единый сегментированный переключатель, как в турнирном приложении.
const RosterViewSwitch = ({compact, onChange}) => <div className={Styles.switch} role='tablist' aria-label='Army list view'>
    <button type='button' role='tab' aria-selected={!compact} className={`${Styles.option} ${!compact ? Styles.active : ''}`} onClick={() => onChange(false)}>Detailed</button>
    <button type='button' role='tab' aria-selected={compact} className={`${Styles.option} ${compact ? Styles.active : ''}`} onClick={() => onChange(true)}>Compact</button>
</div>
export default RosterViewSwitch
