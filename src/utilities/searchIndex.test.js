import {getSearchIndex, searchIndex} from './searchIndex'
import db from './db'
import database from '../dataBase.json'

db.setDatabase(database)
const index = getSearchIndex(db.data)
const search = (value, filters) => searchIndex(index, value, filters)

test.each([
    ['mawkrusha', 'Megaboss on Maw-Krusha'],
    ['lord change', 'Lord of Change'],
    ['kroak lord', 'Lord Kroak'],
    ['liberatos', 'Liberators'],
    ['libertaors', 'Liberators'],
    ['wizard seraphon', 'Lord Kroak']
])('%s finds %s', (query, name) => {
    expect(search(query).Warscrolls.map(x => x.title)).toContain(name)
})

test('ranks titles above rule text and retains all results', () => {
    expect(search('rally').Rules[0].title).toBe('Rally')
    expect(search('lord').Warscrolls.length).toBeGreaterThan(20)
    expect(search('move').Rules.length).toBeGreaterThan(40)
    expect(search('  - ')).toEqual({})
})

test('links to the correct parent', () => {
    expect(search('astral meditations')['Warscroll Abilities'][0].unit.name).toBe('Lord Kroak')
    expect(search('glade defenders')['Battle Formation'][0].item.name).toBe('Memories of the Fallen')
    expect(search('memories of the fallen')['Battle Formation'][0].title).toBe('Glade Defenders')
    expect(search('incinerate')['Battle Tactics'][0].source).toBe('Scorched Earth')
    expect(search('bloodstained coasts').Battleplans[0].title).toBe('Bloodstained Coasts')
})

test('supports aliases and excludes legends on demand', () => {
    expect(search('SCE').Allegiances[0].title).toBe('Stormcast Eternals')
    expect(search('крысы').Allegiances[0].title).toBe('Skaven')
    expect(search('lord', {hideLegends: true}).Warscrolls.some(x => x.legend)).toBe(false)
    expect(search('leadbelchers', {hidePotential: true}).Warscrolls).toBeUndefined()
})
