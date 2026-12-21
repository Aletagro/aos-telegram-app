import {styleEvaluator} from './armyStyles'

const unit = (id, tags = 'Infantry', points = 100) => ({id, referenceKeywords: tags, points, move: '5"', health: '10', save: '4+'})
const slow = unit('slow')
const mage = unit('mage', 'Hero, Wizard (1)')
const data = {warscroll_weapon: [], warscroll_ability: [
    {warscrollId: 'teleport', effect: 'Remove this unit from the battlefield and set it up again.'},
    {warscrollId: 'runner', effect: 'This unit can use **CHARGE** abilities even if it used a **RUN** ability in the same turn.'},
    {warscrollId: 'step', effect: 'This unit can move up to D6".'},
    {warscrollId: 'mage', effect: 'Add 1 to hit rolls for friendly **SKAVEN INFANTRY** units wholly within 12" of this unit.'}
]}
const {evaluate} = styleEvaluator(data, 2000)

test('Herohammer starts at 65 percent with two heroes', () => {
    const heroes = [unit('a', 'Hero', 300), unit('b', 'Hero', 350)]
    expect(evaluate([...heroes, unit('c', 'Infantry', 350)]).heroes).toBe(.65)
    expect(evaluate([...heroes, unit('d', 'Infantry', 360)]).heroes).toBeUndefined()
    expect(evaluate([mage]).heroes).toBeUndefined()
})

test('MSU requires six small squads at 2000, three at 1000, and rewards mobility', () => {
    const five = Array(5).fill(slow)
    expect(evaluate([...five, mage]).msu).toBeUndefined()
    const baseline = evaluate([...five, slow]).msu
    expect(baseline).toBeGreaterThan(0)
    for (const mobile of [unit('step'), unit('teleport'), unit('runner'), {...unit('swift'), move: '9"'}]) {
        expect(evaluate([...five, mobile]).msu).toBeGreaterThan(baseline)
    }
    expect(styleEvaluator(data, 1000).evaluate(five.slice(0, 3)).msu).toBeGreaterThan(0)
})

test('teleport and run and charge count for Fast Attack, minor movement alone does not', () => {
    expect(evaluate([unit('teleport'), unit('runner')]).fast).toBe(1)
    expect(evaluate([unit('step'), unit('runner')]).fast).toBeUndefined()
})

test('Castle needs another ally with all the required keywords', () => {
    expect(evaluate([mage, slow]).castle).toBeUndefined()
    expect(evaluate([mage, unit('rats', 'Infantry, Chaos, Skaven')]).castle).toBeGreaterThan(0)
})

test('incidental Ironjawz shooting does not qualify, dedicated ranged troops do', () => {
    const db = require('../dataBase.json').data
    const army = styleEvaluator(db, 2000)
    const units = db.warscroll.filter(u => !u.isSpearhead && !u.isLegends && u.points)
    const orruks = units.filter(u => u.referenceKeywords?.includes('Ironjawz'))
    expect(orruks.length).toBeGreaterThan(2)
    expect(orruks.filter(u => army.preference(u, 'shooting') > 0)).toEqual([])
    const shooters = units.find(u => u.name === 'Grundstok Thunderers')
    expect(army.evaluate([shooters, shooters]).shooting).toBeGreaterThan(0)
})
