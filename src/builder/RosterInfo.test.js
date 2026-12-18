import React from 'react'
import {fireEvent, render, screen} from '@testing-library/react'
import {MemoryRouter, Routes, Route, useNavigate} from 'react-router-dom'
import ArmyCompanion from './RosterInfo'

const db = require('../utilities/db')
db.setDatabase(require('../dataBase.json'))

function Scroll() {
    const navigate = useNavigate()
    return <button onClick={() => navigate(-1)}>Back</button>
}

test('switches views, shows rules directly and retains the Units tab after opening a scroll', () => {
    const unit = db.data.warscroll.find(item => item.name === 'Lord Kroak')
    const source = {allegiance: 'Seraphon', tactics: ['Scorched Earth', 'Scouting Force'], regiments: [{units: [unit]}]}
    render(<MemoryRouter initialEntries={[{pathname: '/rosterInfo', state: {source}}]}>
        <Routes>
            <Route path="/rosterInfo" element={<ArmyCompanion/>}/>
            <Route path="/warscroll" element={<Scroll/>}/>
        </Routes>
    </MemoryRouter>)
    expect(screen.queryByRole('searchbox')).toBeNull()
    expect(document.querySelectorAll('[aria-expanded=true]')).toHaveLength(0)
    fireEvent.click(screen.getByText('Army'))
    expect(screen.queryByText('Set Ablaze')).toBeNull()
    fireEvent.click(screen.getByText('Scorched Earth'))
    expect(screen.getAllByText(/^(Affray|Strike|Domination)$/).map(node => node.textContent))
        .toEqual(['Affray', 'Strike', 'Domination'])
    expect(screen.getByText('Scouting Force').closest('button').getAttribute('aria-expanded')).toBe('false')
    expect(screen.getAllByText('Set Ablaze')).toHaveLength(1)
    fireEvent.click(screen.getByText('Units'))
    fireEvent.click(screen.getByText(/Lord Kroak/))
    fireEvent.click(screen.getByText('Back'))
    expect(screen.getByText(/Lord Kroak/)).toBeTruthy()
})

test('Hero Phase folds Lore of Ruin and preserves it when returning from the source', () => {
    const lore = db.data.lore.find(item => item.name === 'Lore of Ruin')
    const source = {allegiance: 'Skaven', allegianceId: lore.factionId, spellsLore: lore.name}
    render(<MemoryRouter initialEntries={[{pathname: '/rosterInfo', state: {source}}]}>
        <Routes>
            <Route path="/rosterInfo" element={<ArmyCompanion/>}/>
            <Route path="/armyInfo" element={<Scroll/>}/>
        </Routes>
    </MemoryRouter>)
    fireEvent.click(screen.getByText('By Phase'))
    fireEvent.click(screen.getByText(/^Hero Phase ·/))
    expect(screen.queryByText('Skitterleap')).toBeNull()
    fireEvent.click(screen.getByText(/^Lore of Ruin ·/))
    expect(screen.getByText('Skitterleap')).toBeTruthy()
    fireEvent.click(screen.getAllByText('Lore of Ruin')[0])
    fireEvent.click(screen.getByText('Back'))
    expect(screen.getByText('Skitterleap')).toBeTruthy()
})

test('tab navigation restores the scroll offset and expanded phase after a warscroll visit', () => {
    const TabShell = require('../navigation/TabShell').default
    const {default: CompanionButton} = require('../components/CompanionButton')
    const unit = db.data.warscroll.find(item => item.name === 'Lord Kroak')
    const scroll = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const offset = window.scrollY
    try {
        render(<TabShell>
            <Routes>
                <Route path="/" element={<CompanionButton source={{auxiliaryUnits: [unit]}}/>}/>
                <Route path="/rosterInfo" element={<ArmyCompanion/>}/>
                <Route path="/warscroll" element={<Scroll/>}/>
            </Routes>
        </TabShell>)
        fireEvent.click(screen.getByText('Army Companion'))
        fireEvent.click(screen.getByText(/^Passive ·/))
        window.scrollY = 840
        fireEvent.click(screen.getAllByText('Lord Kroak')[0])
        window.scrollY = 0
        fireEvent.click(screen.getByText('Back'))
        expect(screen.getByText('Astral Meditations')).toBeTruthy()
        expect(scroll).toHaveBeenLastCalledWith(0, 840)
    } finally {
        scroll.mockRestore()
        window.scrollY = offset
    }
})
