import {findEnhancementByName} from '../utilities/utils'
import {armyOptions} from './generateArmy'
import {planRules, tacticScore} from './armyRules'
import {cloneDeep} from 'lodash'

const db = require('../utilities/db')
db.setDatabase(require('../dataBase.json'))

function build(faction, names, options = {}) {
    const config = armyOptions(db.data.faction_keyword.find(f => f.name === faction))
    const units = names.map(name => db.data.warscroll.find(u => u.name === name && !u.isSpearhead))
    const army = cloneDeep(config.army)
    army.regiments = [{units, points: 0}]
    army.pointsLimit = 2000
    expect(planRules(config, options, items => items).apply(army)).toBe(true)
    return army
}

test('formation follows friendly keywords and respects manual selection', () => {
    const units = ['Clanrats', 'Clanrats', 'Clanrats']
    expect(build('Skaven', units).battleFormation).toBe('Claw-horde')
    const formation = db.data.battle_formation.find(f => f.name === 'Warpcog Convocation')
    expect(build('Skaven', units, {formation: formation.id}).battleFormation).toBe(formation.name)
})

test('rampages never repeat, and Little and Unique units cannot take them', () => {
    const army = build('Sons of Behemat', ['Gatebreaker Mega-Gargant', 'Gatebreaker Mega-Gargant',
        'Mancrusher Gargant', 'King Brodd'])
    const [first, second, little, unique] = army.regiments[0].units
    const key = 'Realm-Shaking Rampages'
    expect(first[key]).toBeTruthy()
    expect(second[key]).toBeTruthy()
    expect(first[key]).not.toBe(second[key])
    expect(little[key]).toBeFalsy()
    expect(unique[key]).toBeFalsy()
    expect(unique.artefact).toBeFalsy()
    expect(unique.heroicTrait).toBeFalsy()
})

test('mobile lists favour flanking and a single hero cannot fulfil the Parch opener', () => {
    const slow = {mobility: .2, scores: {}}
    const fast = {mobility: 1, scores: {fast: 1}}
    const hero = {mobility: .4, scores: {heroes: 1}}
    const card = 'Flanking Firestorm'
    expect(tacticScore(card, [hero, fast, fast])).toBeGreaterThan(tacticScore(card, [hero, slow, slow]))
    expect(tacticScore('Legend of the Parch', [hero, fast, slow])).toBeLessThan(0)
})

test('saved enhancements and the builder use the same publication when names repeat', () => {
    const faction = db.data.faction_keyword.find(f => f.name === 'Khazalite Holds')
    const marks = armyOptions(faction).otherEnhancements.find(group => group.name === 'Marks of Vulcatrix')
    const current = marks.abilities.find(a => a.name === 'Thickened Scales')
    expect(findEnhancementByName(current.name, faction.id)).toEqual(current)
})
