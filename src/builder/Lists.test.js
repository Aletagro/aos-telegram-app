import React from 'react'
import {fireEvent, render, screen} from '@testing-library/react'
import {MemoryRouter} from 'react-router-dom'
import Constants from '../Constants'
import {lists, main} from '../utilities/appState'

window.Telegram = {WebApp: {}}
const Lists = require('./Lists').default
const originalFetch = global.fetch

beforeEach(() => {
    lists.filters = {points_limit: 2000}
    lists.isFirstReq = true
    global.fetch = jest.fn(() => new Promise(() => {}))
})

afterEach(() => {
    global.fetch = originalFetch
    main.tgId = undefined
    main.vkId = undefined
})

const requests = () => global.fetch.mock.calls.map(([url]) =>
    JSON.parse(new URL(url, 'https://example.org').searchParams.get('filters'))
)

test('other users only request public lists', () => {
    render(<MemoryRouter><Lists /></MemoryRouter>)
    expect(screen.queryByText('Private')).toBeNull()
    expect(requests()[0]).not.toHaveProperty('is_public')
})

test.each([['tgId', Constants.myTgId], ['vkId', String(Constants.myVkId)]])('owner toggles private lists via %s', (key, id) => {
    main[key] = id
    render(<MemoryRouter><Lists /></MemoryRouter>)
    const button = screen.getByText('Private')
    fireEvent.click(button)
    expect(button.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(button)
    expect(requests()).toEqual([
        {points_limit: 2000},
        {points_limit: 2000, is_public: false},
        {points_limit: 2000}
    ])
})
