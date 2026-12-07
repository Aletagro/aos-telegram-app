import map from 'lodash/map'
import filter from 'lodash/filter'
import find from 'lodash/find'
import range from 'lodash/range'
import difference from 'lodash/difference'
import compact from 'lodash/compact'
import pick from 'lodash/pick'

// Ростер и его дата относятся к игровому месту. История игр и личные показатели остаются у игрока.
export const emptyRoster = {roster: null, roster_stat: null, rosterUpdatedAt: null, validation_photo_path: [], paint_checked: false}
export const rosterData = player => ({...emptyRoster, ...pick(player, ['roster', 'roster_stat', 'rosterUpdatedAt', 'validation_photo_path', 'paint_checked'])})

export const teamLineup = (tournament, entry) => {
    const places = range(1, tournament.teamSize + 1)
    const primary = filter(tournament.players, player => entry.playerIds.includes(player.id) && !player.reserve)
    const free = difference(places, compact(map(primary, 'lineupSlot')))
    // Старые записи прототипа получают места в прежнем порядке состава.
    const assigned = map(primary, player => player.lineupSlot ? player : {...player, lineupSlot: free.shift()})
    return map(places, number => ({
        number,
        player: find(assigned, {lineupSlot: number}),
        roster: entry.vacantSlots?.[number] || emptyRoster
    }))
}

export const assignLineupSlots = (tournament, entry) => {
    const lineup = teamLineup(tournament, entry)
    return map(tournament.players, player => find(lineup, place => place.player?.id === player.id)?.player || player)
}

export const vacateLineupPlace = (tournament, entry, playerId) => {
    const place = find(teamLineup(tournament, entry), slot => slot.player?.id === playerId)
    return place ? {
        ...entry, vacantSlots: {...entry.vacantSlots, [place.number]: rosterData(place.player)}
    } : entry
}
