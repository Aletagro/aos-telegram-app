import React from 'react'
import {fireEvent, render, screen, within} from '@testing-library/react'
import {MemoryRouter, Routes, Route} from 'react-router-dom'
import {TabContext, createTabUiState} from '../navigation/TabContext'
import Collection from './Collection'
import {armyStats, createCatalog, modelSections} from './catalog'
import {addSet, changeCount, parseCollection, serialize, readCollection, total} from './storage'
import CollectionExport, {spreadsheet} from './CollectionExport'

const db = require('../utilities/db')
db.setDatabase(require('../dataBase.json'))
const catalog = createCatalog(db.data)
const warriors = catalog.models.find(item => item.name === 'Saurus Warriors')

beforeEach(() => localStorage.clear())

test('every warscroll resolves to one model including terrain, manifestations and Legends', () => {
    expect(Object.keys(catalog.byId)).toHaveLength(db.data.warscroll.length)
    expect(catalog.byName.herdstone.unit.isLegends).toBe(true)
    expect(catalog.byName['purple sun of shyish']).toBeTruthy()
    expect(catalog.groups.length).toBeGreaterThan(0)
    const variants = db.data.warscroll.filter(item => item.name.includes('Grey Seer on Screaming Bell'))
    expect(variants.length).toBeGreaterThan(1)
    expect(new Set(variants.map(item => catalog.byId[item.id].key)).size).toBe(1)
    expect(catalog.byName.mantrappers).not.toBe(catalog.byName['hrothgorn mantrapper'])
})

test('partial units, progress and wishlist survive an ID change or a missing model', () => {
    let rows = changeCount({}, warriors, 'owned', 7)
    rows = changeCount(rows, warriors, 'painted', 4)
    rows = changeCount(rows, warriors, 'wishlist', 3)
    expect(rows[warriors.key]).toMatchObject({owned: 7, assembled: 4, painted: 4, wishlist: 3})
    const backup = serialize(rows)
    const updated = {...warriors, id: 'replacement'}
    const after = parseCollection(backup, {byId: {}, byName: {[warriors.key]: updated}})
    expect(after[warriors.key].id).toBe(updated.id)
    expect(total(after, 'owned')).toBe(7)
    expect(parseCollection(backup, {byId: {}, byName: {}})).toEqual(rows)
    expect(spreadsheet(rows, catalog)).toContain('"Seraphon","Saurus Warriors",7,4,4,3')
    expect(() => parseCollection('{"version":2}', catalog)).toThrow()
    const reduced = changeCount(rows, warriors, 'owned', 2)
    expect(reduced[warriors.key]).toMatchObject({owned: 2, assembled: 2, painted: 2, wishlist: 3})
})

function open() {
    return render(<TabContext.Provider value={{active: true, ui: createTabUiState()}}>
        <MemoryRouter initialEntries={['/collection']}>
            <Routes>
                <Route path="/warscroll" element={<p>Warscroll opened</p>}/>
                <Route path="/collection" element={<Collection/>}/>
                <Route path="/collection/models" element={<Collection/>}/>
            </Routes>
        </MemoryRouter>
    </TabContext.Provider>)
}

test('update through army, edit painting progress and reopen in personal collection', () => {
    const view = open()
    expect(screen.queryByText('Seraphon')).toBeNull()
    expect(screen.getByText('Your collection is empty')).toBeTruthy()
    fireEvent.click(screen.getByText('Add miniatures'))
    expect(screen.queryByText('All models')).toBeNull()
    fireEvent.click(screen.getByText('Seraphon'))
    const unit = screen.getByText('Saurus Warriors').closest('button').parentElement
    fireEvent.click(within(unit).getByText('Add'))
    fireEvent.click(screen.getByLabelText('+ Saurus Warriors'))
    fireEvent.click(screen.getByLabelText('Edit · Saurus Warriors'))
    fireEvent.click(screen.getByLabelText('+ Painted'))
    fireEvent.click(screen.getByText('Save'))
    expect(readCollection(catalog)[warriors.key]).toMatchObject({owned: warriors.unit.modelCount + 1, assembled: 1, painted: 1})
    view.unmount()
    open()
    expect(screen.queryByText('Saurus Warriors')).toBeNull()
    expect(screen.getByText('Seraphon')).toBeTruthy()
    expect(screen.getByText(/Models · ≈/)).toBeTruthy()
    expect(screen.queryByText('All models')).toBeNull()
    expect(screen.queryByText('Lord Kroak')).toBeNull()
    expect(screen.queryByRole('searchbox')).toBeNull()
    const points = '≈ ' + armyStats([warriors], readCollection(catalog)).points + ' pts'
    expect(screen.getByText(points)).toBeTruthy()
    fireEvent.click(screen.getByText('Seraphon'))
    expect(screen.getByText(points)).toBeTruthy()
    expect(screen.getByLabelText('Saurus Warriors').value).toBe(String(warriors.unit.modelCount + 1))
    fireEvent.click(screen.getByText('Saurus Warriors'))
    expect(screen.getByText('Warscroll opened')).toBeTruthy()
})

