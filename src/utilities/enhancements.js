const db = require('./db')

export const isCogfortUnit = unit => unit.id === '0c632405-8a16-4429-8437-11e6dfdcca1c' || unit.id === '9d0a2d00-22f4-49b3-9c66-af03cefb4b93'

export function canTakeOtherEnhancement(unit, group) {
    if (isCogfortUnit(unit) && group.name === 'Ironweld Innovations') return true
    const data = db.data
    const tags = unit.referenceKeywords || ''
    if (tags.includes('Unique')) return false
    const links = row => row.abilityGroupId === group.id
    const allowed = data.ability_group_required_warscroll.filter(links)
    if (allowed.length && !allowed.some(row => row.warscrollId === unit.id)) return false
    const matches = row => tags.includes(data.keyword.find(tag => tag.id === row.keywordId)?.name)
    const required = data.ability_group_required_keyword.filter(links)
    return (!required.length || required.some(matches)) &&
        !data.ability_group_excluded_keyword.some(row => links(row) && matches(row))
}
