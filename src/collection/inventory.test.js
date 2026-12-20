import React from 'react'
import {MemoryRouter} from 'react-router-dom'
import {act, fireEvent, render, screen} from '@testing-library/react'
import {createCatalog} from './catalog'
import {availability, fillWishlist, requirements, rosterNeeds} from './inventory'
import {changeCount, readCollection, saveCollection} from './storage'
import CollectionCheck from './CollectionCheck'
import AddUnit from '../builder/AddUnit'
import {builderFilters, roster} from '../utilities/appState'

const db = require('../utilities/db')
db.setDatabase(require('../dataBase.json'))
const catalog = createCatalog(db.data)
const warriors = catalog.byName['saurus warriors']
const size = warriors.unit.modelCount
const source = {regiments: [{units: [{...warriors.unit, isReinforced: true}]}], auxiliaryUnits: [warriors.unit]}

beforeEach(() => localStorage.clear())

test('reinforcements and auxiliaries use the same pool, including alternate profiles', () => {
    const used = rosterNeeds(catalog, source)
    expect(used.get(warriors.key)).toBe(3 * size)
    const rows = changeCount({}, warriors, 'owned', 4 * size - 1)
    expect(availability(requirements(catalog, [warriors.unit]), rows, used).covered).toBe(size - 1)
    const model = catalog.models.find(item => item.variants.length > 1)
    expect(requirements(catalog, model.variants).size).toBe(1)
})

test('terrain, lore and regiment appear exactly once when loaded from a saved roster', () => {
    const group = catalog.groups[0]
    const lore = catalog.lores[0]
    const saved = {regimentOfRenown: group, manifestationLore: lore.name, factionTerrain: 'Herdstone'}
    const needs = rosterNeeds(catalog, saved)
    expect(needs.get('herdstone')).toBe(1)
    group.members.forEach(member => expect(needs.get(member.key)).toBe(member.amount))
    lore.members.forEach(member => expect(needs.get(member.key)).toBe(member.amount))
    expect(rosterNeeds(catalog, {...saved, manifestationsList: lore.members.map(m => m.unit)})).toEqual(needs)
})

test('wishlist only fills the gap and preserves larger wishes', () => {
    const rows = changeCount({}, warriors, 'wishlist', 7)
    expect(fillWishlist(catalog, rows, [{key: warriors.key, amount: 3}])).toBe(rows)
    saveCollection(rows)
    render(<CollectionCheck roster={source}/>)
    fireEvent.click(screen.getByText('My Collection'))
    fireEvent.click(screen.getByText('Add missing models to Wishlist'))
    expect(readCollection(catalog)[warriors.key].wishlist).toBe(size * 3)
    expect(screen.getByRole('status')).toBeTruthy()
})

test('the picker keeps fully used heroes visible', () => {
    const army = catalog.sections.find(item => item.name === 'Seraphon')
    const hero = catalog.byName['lord kroak']
    saveCollection(changeCount({}, hero, 'owned', 1))
    const picker = () => <MemoryRouter initialEntries={[{pathname: '/addUnit', state: {alliganceId: army.id, regimentId: 0}}]}><AddUnit/></MemoryRouter>
    const view = render(picker())
    expect(screen.queryByText(/owned ·/)).toBeNull()
    fireEvent.click(screen.getByRole('switch', {name: 'Only from my collection'}))
    expect(screen.getByText('1 owned · 1 unused')).toBeTruthy()
    roster.auxiliaryUnits.push(hero.unit)
    try {
        view.rerender(picker())
        expect(screen.getByText('1 owned · All used')).toBeTruthy()
        const other = catalog.byName['slann starmaster']
        act(() => saveCollection(changeCount(readCollection(catalog), other, 'owned', 1)))
        // Alternate warscrolls for the same model must all precede the used hero.
        const labels = screen.getAllByText(/owned ·/).map(label => label.textContent)
        expect(labels.pop()).toBe('1 owned · All used')
        expect(new Set(labels)).toEqual(new Set(['1 owned · 1 unused']))
    } finally {
        roster.auxiliaryUnits.pop()
        builderFilters.collectionOnly = false
    }
})