test('unreadable storage is preserved', () => {
    localStorage.setItem('aosCollection', 'broken')
    open()
    expect(screen.getByRole('alert')).toBeTruthy()
    expect(localStorage.getItem('aosCollection')).toBe('broken')
})

test('partial squads contribute proportional points and each model appears once by type', () => {
    const rows = changeCount({}, warriors, 'owned', 3)
    expect(armyStats([warriors], rows)).toEqual({owned: 3, points: Math.round(3 * warriors.unit.points / warriors.unit.modelCount)})
    const keys = modelSections(catalog.models).flatMap(section => section.members.map(model => model.key))
    expect(keys.sort()).toEqual(catalog.models.map(model => model.key).sort())
})

test('a regiment with repeated squads counts all miniatures in the wishlist', () => {
    const link = db.data.ability_group_regiment_of_renown_linked_warscroll.find(item => item.maxCount > 1)
    const group = catalog.groups.find(item => item.id === link.abilityGroupId)
    const rows = addSet({}, group.members, 'wishlist')
    const unit = db.data.warscroll.find(item => item.id === link.warscrollId)
    expect(rows[catalog.byId[unit.id].key].wishlist).toBe(unit.modelCount * link.maxCount)
    expect(total(rows, 'owned')).toBe(0)
})

test('add an entire manifestation lore from its accordion', () => {
    open()
    fireEvent.click(screen.getByText('Add miniatures'))
    fireEvent.click(screen.getByText('Manifestations'))
    const lore = catalog.lores.find(item => item.name === 'Morbid Conjuration')
    fireEvent.click(screen.getByText(lore.name))
    fireEvent.click(screen.getByText('Add all'))
    const rows = readCollection(catalog)
    expect(Object.keys(rows).sort()).toEqual(lore.members.map(member => member.key).sort())
    lore.members.forEach(model => expect(rows[model.key].owned).toBe(model.unit.modelCount || 1))
})

test('Legends badge stays visible on an owned army card', () => {
    localStorage.setItem('aosCollection', serialize(changeCount({}, catalog.byName.herdstone, 'owned', 1)))
    open()
    const army = screen.getByText('Beasts of Chaos').closest('button')
    expect(within(army).getByText('Legends')).toBeTruthy()
    fireEvent.click(army)
    expect(screen.getByText('Herdstone')).toBeTruthy()
    expect(screen.queryByText('Beastlord')).toBeNull()
})

test('all models remain reachable through the catalog and all regiments through their alliances', () => {
    const regiments = catalog.alliances.flatMap(section => section.regiments)
    expect(new Set(regiments)).toEqual(new Set(catalog.groups))
    const available = new Set([...catalog.other, ...[...regiments, ...catalog.lores].flatMap(set => set.members)].map(model => model.key))
    const factions = new Set(catalog.sections.map(army => army.id))
    expect(catalog.models.filter(model => !available.has(model.key) && !model.armies.some(id => factions.has(id))).map(model => model.name)).toEqual([])
})

test('the collection separates both Orruk factions', () => {
    const names = catalog.sections.map(section => section.name)
    expect(names).toEqual(expect.arrayContaining(['Ironjawz', 'Kruleboyz']))
    expect(names).not.toContain('Orruk Warclans')
})

test('only new models consume wishes, including additions from regiments', () => {
    let rows = changeCount({}, warriors, 'wishlist', 5)
    rows = changeCount(rows, warriors, 'owned', 2)
    expect(rows[warriors.key].wishlist).toBe(3)
    rows = changeCount(rows, warriors, 'owned', 1)
    expect(rows[warriors.key].wishlist).toBe(3)
    rows = addSet(rows, [{...warriors, amount: 4}], 'owned')
    expect(rows[warriors.key]).toMatchObject({owned: 5, wishlist: 0})
})

test('keep fulfilled wishes until leaving and paint the whole squad in one tap', () => {
    localStorage.setItem('aosCollection', serialize(changeCount({}, warriors, 'wishlist', 1)))
    const view = open()
    fireEvent.click(screen.getByText('Wishlist'))
    fireEvent.click(screen.getByText('Add'))
    expect(readCollection(catalog)[warriors.key].wishlist).toBe(0)
    fireEvent.click(screen.getByLabelText('Edit · Saurus Warriors'))
    fireEvent.click(screen.getByText('Mark all as painted'))
    fireEvent.click(screen.getByText('Save'))
    const count = warriors.unit.modelCount
    expect(readCollection(catalog)[warriors.key]).toMatchObject({assembled: count, painted: count, owned: count})
    view.unmount()
    open()
    fireEvent.click(screen.getByText('Wishlist'))
    expect(screen.queryByText('Saurus Warriors')).toBeNull()
})

