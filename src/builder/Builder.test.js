import React from 'react'
import {render, screen} from '@testing-library/react'
import {MemoryRouter} from 'react-router-dom'
import {roster} from '../utilities/appState'
import Builder from './Builder'

const db = require('../utilities/db')
db.setDatabase(require('../dataBase.json'))

test('Beasts of Chaos automatically include Herdstone at no points cost', () => {
    const allegiance = db.data.faction_keyword.find(item => item.name === 'Beasts of Chaos')
    roster.allegiance = allegiance.name
    roster.allegianceId = allegiance.id
    const points = roster.points.all
    render(<MemoryRouter initialEntries={[{pathname: '/builder', state: {alliganceId: allegiance.id}}]}>
        <Builder/>
    </MemoryRouter>)
    expect(roster.factionTerrain).toBe('Herdstone')
    expect(screen.getByText('Herdstone')).toBeTruthy()
    expect(roster.points.all).toBe(points)
})

test('completion is hidden when no points remain', () => {
    const points = roster.points.all
    roster.points.all = roster.pointsLimit
    try {
        render(<MemoryRouter initialEntries={[{pathname: '/builder', state: {alliganceId: roster.allegianceId}}]}>
            <Builder/>
        </MemoryRouter>)
        expect(screen.queryByText('Complete my army')).toBeNull()
    } finally {
        roster.points.all = points
    }
})