test('the hero filter counts companions and updates when another tab adds them', () => {
    const army = catalog.sections.find(item => item.name === 'Sons of Behemat')
    const companion = catalog.byName['ancient ghyrochs']
    const hero = catalog.byId[companion.unit.requiredPrimaryHeroWarscrollId]
    const rows = changeCount({}, hero, 'owned', 1)
    saveCollection(rows)
    render(<MemoryRouter initialEntries={[{pathname: '/addUnit', state: {alliganceId: army.id, regimentId: 0}}]}>
        <AddUnit/>
    </MemoryRouter>)
    fireEvent.click(screen.getByRole('switch', {name: 'Only from my collection'}))
    try {
        expect(screen.getByText('1 owned · 1 unused')).toBeTruthy()
        act(() => saveCollection(changeCount(rows, companion, 'owned', 1)))
        expect(screen.getByText('2 owned · 2 unused')).toBeTruthy()
        act(() => saveCollection(changeCount(rows, companion, 'owned', 2)))
        expect(screen.getByText('3 owned · 3 unused')).toBeTruthy()
    } finally {
        builderFilters.collectionOnly = false
    }
})

test('a hidden filter does not restrict another army or a wishlist-only army', () => {
    const army = catalog.sections.find(item => item.name === 'Seraphon')
    const rows = changeCount({}, catalog.byName.herdstone, 'owned', 1)
    saveCollection(changeCount(rows, warriors, 'wishlist', 10))
    builderFilters.collectionOnly = true
    try {
        render(<MemoryRouter initialEntries={[{pathname: '/addUnit', state: {alliganceId: army.id, regimentId: 0}}]}>
            <AddUnit/>
        </MemoryRouter>)
        expect(screen.queryByRole('switch', {name: 'Only from my collection'})).toBeNull()
        expect(screen.queryByText(/owned ·/)).toBeNull()
        expect(screen.getByText(/Lord Kroak/)).toBeTruthy()
    } finally {
        builderFilters.collectionOnly = false
    }
})

test('editing a missing model updates collection, wishlist and roster coverage together', () => {
    const hero = catalog.byName['lord kroak']
    saveCollection(changeCount({}, hero, 'wishlist', 1))
    render(<CollectionCheck roster={{auxiliaryUnits: [hero.unit]}}/>)
    fireEvent.click(screen.getByText('My Collection'))
    fireEvent.click(screen.getByText(hero.name))
    fireEvent.click(screen.getByLabelText('+ Owned'))
    fireEvent.click(screen.getByText('Save'))
    expect(readCollection(catalog)[hero.key]).toMatchObject({owned: 1, wishlist: 0})
    expect(screen.getByText('1 / 1')).toBeTruthy()
    expect(screen.queryByText('Missing models')).toBeNull()
})

test('seven Boss-Stompers show total stock and remaining models after adding a squad', () => {
    const army = catalog.sections.find(item => item.name === 'Sons of Behemat')
    const model = catalog.byName['boss stompers']
    saveCollection(changeCount({}, model, 'owned', 7))
    const picker = () => <MemoryRouter initialEntries={[{pathname: '/addUnit', state: {alliganceId: army.id, isAuxiliary: true}}]}>
        <AddUnit/>
    </MemoryRouter>
    const view = render(picker())
    fireEvent.click(screen.getByRole('switch', {name: 'Only from my collection'}))
    try {
        expect(screen.getByText('7 owned · 7 unused')).toBeTruthy()
        roster.auxiliaryUnits.push(model.unit)
        view.rerender(picker())
        expect(screen.getByText('7 owned · 4 unused')).toBeTruthy()
        roster.auxiliaryUnits.push(model.unit)
        view.rerender(picker())
        const points = roster.points.all
        try {
            fireEvent.click(screen.getByText('7 owned · 1 unused'))
            expect(roster.auxiliaryUnits).toHaveLength(3)
            expect(availability(rosterNeeds(catalog, roster), readCollection(catalog)).missing)
                .toEqual([{key: model.key, amount: 2}])
            view.rerender(picker())
            expect(screen.getByText('7 owned · All used')).toBeTruthy()
        } finally {
            roster.points.all = points
        }
    } finally {
        roster.auxiliaryUnits = []
        builderFilters.collectionOnly = false
    }
})
