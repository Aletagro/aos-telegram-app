import {generatedMarker, rosterNote} from '../utilities/generatedRoster'
import {prepareListForBuilder} from '../utilities/loadList'
import React from 'react'
import {render, screen, fireEvent} from '@testing-library/react'
import {MemoryRouter, Routes, Route} from 'react-router-dom'
import {cloneDeep} from 'lodash'
import RosterEasy from '../components/RosterEasy'
import {rosterSnapshot, snapshotAsList} from '../tournaments/rosterSnapshot'
import ChooseGrandAlliance from './ChooseGrandAlliance'
import ChooseFaction from './ChooseFaction'
import ArmyGenerator from './ArmyGenerator'
import {roster} from '../utilities/appState'
import {getErrors, cleanBuilder} from '../utilities/utils'
import {saveCollection, changeCount} from '../collection/storage'
import {createCatalog} from '../collection/catalog'

const db = require('../utilities/db')
db.setDatabase(require('../dataBase.json'))
const faction = db.data.faction_keyword.find(item => item.name === 'Seraphon')
const catalog = createCatalog(db.data)
const hero = catalog.byName['slann starmaster']
const warriors = catalog.byName['saurus warriors']

beforeEach(() => {
    localStorage.clear()
    cleanBuilder()
    window.scrollTo = jest.fn()
})

function open(state) {
    render(<MemoryRouter initialEntries={['/builder', {pathname: '/armyGenerator', state}]}>
        <Routes>
            <Route path="/armyGenerator" element={<ArmyGenerator/>}/>
            <Route path="/builder" element={<p>Editor opened</p>}/>
        </Routes>
    </MemoryRouter>)
}

test('collection generates with owned models and applies only on selection', async () => {
    const rows = changeCount({}, hero, 'owned', 1)
    saveCollection(changeCount(rows, warriors, 'owned', 20))
    const before = cloneDeep(roster)
    open({collection: true, factionId: faction.id})
    fireEvent.click(screen.getAllByRole('combobox')[2])
    fireEvent.click(await screen.findByRole('option', {name: /Saurus Warriors ·/}))
    fireEvent.click(screen.getByText('Require'))
    fireEvent.click(screen.getByText('Generate army list'))
    const apply = await screen.findByText('Open in Builder', {}, {timeout: 5000})
    expect(screen.getByText(/Faction: Seraphon/)).toBeTruthy()
    expect(screen.queryByText(/Player:/)).toBeNull()
    expect(roster).toEqual(before)
    fireEvent.click(apply)
    expect(screen.getByText('Editor opened')).toBeTruthy()
    expect(rosterNote(roster).generated.style).toBe('balanced')
    expect(getErrors(roster)).toEqual([])
    expect(roster.regiments[0].units.some(unit => unit.id === warriors.id)).toBe(true)
})

test('complete returns to the editor with the original general and notes', async () => {
    Object.assign(roster, {allegianceId: faction.id, allegiance: faction.name, noteText: 'Original', generalRegimentIndex: 0,
        points: {all: hero.unit.points}, regiments: [{units: [hero.unit], points: hero.unit.points, heroId: hero.id}]})
    const before = cloneDeep(roster)
    open({complete: true, factionId: faction.id})
    fireEvent.click(screen.getByText('Complete my army'))
    const apply = await screen.findByText('Open in Builder', {}, {timeout: 5000})
    expect(roster).toEqual(before)
    fireEvent.click(apply)
    expect(screen.getByText('Editor opened')).toBeTruthy()
    expect(roster.regiments[0].units[0]).toEqual(hero.unit)
    expect(rosterNote(roster).generated).toBeUndefined()
    expect(roster.noteText).toBe('Original')
    expect(roster.points.all).toBeGreaterThan(before.points.all)
})

test('generator uses alliance and faction navigation without changing a draft', () => {
    roster.grandAlliance = 'Death'
    const before = cloneDeep(roster)
    render(<MemoryRouter initialEntries={[{pathname: '/chooseGrandAlliance', state: {generator: true}}]}>
        <Routes>
            <Route path="/chooseGrandAlliance" element={<ChooseGrandAlliance/>}/>
            <Route path="/chooseFaction" element={<ChooseFaction/>}/>
            <Route path="/armyGenerator" element={<ArmyGenerator/>}/>
        </Routes>
    </MemoryRouter>)
    fireEvent.click(screen.getByText('Order'))
    expect(screen.getByText('Armies Of Renown')).toBeTruthy()
    fireEvent.click(screen.getByText('Seraphon'))
    expect(screen.getByText('Generate army list')).toBeTruthy()
    expect(screen.queryByText('Army')).toBeNull()
    expect(roster).toEqual(before)
})

