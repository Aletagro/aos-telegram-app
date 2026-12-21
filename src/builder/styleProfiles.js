function average(value) {
    const dice = /^(\d*)D(\d+)(?:\+(\d+))?$/.exec(value)
    if (!dice) return Number(value) || 0
    return Number(dice[1] || 1) * (Number(dice[2]) + 1) / 2 + Number(dice[3] || 0)
}

const success = value => (7 - parseInt(value, 10)) / 6

// Expected damage against a 4+ save. Use the strongest profile, since weapons
// may be alternatives and the generator doesn't choose equipment.
function firepower(weapon) {
    const failedSave = Math.min(1, (3 + (Number(weapon.rend) || 0)) / 6)
    const range = parseInt(weapon.range, 10)
    const reach = range >= 18 ? 1.15 : range >= 12 ? 1 : .6
    return average(weapon.attacks) * success(weapon.hit) * success(weapon.wound) *
        failedSave * average(weapon.damage) * reach || 0
}

function supportTargets(ability) {
    const effect = (ability.effect || '').replace(/\*\*/g, '')
    if (!/heal\b|ward\b|add .*?(?:save|hit|wound) rolls?|add .*?attacks characteristic|return .*models?/i.test(effect)) return []
    const text = [ability.declare, ability.effect].join(' ')
    return Array.from(text.matchAll(/friendly\s+((?:\*\*[^*]+\*\*\s*)*)(?:units?|models?|heroes)\b[^.]*?within/gi),
        match => match[1].replace(/\*\*/g, '').trim().toLowerCase())
}

export function styleProfiles(data) {
    const ranged = new Map()
    const mobile = new Set()
    const extraMove = new Set()
    const support = new Map()
    for (const weapon of data.warscroll_weapon) {
        if (weapon.type !== 'ranged') continue
        const id = weapon.warscrollId
        ranged.set(id, Math.max(ranged.get(id) || 0, firepower(weapon)))
    }
    for (const ability of data.warscroll_ability) {
        const id = ability.warscrollId
        const text = (ability.effect || '').replace(/\*\*/g, '')
        if (/remove this unit from the battlefield[^.]*set (?:it up|up it|this unit up)|this unit can use [^.]*charge abilities even if it used a run/i.test(text)) mobile.add(id)
        if (/this unit can (?:immediately )?(?:make a (?:normal |free )?move|move up to)|add .*?to (?:the )?move characteristic of this unit/i.test(text)) extraMove.add(id)
        const targets = supportTargets(ability)
        if (targets.length) support.set(id, [...(support.get(id) || []), ...targets])
    }
    const cache = new Map()
    return function profile(unit) {
        const key = unit.id + (unit.isReinforced ? '+' : '')
        if (cache.has(key)) return cache.get(key)
        const keywords = unit.referenceKeywords || ''
        const tags = keywords.split(/,\s*/)
        const hero = tags.includes('Hero')
        const models = (unit.modelCount || 1) * (unit.isReinforced ? 2 : 1)
        const points = unit.points || 0
        const wizard = keywords.match(/Wizard(?: \((\d+)\))?/)
        const magic = wizard ? Number(wizard[1] || 1) : 0
        const efficiency = (ranged.get(unit.id) || 0) * models * 100 / Math.max(points, 1)
        const shooting = efficiency >= 1.1
        const move = parseInt(unit.move, 10) || 0
        const fast = move >= 10 || mobile.has(unit.id)
        const mobility = Math.min(1, move / 15 + (mobile.has(unit.id) ? .6 : 0) + (extraMove.has(unit.id) ? .3 : 0))
        const line = !hero && parseInt(unit.save, 10) <= 4 && models * parseInt(unit.health, 10) >= 8
        const targets = support.get(unit.id) || []
        const scores = {
            heroes: Number(hero), monsters: Number(tags.includes('Monster')),
            msu: Number(!hero && !unit.isReinforced && points <= 180),
            horde: models * 15 / Math.max(points, 1),
            elite: Number(points >= 200 && points / models >= 40),
            magic, shooting: Number(shooting), fast: Number(fast),
            castle: Number(!!targets.length) + Number(line) + Number(shooting || magic > 0)
        }
        const labels = [...tags, unit.name || ''].map(tag => tag.toLowerCase().replace(/ \(\d+\)$/, ''))
        const result = {scores, models, points, line, targets, labels, mobility, efficiency}
        cache.set(key, result)
        return result
    }
}

export function supportsAlly(source, index, profiles) {
    return source.targets.some(target => profiles.some((ally, other) => {
        // Two copies of a unit can support each other even when their profile is cached.
        if (index === other) return false
        if (!target || ally.labels.includes(target)) return true
        let remaining = ' ' + target + ' '
        for (const tag of ally.labels) remaining = remaining.replace(' ' + tag + ' ', ' ')
        return !remaining.trim()
    }))
}
