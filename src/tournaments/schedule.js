// Календарные дни не переводим в локальный пояс браузера: даты относятся к турниру.
export const eventDays = (start, end) => {
    if (!start || (end && end < start)) return []
    const days = []
    const last = end || start
    for (let day = start; day <= last; day = shiftDate(day, 1)) days.push(day)
    return days
}
export const shiftDate = (value, offset) => {
    const date = new Date(`${value}T12:00:00Z`)
    date.setUTCDate(date.getUTCDate() + offset)
    return date.toISOString().slice(0, 10)
}
export const dayLabel = date => new Intl.DateTimeFormat('en-GB', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'}).format(new Date(`${date}T12:00:00Z`))
export const timeLabel = minutes => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

export const defaultSchedule = draft => {
    const dates = eventDays(draft.startDate, draft.endDate)
    let round = 1
    const rounds = Number(draft.settings.rounds) || 0
    const duration = Number(draft.settings.roundMinutes) || 180
    return dates.map((date, day) => {
        const events = []
        const add = (name, start, end, id) => events.push({id: id || `default-${day}-${events.length}`, name, start: timeLabel(start), end: timeLabel(end)})
        const count = Math.floor(rounds / dates.length) + (day < rounds % dates.length ? 1 : 0)
        if (day === 0) {
            add('Registration', 540, 585)
            add('Welcome briefing', 585, 600)
        }
        let clock = 600
        for (let index = 0; index < count; index++) {
            add(`Round ${round}`, clock, clock + duration, `round-${round}`)
            round++
            clock += duration
            if (index < count - 1) {
                const lunch = index === 0
                const painting = lunch && day === dates.length - 1 && draft.settings.painting
                add(painting ? 'Painting competition / Lunch' : lunch ? 'Lunch' : 'Break', clock, clock + (lunch ? 60 : 30))
                clock += lunch ? 60 : 30
            }
        }
        if (day === dates.length - 1) add('Awards ceremony', clock + 30, clock + 60)
        return {events}
    })
}

// При сокращении числа дней сохраняем события: лишние дни переносим в последний.
export const scheduleDays = draft => {
    const count = eventDays(draft.startDate, draft.endDate).length
    if (!count) return []
    const saved = draft.settings.schedule
    if (!saved || draft.settings.scheduleCustomized === false) return defaultSchedule(draft)
    const days = Array.from({length: count}, (_, index) => ({events: saved[index]?.events || []}))
    for (const extra of saved.slice(count)) days[count - 1].events = [...days[count - 1].events, ...extra.events]
    return days
}
export const validEventTime = event => /^([01]\d|2[0-3]):[0-5]\d$/.test(event.start) && /^([01]\d|2[0-3]):[0-5]\d$/.test(event.end) && event.end >= event.start
