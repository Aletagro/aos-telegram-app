import React, {useState} from 'react'
import {Group} from '../components/RosterParts'
import Button from '../components/Button'
import TextField from '../components/TextField'
import SelectField from '../components/SelectField'
import Modal from '../components/Modal'
import SortableList from '../components/SortableList'
import {dayLabel, eventDays, scheduleDays, validEventTime} from './schedule'
import Styles from './ScheduleSettings.module.css'

const ScheduleSettings = ({draft, onChange}) => {
    const dates = eventDays(draft.startDate, draft.endDate)
    const days = scheduleDays(draft)
    const [editing, setEditing] = useState(null)
    const [reset, setReset] = useState(false)
    const updateEvent = (key, value) => setEditing(current => ({...current, [key]: value}))
    const save = () => {
        const {day, originalDay, ...event} = editing
        const next = days.map(item => ({events: item.events.filter(item => item.id !== event.id)}))
        const originalIndex = days[originalDay]?.events.findIndex(item => item.id === event.id) ?? -1
        next[day].events.splice(day === originalDay && originalIndex >= 0 ? originalIndex : next[day].events.length, 0, event)
        onChange(next)
        setEditing(null)
    }
    return <Group title='Schedule'>
        <div className={Styles.content}>
            <p className={Styles.hint}>Optional. Edit events and drag their handles to change the order. The schedule does not start or end rounds automatically.</p>
            {days.some(day => day.events.some(event => !validEventTime(event))) ? <p className={Styles.error}>Some events extend beyond the day. Adjust their times or the tournament dates.</p> : null}
            {draft.settings.scheduleCustomized ? <p className={Styles.hint}>Your edited schedule is kept when round settings change. Use Generate schedule to rebuild it from the current settings.</p> : null}
            <Button type='secondary' size='sm' onClick={() => setReset(true)}>Generate schedule</Button>
            {dates.map((date, day) => <section key={date} className={Styles.day}>
                <h3 className={Styles.dayTitle}>{dayLabel(date)}</h3>
                <SortableList items={days[day].events.map(item => item.id)} onChange={ids => onChange(days.map((item, index) => index === day ? {events: ids.map(id => item.events.find(event => event.id === id))} : item))}
                    renderItem={(id, index, handle) => {
                        const event = days[day].events.find(item => item.id === id)
                        return <>
                            <button type='button' className={Styles.event} onClick={() => setEditing({...event, day, originalDay: day})} aria-label={`Edit ${event.name}`}>
                                <span className={Styles.name}>{event.name}</span>
                                <span className={validEventTime(event) ? Styles.time : Styles.error}>{event.start} – {event.end}</span>
                            </button>
                            {handle(event.name)}
                        </>
                    }}/>
                <Button type='secondary' size='sm' onClick={() => setEditing({id: crypto.randomUUID(), name: '', start: '09:00', end: '10:00', day, originalDay: day})}>Add event</Button>
            </section>)}
            {editing ? <Modal visible title='Schedule event' onClose={() => setEditing(null)} Content={() => <div className={Styles.editor}>
                <TextField label='Event' value={editing.name} onChange={event => updateEvent('name', event.target.value)}/>
                {dates.length > 1 ? <SelectField label='Day' value={editing.day} options={dates.map((date, index) => ({value: index, label: dayLabel(date)}))} onChange={day => updateEvent('day', day)}/> : null}
                <div className={Styles.times}>
                    <TextField label='Start time' type='time' value={editing.start} onChange={event => updateEvent('start', event.target.value)}/>
                    <TextField label='End time' type='time' value={editing.end} onChange={event => updateEvent('end', event.target.value)}/>
                </div>
                {!validEventTime(editing) ? <p className={Styles.error}>Use valid times within the day. The end cannot be earlier than the start.</p> : null}
                <Button disabled={!editing.name.trim() || !validEventTime(editing)} onClick={save}>Save event</Button>
                {days[editing.originalDay]?.events.some(item => item.id === editing.id) ? <Button type='danger' onClick={() => {onChange(days.map(day => ({events: day.events.filter(item => item.id !== editing.id)}))); setEditing(null)}}>Delete event</Button> : null}
            </div>}/> : null}
            {reset ? <Modal visible title='Generate schedule?' text='Replace the current schedule with registration, rounds, breaks and awards based on the tournament dates and round duration?' onClose={() => setReset(false)} Content={() => <div className={Styles.editor}>
                <p>This replaces all schedule edits with a new schedule based on the current tournament dates and round duration.</p>
                <Button onClick={() => {onChange(null); setReset(false)}}>Generate schedule</Button>
                <Button type='secondary' onClick={() => setReset(false)}>Cancel</Button>
            </div>}/> : null}
        </div>
    </Group>
}
export default ScheduleSettings
