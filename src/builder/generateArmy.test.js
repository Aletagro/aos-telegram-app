import {recalculatePoints} from '../utilities/loadList'
import {createCatalog} from '../collection/catalog'
import {armyOptions, armySearch} from './generateArmy'
import {getDropsCount, getErrors} from '../utilities/utils'
import {roster} from '../utilities/appState'

const db = require('../utilities/db')
db.setDatabase(require('../dataBase.json'))
const catalog = createCatalog(db.data)
const generateArmies = (config, catalog, rows, settings) => {
    let seed = 42
    const random = () => {
        seed = (seed * 16807) % 2147483647
        return seed / 2147483647
    }
    const search = armySearch(config, catalog, rows, settings, random)
    let step = search.next()
    while (!step.done) step = search.next()
    return step.value.lists
}

const configFor = name => armyOptions(catalog.sections.find(army => army.name === name))

test.each(['Seraphon', 'Skaven', 'Sons of Behemat', 'Stormcast Eternals'])('valid %s lists without changing the live editor', name => {
    const before = JSON.stringify(roster)
    const config = configFor(name)
    const lists = generateArmies(config, catalog, {}, {drops: 2, limit: 1500})
    expect(lists.length).toBeGreaterThan(0)
    for (const list of lists) {
        expect(getErrors(list)).toEqual([])
        expect(getDropsCount(list)).toBeLessThanOrEqual(2)
        expect(list.points.all).toBeLessThanOrEqual(1500)
        expect(list.regiments[0].units.length).toBeGreaterThan(0)
    }
    expect(JSON.stringify(roster)).toBe(before)
})

test('a painted collection supplies two required squads, no extra terrain or unpainted models', () => {
    const config = configFor('Seraphon')
    const hero = catalog.byName['slann starmaster']
    const unit = catalog.byName['saurus warriors']
    const rows = {[hero.key]: {owned: 1, painted: 1}, [unit.key]: {owned: 40, painted: 20}}
    const options = {pool: 'painted', required: {[unit.id]: 2}, drops: 1}
    const lists = generateArmies(config, catalog, rows, options)
    expect(lists.length).toBeGreaterThan(0)
    for (const list of lists) {
        const [leader, ...troops] = list.regiments[0].units
        expect(catalog.byId[leader.id].key).toBe(hero.key)
        expect(troops.map(item => item.id)).toEqual([unit.id, unit.id])
        expect(list.factionTerrain).toBe('')
        expect(list.points.all).toBe(leader.points + 2 * unit.unit.points + list.points.battleFormation)
    }
    expect(generateArmies(config, catalog, rows, {...options, excluded: [unit.id]})).toEqual([])
})

test('completion keeps manual choices, notes, general, and selected formation isolated', () => {
    const config = configFor('Seraphon')
    const hero = catalog.byName['slann starmaster'].unit
    const source = config.army
    source.regiments = [{units: [{...hero, weaponOptions: {selection: 1}}], heroId: hero.id, points: hero.points}]
    source.generalRegimentIndex = 0
    source.noteText = 'keep'
    source.points.all = hero.points
    source.battleFormation = config.battleFormations[0].name
    const before = JSON.stringify(source)
    const result = generateArmies(armyOptions({id: source.allegianceId, name: source.allegiance}, source), catalog, {}, {drops: 1})
    expect(result.length).toBeGreaterThan(0)
    expect(result[0].regiments[0].units[0]).toEqual(source.regiments[0].units[0])
    expect(result[0].generalRegimentIndex).toBe(0)
    expect(result[0].noteText).toBe('keep')
    expect(result[0].battleFormation).toBe(source.battleFormation)
    result[0].regiments[0].units[0].weaponOptions.selection = 2
    expect(JSON.stringify(source)).toBe(before)
})

test('generated rosters validate and retain their cost after a database recalculation', () => {
    const discrepancies = []
    const empty = []
    for (const faction of [...catalog.sections, ...db.data.faction_keyword.filter(item => item.armyOfRenown)]) {
        const config = armyOptions(faction)
        const lists = generateArmies(config, catalog, {}, {legends: !!faction.isLegends})
        if (!lists.length) empty.push(faction.name)
        for (const list of lists) {
            expect(getErrors(list)).toEqual([])
            const previous = list.points.all
            recalculatePoints(list)
            if (list.points.all !== previous) discrepancies.push([faction.name, previous, list.points.all])
        }
    }
    expect(discrepancies).toEqual([])
    expect(empty).toEqual([])
}, 120000)

test('available playstyles have valid examples and targeted results match their style', () => {
    const {styleEvaluator, styles} = require('./armyStyles')
    const evaluator = styleEvaluator(db.data, 2000)
    const seen = new Set()
    for (const name of ['Seraphon', 'Skaven', 'Stormcast Eternals', 'Sons of Behemat']) {
        const config = configFor(name)
        let seed = 42
        const search = armySearch(config, catalog, {}, {discover: true}, () => (seed = seed * 16807 % 2147483647) / 2147483647)
        let step = search.next()
        while (!step.done) step = search.next()
        const {examples} = step.value
        if (name === 'Sons of Behemat') expect(examples.magic).toBeUndefined()
        for (const [style, example] of Object.entries(examples)) {
            expect(getErrors(example)).toEqual([])
            if (seen.has(style)) continue
            seen.add(style)
            const lists = generateArmies(config, catalog, {}, {style})
            for (const army of [example, ...lists]) {
                expect(getErrors(army)).toEqual([])
                expect(army.points.all).toBeLessThanOrEqual(2000)
                if (style !== 'balanced') expect(evaluator.evaluate(army.regiments.flatMap(r => r.units))[style]).toBeGreaterThan(0)
            }
        }
    }
    expect([...seen].sort()).toEqual(Object.keys(styles).sort())
}, 30000)

test('explicitly required Nagash remains eligible', () => {
    const config = configFor('Nighthaunt')
    const nagash = config.units.find(unit => unit.name.startsWith('Nagash,'))
    const lists = generateArmies(config, catalog, {}, {required: {[nagash.id]: 1}})
    expect(lists.length).toBeGreaterThan(0)
    for (const army of lists) {
        expect(army.regiments.flatMap(group => group.units).some(unit => unit.id === nagash.id)).toBe(true)
    }
})

test('a generated Slann gets both enhancements without modifying the source warscroll', () => {
    const hero = catalog.byName['slann starmaster']
    const rows = {[hero.key]: {owned: 1}}
    const [list] = generateArmies(configFor('Seraphon'), catalog, rows, {pool: 'owned'})
    const leader = list.regiments[0].units[0]
    expect(leader.heroicTrait).toBeTruthy()
    expect(leader.artefact).toBeTruthy()
    expect(hero.unit.artefact).toBeFalsy()
    expect(hero.unit.heroicTrait).toBeFalsy()
})

test('Visions of Fate cost points and only go to eligible models', () => {
    const mage = catalog.byName.magister
    const troops = catalog.byName['kairic acolytes']
    const rows = {[mage.key]: {owned: 1}, [troops.key]: {owned: 10}}
    const [army] = generateArmies(configFor('Disciples of Tzeentch'), catalog, rows,
        {pool: 'owned', required: {[troops.id]: 1}})
    const [leader, squad] = army.regiments[0].units
    expect(leader['Visions of Fate']).toBeFalsy()
    expect(squad['Visions of Fate-points']).toBeGreaterThan(0)
    expect(army.regiments[0].points).toBe(leader.points + squad.points)
    const total = army.points.all
    recalculatePoints(army)
    expect(army.points.all).toBe(total)
})
