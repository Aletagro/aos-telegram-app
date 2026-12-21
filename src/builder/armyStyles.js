import {styleProfiles, supportsAlly} from './styleProfiles'

// Each style gets a preference for individual picks and a minimum for the whole list.
export const styles = {
    balanced: {name: 'Balanced', description: 'No preference. Fill the points limit with a legal army.'},
    heroes: {name: 'Herohammer', description: 'Spend at least 65% of unit points on two or more heroes.'},
    monsters: {name: 'Monster Mash', description: 'Field at least two monsters worth half the army or more.'},
    msu: {name: 'MSU', description: 'At least six inexpensive, unreinforced troops per 2,000 points. Mobile units are preferred.'},
    horde: {name: 'Horde', description: 'Bring large numbers of models, aiming for at least 80 per 2,000 points.'},
    elite: {name: 'Elite', description: 'Concentrate points in expensive units with few models.'},
    magic: {name: 'Magic Heavy', description: 'Focus on wizards and their combined casting power.'},
    shooting: {name: 'Shooting', description: 'At least 40% of unit points in effective shooters. Range and expected damage per point matter.'},
    castle: {name: 'Castle', description: 'Combine a durable line and shooting or magic with support that matches an ally’s keywords.'},
    fast: {name: 'Fast Attack', description: 'At least half the unit points in fast units. A 10″ move, teleporting or running and charging qualifies.'}
}

export function styleEvaluator(data, limit) {
    const profile = styleProfiles(data)
    function evaluate(units) {
        const profiles = units.map(profile)
        const count = id => profiles.reduce((sum, p) => sum + p.scores[id], 0)
        const total = profiles.reduce((sum, p) => sum + p.points, 0) || 1
        const share = id => profiles.reduce((sum, p) => sum + p.points * p.scores[id], 0) / total
        const models = profiles.reduce((sum, p) => sum + p.models, 0)
        const scale = limit / 2000
        const scores = {}
        for (const [id, minimum] of Object.entries({heroes: .65, monsters: .5, elite: .5, shooting: .4, fast: .5})) {
            const fraction = share(id)
            if (fraction >= minimum && count(id) >= 2) scores[id] = fraction
        }
        if (scores.shooting) {
            const quality = profiles.reduce((sum, p) => sum + p.points * p.scores.shooting * Math.min(p.efficiency, 3), 0)
            scores.shooting += .15 * quality / total
        }
        if (count('msu') >= Math.max(3, 6 * scale)) {
            const mobile = profiles.reduce((sum, p) => sum + p.scores.msu * p.mobility, 0)
            scores.msu = (count('msu') + .5 * mobile) / (10 * scale)
        }
        if (models >= 80 * scale) scores.horde = models / (120 * scale)
        if (count('magic') >= Math.max(2, 4 * scale)) scores.magic = count('magic') / (6 * scale)
        if (profiles.some(p => p.line) && (count('shooting') || count('magic'))) {
            const support = profiles.filter(supportsAlly).length
            if (support) scores.castle = (support + profiles.filter(p => p.line || p.scores.shooting || p.scores.magic).length) / profiles.length
        }
        return scores
    }
    function preference(unit, id) {
        const p = profile(unit)
        if (id === 'msu') return p.scores.msu * (1 + p.mobility)
        if (id === 'shooting') return p.scores.shooting * Math.min(p.efficiency, 3)
        return p.scores[id]
    }
    return {evaluate, preference}
}