test('the generation failure dialog can be closed and settings retained', async () => {
    open({collection: true, factionId: faction.id})
    fireEvent.click(screen.getByText('Generate army list'))
    expect(await screen.findByRole('dialog')).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toMatch(/hero/i)
    fireEvent.click(screen.getByRole('dialog').querySelector('button'))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByText('Generate army list')).toBeTruthy()
})

test('completion lists each shortage separately and subtracts owned models', async () => {
    saveCollection(changeCount({}, warriors, 'owned', 3))
    const points = hero.unit.points + warriors.unit.points
    Object.assign(roster, {allegianceId: faction.id, allegiance: faction.name, generalRegimentIndex: 0,
        points: {all: points}, regiments: [{units: [hero.unit, warriors.unit], points, heroId: hero.id}]})
    open({complete: true, collection: true, factionId: faction.id})
    fireEvent.click(screen.getByText('Complete my army'))
    const items = await screen.findAllByRole('listitem')
    expect(items.map(item => item.textContent)).toEqual(expect.arrayContaining([
        'Slann Starmaster×1', 'Saurus Warriors×7'
    ]))
    expect(screen.queryByText('Close')).toBeNull()
})

test('only the extra copy of a unit gets a New badge', () => {
    const original = {...roster, allegianceId: faction.id, regiments: [{units: [hero.unit, warriors.unit]}]}
    const result = {...original, regiments: [{units: [hero.unit, warriors.unit, warriors.unit]}]}
    render(<RosterEasy original={original} roster={snapshotAsList(rosterSnapshot(result))}/>)
    const copies = screen.getAllByText(/Saurus Warriors/)
    expect(copies[0].closest('p').textContent).not.toContain('New')
    expect(copies[1].closest('p').textContent).toContain('New')
})

test('playstyles respect the collection and info does not change selection', async () => {
    saveCollection(changeCount(changeCount({}, hero, 'owned', 2), warriors, 'owned', 20))
    open({collection: true, factionId: faction.id})
    fireEvent.click(screen.getByText('Army playstyle'))
    const magic = await screen.findByRole('button', {name: 'Magic Heavy'}, {timeout: 5000})
    expect(screen.queryByText('Monster Mash')).toBeNull()
    fireEvent.click(screen.getByRole('button', {name: /Info.*Magic Heavy/}))
    expect(screen.getByRole('dialog').textContent).toMatch(/casting power/)
    expect(magic.getAttribute('aria-pressed')).toBe('false')
    fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'})
    fireEvent.click(magic)
    expect(magic.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByText('Generate army list'))
    fireEvent.click(await screen.findByText('Open in Builder', {}, {timeout: 5000}))
    expect(roster.regiments.flatMap(group => group.units).filter(unit => unit.id === hero.id)).toHaveLength(2)
})

test('generated style survives tournament submission, equipment and reordering but not reinforcement', () => {
    const army = {...roster, allegianceId: faction.id, allegiance: faction.name, noteText: 'My army',
        regiments: [{heroId: hero.id, units: [hero.unit, warriors.unit]}]}
    const generated = generatedMarker(army, 'magic')
    army.note = JSON.stringify({generated})
    const list = snapshotAsList(rosterSnapshot(army))
    render(<RosterEasy roster={list}/>)
    expect(screen.getByText(/Generated.*Magic Heavy/)).toBeTruthy()
    const loaded = prepareListForBuilder(list, true)
    expect(loaded.noteText).toBe('My army')
    const units = loaded.regiments[0].units
    units[0].artefact = 'Edited'
    units.reverse()
    expect(rosterNote(loaded).generated).toEqual(generated)
    units[0].isReinforced = true
    expect(rosterNote(loaded).generated).toBeUndefined()
    expect(rosterSnapshot(loaded).generated).toBeUndefined()
    units.pop()
    expect(rosterNote(loaded).generated).toBeUndefined()
})
