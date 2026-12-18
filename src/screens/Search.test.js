import React from 'react'
import {fireEvent, render, screen} from '@testing-library/react'
import {MemoryRouter, Route, Routes, useLocation} from 'react-router-dom'
import Search from './Search'
import {TabContext, createTabUiState} from '../navigation/TabContext'
import db from '../utilities/db'
import database from '../dataBase.json'

db.setDatabase(database)

function Target() {
    const {state} = useLocation()
    return <div>{state.unit.name} {state.focusId}</div>
}

function openSearch() {
    render(<TabContext.Provider value={{ui: createTabUiState()}}>
        <MemoryRouter>
            <Routes>
                <Route path="/" element={<Search />} />
                <Route path="/warscroll" element={<Target />} />
            </Routes>
        </MemoryRouter>
    </TabContext.Provider>)
    return screen.getByRole('searchbox')
}

test('opens the matching ability on its warscroll and remembers the query', async () => {
    const input = openSearch()
    fireEvent.change(input, {target: {value: 'Astral Meditations'}})
    fireEvent.click(await screen.findByRole('button', {name: /Astral Meditations.*Lord Kroak/i}))
    const ability = db.data.warscroll_ability.find(x => x.name === 'Astral Meditations')
    expect(screen.getByText('Lord Kroak ' + ability.id)).toBeTruthy()
    openSearch()
    fireEvent.click(screen.getByText('Astral Meditations'))
    expect(screen.getByRole('searchbox').value).toBe('Astral Meditations')
})

test('empty search can be cleared', async () => {
    const input = openSearch()
    expect(screen.queryByText('Filters')).toBeNull()
    expect(screen.queryByText('All')).toBeNull()
    fireEvent.change(input, {target: {value: 'xxxxzzzzz'}})
    expect(await screen.findByText('No results found')).toBeTruthy()
    fireEvent.change(input, {target: {value: ''}})
    expect(screen.queryByText('No results found')).toBeNull()
})

test('can browse beyond the preview and filter Legends', async () => {
    const input = openSearch()
    const scroll = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    fireEvent.change(input, {target: {value: 'lord'}})
    const more = await screen.findAllByText(/^Show all/)
    const headings = screen.getAllByRole('heading')
    expect(headings[0].textContent).toMatch(/^Warscrolls/)
    expect(headings[1].textContent).toMatch(/^Rules/)
    fireEvent.click(more[0])
    expect(screen.queryByText(/^Show all/)).toBeNull()
    fireEvent.click(screen.getByText('Filters'))
    fireEvent.click(screen.getByRole('switch', {name: 'Hide Legends'}))
    expect(screen.getByRole('switch', {name: 'Hide Legends'}).getAttribute('aria-checked')).toBe('true')
    scroll.mockRestore()
})

test('Enter dismisses the keyboard without clearing the query or results', async () => {
    const input = openSearch()
    fireEvent.change(input, {target: {value: 'Kroak'}})
    const onBlur = jest.fn()
    input.addEventListener('blur', onBlur)
    fireEvent.keyDown(input, {key: 'Enter'})
    expect(onBlur).toHaveBeenCalledTimes(1)
    expect(input.value).toBe('Kroak')
    expect(await screen.findByRole('heading', {name: /^Warscrolls/})).toBeTruthy()
})
