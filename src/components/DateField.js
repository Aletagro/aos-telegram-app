import React, {useId, useState} from 'react'
import Modal from './Modal'
import Button from './Button'
import Styles from './styles/FormField.module.css'

const isoDate = date => `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
const todayDate = () => {
    const date = new Date()
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
const parse = value => new Date(`${value}T12:00:00Z`)
const display = value => new Intl.DateTimeFormat('en-GB', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'}).format(parse(value))

// Календарь открывается в общей модалке приложения вместо системного окна браузера.
const Calendar = ({value, min, max, onSelect, onClose}) => {
    const today = todayDate()
    const [month, setMonth] = useState(() => {
        const selected = parse(value || today)
        return new Date(Date.UTC(selected.getUTCFullYear(), selected.getUTCMonth(), 1, 12))
    })
    const offset = (month.getUTCDay() + 6) % 7
    const days = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0)).getUTCDate()
    const allowed = date => (!min || date >= min) && (!max || date <= max)
    const move = delta => setMonth(current => new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth() + delta, 1, 12)))
    return <div className={Styles.calendar} onClick={event => event.stopPropagation()}>
        <div className={Styles.month}>
            <button type='button' className={Styles.monthButton} aria-label='Previous month' onClick={() => move(-1)}><svg viewBox='0 0 24 24' aria-hidden='true'><path d='m14 6-6 6 6 6'/></svg></button>
            <strong>{new Intl.DateTimeFormat('en-GB', {month: 'long', year: 'numeric', timeZone: 'UTC'}).format(month)}</strong>
            <button type='button' className={Styles.monthButton} aria-label='Next month' onClick={() => move(1)}><svg viewBox='0 0 24 24' aria-hidden='true'><path d='m10 6 6 6-6 6'/></svg></button>
        </div>
        <div className={Styles.grid}>
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => <span key={day} className={Styles.weekday}>{day}</span>)}
            {Array.from({length: offset}, (_, index) => <span key={`empty-${index}`}/>)}
            {Array.from({length: days}, (_, index) => {
                const date = isoDate(new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth(), index + 1, 12)))
                return <button type='button' key={date} className={`${Styles.day} ${date === today ? Styles.today : ''}`} aria-label={display(date)} aria-pressed={value === date} disabled={!allowed(date)} onClick={() => onSelect(date)}>{index + 1}</button>
            })}
            {Array.from({length: 42 - offset - days}, (_, index) => <span key={`end-${index}`}/>)}
        </div>
        <div className={Styles.actions}>
            <Button type='secondary' size='sm' onClick={() => onSelect('')}>Clear</Button>
            <Button type='secondary' size='sm' disabled={!allowed(today)} onClick={() => onSelect(today)}>Today</Button>
            <Button type='secondary' size='sm' onClick={onClose}>Cancel</Button>
        </div>
    </div>
}

const DateField = ({label, value, onChange, min, max, error, describedBy}) => {
    const id = useId()
    const [open, setOpen] = useState(false)
    const close = () => setOpen(false)
    return <div className={Styles.field}>
        <span id={id} className={Styles.label}>{label}</span>
        <button type='button' className={`${Styles.dateButton} ${error ? Styles.invalid : ''}`} aria-describedby={describedBy} aria-labelledby={id} aria-haspopup='dialog' aria-expanded={open} onClick={() => setOpen(true)}>
            <span className={value ? undefined : Styles.empty}>{value ? display(value) : 'Select date'}</span>
            <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.7' strokeLinecap='round' strokeLinejoin='round' aria-hidden='true'><rect x='3' y='5' width='18' height='16' rx='2'/><path d='M7 3v4M17 3v4M3 11h18'/></svg>
        </button>
        {open ? <Modal visible title={label} onClose={close} Content={() => <Calendar value={value} min={min} max={max} onClose={close} onSelect={date => {onChange(date); close()}}/>}/> : null}
    </div>
}
export default DateField