test.each(['Painted', 'Assembled'])('empty %s offers an action', field => {
    open()
    fireEvent.click(screen.getByText(field))
    expect(screen.queryByText('No results found')).toBeNull()
    fireEvent.click(screen.getByText('Add miniatures'))
    expect(screen.getByText('Ironjawz')).toBeTruthy()
})

test('collection omits the default squad size from the model subtitle', () => {
    const model = catalog.byName['boss stompers']
    localStorage.setItem('aosCollection', serialize(changeCount({}, model, 'owned', 7)))
    open()
    fireEvent.click(screen.getByText('Sons of Behemat'))
    expect(screen.getByText(model.unit.points + ' pts · Painted 0/7')).toBeTruthy()
})

test('CSV groups by army without counting shared miniatures twice', () => {
    const sections = [{id: 1, name: 'Order'}, {id: 2, name: 'Death'}]
    const byName = {a: {armies: [1]}, b: {armies: [2]}, c: {armies: [1, 2]}}
    const rows = {a: {name: 'A'}, b: {name: 'B'}, c: {name: 'C'}, d: {name: 'D'}}
    expect(spreadsheet(rows, {sections, byName}).split('\r\n').slice(1)).toEqual([
        '"Death","B",,,,', '"Order","A",,,,', '"Order / Death","C",,,,', '"Other","D",,,,'
    ])
})

test('progress separates unassembled models from the painting queue and scopes both to an army', () => {
    let rows = changeCount({}, warriors, 'owned', 10)
    rows = changeCount(rows, warriors, 'assembled', 7)
    rows = changeCount(rows, warriors, 'painted', 2)
    rows = changeCount(rows, catalog.byName.herdstone, 'owned', 1)
    localStorage.setItem('aosCollection', serialize(rows))
    open()
    expect(screen.getByText('To assemble (4)')).toBeTruthy()
    fireEvent.click(screen.getByText('Seraphon'))
    expect(screen.getByText('To assemble (3)')).toBeTruthy()
    expect(screen.getByText('Ready to paint (5)')).toBeTruthy()
    expect(screen.getByText('Assembled 70%')).toBeTruthy()
    expect(screen.getByText('Painted 20%')).toBeTruthy()
})

test('the model range counts distinct owned entries, including Legends, and excludes wishes', () => {
    const army = catalog.sections.find(section => section.name === 'Beasts of Chaos')
    const models = catalog.models.filter(model => model.armies.includes(army.id))
    const rows = Object.fromEntries(models.map(({key, name, id}, i) =>
        [key, {id, name, owned: i ? 5 : 0, assembled: 0, painted: 0, wishlist: i ? 0 : 1}]))
    localStorage.setItem('aosCollection', serialize(rows))
    const view = open()
    fireEvent.click(screen.getByText(army.name))
    const range = screen.getByRole('progressbar', {name: 'Model range'})
    expect(range.max).toBe(models.length)
    expect(range.value).toBe(models.length - 1)
    expect(screen.getByText('Add miniatures')).toBeTruthy()
    view.unmount()
    localStorage.setItem('aosCollection', serialize(changeCount(rows, models[0], 'owned', 1)))
    open()
    fireEvent.click(screen.getByText(army.name))
    expect(screen.getByText('Model range ✦ ' + models.length + ' / ' + models.length)).toBeTruthy()
    expect(screen.queryByText('Add miniatures')).toBeNull()
    expect(screen.getByText('Generate army list')).toBeTruthy()
})

test('add miniatures from a personal army opens its full catalogue directly', () => {
    localStorage.setItem('aosCollection', serialize(changeCount({}, warriors, 'owned', 10)))
    open()
    fireEvent.click(screen.getByText('Seraphon'))
    expect(screen.queryByText('Lord Kroak')).toBeNull()
    fireEvent.click(screen.getByText('Add miniatures'))
    expect(screen.getByText('Lord Kroak')).toBeTruthy()
    expect(screen.getByText('Saurus Warriors')).toBeTruthy()
    expect(screen.queryByText('Beastlord')).toBeNull()
})

test('export offers CSV and the collection card without JSON file controls', () => {
    const showCard = jest.fn()
    render(<CollectionExport rows={{}} catalog={catalog} close={jest.fn()} showCard={showCard}/>)
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('Download')).toBeTruthy()
    expect(dialog.querySelector('input[type=file]')).toBeNull()
    expect(dialog.textContent).not.toMatch(/JSON|backup/i)
    fireEvent.click(within(dialog).getByText('Collection card'))
    expect(showCard).toHaveBeenCalledTimes(1)
})

test('Melusai Ironscale has only the regular army even when added by Spearhead ID', () => {
    const unit = db.data.warscroll.find(u => u.name === 'Melusai Ironscale' && u.isSpearhead)
    const model = catalog.byId[unit.id]
    expect(catalog.sections.filter(a => model.armies.includes(a.id)).map(a => a.name)).toEqual(['Daughters of Khaine'])
    expect(model.unit.points).toBeGreaterThan(0)
})
