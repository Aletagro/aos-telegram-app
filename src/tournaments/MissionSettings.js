import React from 'react'
import {MISSIONS} from '../dashboard/missionData'
import {Group} from '../components/RosterParts'
import SelectField from '../components/SelectField'
import ToggleRow from '../components/ToggleRow'
import InfoIcon from '../icons/InfoIcon'
import FieldStyles from '../components/styles/FormField.module.css'
import {FORMAT} from './model'
import Styles from './CreateTournament.module.css'

const dataBase = require('../utilities/db')

// Используем тот же сезон и те же ссылки на правила, что и в Dashboard.
const MissionSettings = ({draft, onChange, onView}) => {
    const missions = MISSIONS.map(mission => dataBase.data.rule_container.find(item => item.id === mission.id)).filter(Boolean)
    const options = missions.map(mission => ({value: mission.id, label: mission.title}))
    const settings = draft.settings
    const mode = settings.missionMode === 'single' ? 'by-round' : settings.missionMode
    const pool = settings.missionPool || []
    const slots = draft.format === FORMAT.TEAM ? draft.teamSize / 2 : 1
    const count = Math.max(0, Number(settings.rounds) || 0)
    const field = (key, label) => {
        const selected = missions.find(item => item.id === settings.missions[key])
        return <SelectField key={key} label={label} options={options} value={settings.missions[key]}
            onChange={id => onChange('missions', {...settings.missions, [key]: id})}
            onInfo={selected ? () => onView(selected) : undefined}/>
    }
    return <Group title='Missions'>
        <div className={Styles.fields}>
            <SelectField label='Mission selection' value={mode} onChange={value => onChange('missionMode', value)} options={[
                {value: 'by-round', label: 'Assign missions by round'},
                {value: 'round-start', label: 'Choose at the start of each round'},
                {value: 'random-pool', label: 'Random from selected missions'},
            ]}/>
            {mode === 'random-pool' ? <>
                <p className={Styles.hint}>Select any number of missions for the random draw.</p>
                {missions.map(mission => <div key={mission.id} className={Styles.missionOption}>
                    <ToggleRow label={mission.title} checked={pool.includes(mission.id)} onChange={() => onChange('missionPool', pool.includes(mission.id) ? pool.filter(id => id !== mission.id) : [...pool, mission.id])}/>
                    <button type='button' className={FieldStyles.infoButton} aria-label={`View ${mission.title}`} onClick={() => onView(mission)}><InfoIcon/></button>
                </div>)}
            </> : mode === 'round-start' ? <p className={Styles.hint}>At round start, choose manually or draw randomly from missions not yet played.</p> : Array.from({length: count}, (_, round) =>
                Array.from({length: slots}, (_, slot) => field(`${round + 1}:${slot + 1}`,
                    `Round ${round + 1}${slots > 1 ? ` · Games ${slot * 2 + 1}–${slot * 2 + 2}` : ''}`)))}
        </div>
    </Group>
}
export default MissionSettings
