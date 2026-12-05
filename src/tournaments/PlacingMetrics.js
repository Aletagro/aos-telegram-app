import React from 'react'
import SortableList from '../components/SortableList'
import ToggleRow from '../components/ToggleRow'
import InfoIcon from '../icons/InfoIcon'
import Styles from './PlacingMetrics.module.css'

export const METRICS = [
    {id: 'wins', label: 'Wins', info: 'Number of games won.'},
    {id: 'draws', label: 'Draws', info: 'Number of games drawn.'},
    {id: 'tournament-points', label: 'TP', info: 'Total tournament points after applying the selected scoring system.'},
    {id: 'opponent-strength', label: 'SoS', info: 'Sum of your opponents’ tournament points. In team standings, this is the sum of opposing teams’ tournament points.'},
    {id: 'victory-points', label: 'VP', info: 'Total victory points scored in games before conversion to tournament points.'},
]

const PlacingMetrics = ({settings, onChange, onInfo}) => {
    const order = [...new Set([...(settings.metricOrder || settings.tiebreakers), ...METRICS.map(item => item.id)])].filter(id => METRICS.some(item => item.id === id))
    return <SortableList items={order} onChange={next => onChange(next, next.filter(id => settings.tiebreakers.includes(id)))}
        itemClassName={id => `${Styles.row} ${settings.tiebreakers.includes(id) ? '' : Styles.disabled}`}
        renderItem={(id, index, handle) => {
            const metric = METRICS.find(item => item.id === id)
            const enabled = settings.tiebreakers.includes(id)
            return <>
                <span className={Styles.rank}>{index + 1}</span>
                <ToggleRow label={metric.label} checked={enabled} onChange={() => onChange(order, order.filter(key => key === id ? !enabled : settings.tiebreakers.includes(key)))}/>
                <button type='button' className={Styles.info} aria-label={`About ${metric.label}`} onClick={() => onInfo(metric.label, metric.info)}><InfoIcon size={20}/></button>
                {handle(metric.label)}
            </>
        }}/>
}
export default PlacingMetrics
