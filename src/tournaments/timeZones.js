// Используем имена IANA, чтобы сроки учитывали переходы на летнее время.
export const deviceTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
const available = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : ['Europe/London', 'Europe/Berlin', 'Europe/Moscow', 'Asia/Yekaterinburg', 'America/New_York', 'America/Los_Angeles', 'Asia/Tokyo', 'Australia/Sydney']
// Смещение показываем на текущую дату: у некоторых поясов оно меняется летом.
const offsetLabel = zone => {
    const offset = new Intl.DateTimeFormat('en-GB', {timeZone: zone, timeZoneName: 'shortOffset'}).formatToParts(new Date()).find(part => part.type === 'timeZoneName')?.value || 'GMT'
    return offset === 'GMT' ? '+0' : offset.replace('GMT', '').replace('−', '-')
}
export const timeZoneOptions = [...new Set(['UTC', deviceTimeZone(), ...available])].sort().map(zone => ({value: zone, label: `${zone.replace(/_/g, ' ')} ${offsetLabel(zone)}`}))
