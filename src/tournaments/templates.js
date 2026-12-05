import {FORMAT} from './model'
import {defaultSettings} from './settings'

// Шаблоны управляются в коде и заполняют только настройки, а не сведения о мероприятии.
export const templates = [
    {id: 'club', name: 'Small club tournament', format: FORMAT.SOLO},
    {id: 'gt', name: 'Grand Tournament', format: FORMAT.SOLO},
    {id: 'doubles', name: 'Doubles tournament', format: FORMAT.DOUBLES},
    {id: 'team', name: 'Team tournament', format: FORMAT.TEAM},
]
export const applyTemplate = (draft, id) => {
    const template = templates.find(item => item.id === id)
    if (!template) return draft
    const settings = {...defaultSettings(template.format, 4), rounds: 3}
    if (id === 'club') settings.entryLimit = 16
    if (id === 'team') settings.entryLimit = 8
    if (id === 'gt') Object.assign(settings, {rounds: 5, entryLimit: 32, firstPlace: true, secondThird: false, bestGenerals: true, sportsmanship: true, painting: true, hardestPath: true})
    return {...draft, format: template.format, teamSize: template.format === FORMAT.TEAM ? 4 : null,
        settings: {...settings, rulesFreezeDate: draft.settings.rulesFreezeDate, rosterDeadline: draft.settings.rosterDeadline}}
}
