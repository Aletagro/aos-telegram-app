// Значения формы по умолчанию. Версии базы подключим вместе с серверной реализацией заморозки.
export const defaultSettings = (format, teamSize = 4) => ({
    entryLimit: format === 'doubles' ? 10 : 20, rounds: 5, roundMinutes: 180,
    playerPoints: format === 'doubles' ? 1000 : 2000, pairPoints: 2000,
    rulesFreezeDate: '', rosterDeadline: '', photoValidation: false, schedule: null, scheduleCustomized: false,
    pairing: 'wins-random', scoring: '20-0', tiebreakers: ['wins', 'draws', 'tournament-points', 'opponent-strength', 'victory-points'],
    avoidSameCity: false, avoidSameCityRounds: 1, challenges: false,
    teamCaps: true, capMin: teamSize === 6 ? 40 : teamSize === 8 ? 60 : 20,
    capMax: teamSize === 6 ? 80 : teamSize === 8 ? 120 : 60,
    uniqueFactions: true, armiesOfRenownSeparate: true, uniqueUnits: true,
    tacticLimit: teamSize / 2, uniqueManifestationLores: true,
    firstPlace: true, secondThird: false, bestGenerals: false,
    sportsmanship: false, painting: false, hardestPath: false,
    regulationNotes: '', missionMode: 'by-round', missions: {}, missionPool: [], appendices: format === 'team' ? ['team-pairings'] : [],
})

export const weekBefore = value => {
    if (!value) return ''
    const date = new Date(`${value}T12:00:00Z`)
    date.setUTCDate(date.getUTCDate() - 7)
    return date.toISOString().slice(0, 10)
}

// Для близкого старта предлагаем сегодня, но заморозка всегда раньше дня турнира.
export const defaultDeadlines = (start, timeZone) => {
    if (!start) return {rulesFreezeDate: '', rosterDeadline: ''}
    const parts = new Intl.DateTimeFormat('en-GB', {timeZone, year: 'numeric', month: '2-digit', day: '2-digit'}).formatToParts(new Date())
    const part = type => parts.find(item => item.type === type).value
    const today = `${part('year')}-${part('month')}-${part('day')}`
    const week = weekBefore(start)
    const deadline = week > today ? week : today
    const yesterday = new Date(`${start}T12:00:00Z`)
    yesterday.setUTCDate(yesterday.getUTCDate() - 1)
    return {rulesFreezeDate: deadline < start ? deadline : yesterday.toISOString().slice(0, 10), rosterDeadline: deadline}
}

// Командный итог всегда складывается из результатов выбранной системы Game scoring.
export const normalizeScoring = (settings, format) => {
    const normalized = {...settings, teamCaps: format === 'team' && Boolean(settings.teamCaps)}
    delete normalized.teamScoring
    return normalized
}

export const defaultTeamCaps = (scoring, size = 4) => scoring === '20-0'
    ? {teamCaps: true, capMin: size === 6 ? 40 : size === 8 ? 60 : 20, capMax: size === 6 ? 80 : size === 8 ? 120 : 60}
    : {teamCaps: false, capMin: 0, capMax: 0}

export const areTeamCapsValid = settings => [settings.capMin, settings.capMax].every(value =>
    value !== '' && Number.isInteger(Number(value)) && Number(value) > 0) && Number(settings.capMin) <= Number(settings.capMax)
