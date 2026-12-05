import React, {useRef, useState} from 'react'
import Styles from './styles/SortableList.module.css'

// Общая механика захвата плашки для метрик и расписания. Порядок меняем после отпускания.
const SortableList = ({items, onChange, renderItem, itemClassName = () => ''}) => {
    const rows = useRef(new Map())
    const dragging = useRef(null)
    const [drag, setDrag] = useState(null)
    const reorder = (from, to) => {
        const next = [...items]
        next.splice(from, 1)
        next.splice(to, 0, items[from])
        onChange(next)
    }
    const finish = (cancelled = false) => {
        const gesture = dragging.current
        if (!gesture) return
        dragging.current = null
        setDrag(null)
        if (!cancelled && gesture.from !== gesture.to) reorder(gesture.from, gesture.to)
    }
    const start = (event, id, index) => {
        if (event.button !== 0) return
        const bounds = items.map(key => rows.current.get(key).getBoundingClientRect())
        const gesture = {id, from: index, to: index, startX: event.clientX, startY: event.clientY, x: 0, y: 0, bounds}
        dragging.current = gesture
        setDrag({...gesture})
        event.currentTarget.setPointerCapture(event.pointerId)
    }
    const move = event => {
        const gesture = dragging.current
        if (!gesture) return
        gesture.x = event.clientX - gesture.startX
        gesture.y = event.clientY - gesture.startY
        const origin = gesture.bounds[gesture.from]
        const center = origin.top + origin.height / 2 + gesture.y
        gesture.to = gesture.bounds.reduce((nearest, rect, index) =>
            Math.abs(center - rect.top - rect.height / 2) < Math.abs(center - gesture.bounds[nearest].top - gesture.bounds[nearest].height / 2) ? index : nearest, 0)
        setDrag({...gesture})
    }
    const rowStyle = index => {
        if (!drag) return undefined
        if (index === drag.from) return {transform: `translate3d(${drag.x}px, ${drag.y}px, 0) scale(1.025)`}
        const gap = drag.bounds.length > 1 ? drag.bounds[1].top - drag.bounds[0].bottom : 8
        const shift = drag.bounds[drag.from].height + gap
        if (drag.from < index && index <= drag.to) return {transform: `translateY(${-shift}px)`}
        if (drag.to <= index && index < drag.from) return {transform: `translateY(${shift}px)`}
        return undefined
    }
    const handle = (id, index, label) => <button type='button' data-sort-handle className={Styles.handle} aria-label={`Reorder ${label}. Use up and down arrow keys.`}
        onPointerDown={event => start(event, id, index)} onPointerMove={move}
        onPointerUp={() => finish()} onPointerCancel={() => finish(true)} onLostPointerCapture={() => finish(true)}
        onKeyDown={event => {
            if (!['ArrowUp', 'ArrowDown'].includes(event.key) || dragging.current) return
            event.preventDefault()
            const target = index + (event.key === 'ArrowUp' ? -1 : 1)
            if (target >= 0 && target < items.length) reorder(index, target)
        }}>
        <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' aria-hidden='true'><path d='M7 7h10M7 12h10M7 17h10'/></svg>
    </button>
    return <div className={Styles.list}>{items.map((id, index) => <div key={id}
        ref={node => {if (node) rows.current.set(id, node); else rows.current.delete(id)}} style={rowStyle(index)}
        className={`${Styles.row} ${itemClassName(id)} ${drag?.id === id ? Styles.dragging : ''}`}>
        {renderItem(id, index, label => handle(id, index, label))}
    </div>)}</div>
}
export default SortableList
