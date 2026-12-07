import map from 'lodash/map'
import flatMap from 'lodash/flatMap'
import forEach from 'lodash/forEach'

export const GRAND_ALLIANCES = ['Order', 'Chaos', 'Death', 'Destruction']
export const ROUNDS_COUNT = 0
export const toNumber = value => value === undefined || value === null || value === '' ? null : Number(value)
export const getOutcome = (tp, opponentTp) => tp === null || opponentTp === null ? null : tp > opponentTp ? 'win' : tp === opponentTp ? 'draw' : 'loss'
export const buildProfile = player => {
    const roster = player.roster ? JSON.parse(player.roster) : null
    const stat = player.roster_stat ? JSON.parse(player.roster_stat) : {}
    return {id: player.id, player, fullName: `${player.name} ${player.surname || ''}`.trim(), roster, stat,
        grandAlliance: roster?.grandAlliance || stat.grandAlliance || '', allegiance: roster?.allegiance || stat.allegiance || ''}
}
export const buildGames = (players, roundsCount) => {
    const profiles = new Map(map(players, player => [String(player.id), buildProfile(player)]))
    const games = []
    for (let round = 1; round <= roundsCount; round++) {
        const seen = new Set()
        forEach(players, player => {
            const opponentId = player[`game_${round}_opp`]
            const opponent = profiles.get(String(opponentId))
            if (!opponent) return
            const key = [String(player.id), String(opponentId)].sort().join(':')
            if (seen.has(key)) return
            seen.add(key)
            const side = profile => ({...profile, profile, tp: toNumber(profile.player[`game_${round}_tp`]), vp: toNumber(profile.player[`game_${round}_vp`])})
            const a = side(profiles.get(String(player.id)))
            const b = side(opponent)
            if (a.tp === null || b.tp === null) return
            games.push({round, table: toNumber(player[`game_${round}_table`]), a, b, isMirror: Boolean(a.allegiance) && a.allegiance === b.allegiance})
        })
    }
    return {games}
}
export const getSides = games => flatMap(games, game => map([[game.a, game.b], [game.b, game.a]], ([player, opponent]) => ({
    round: game.round, table: game.table, player, opponent, outcome: getOutcome(player.tp, opponent.tp), tp: player.tp, vp: player.vp, oppVp: opponent.vp,
    vpDiff: player.vp !== null && opponent.vp !== null ? player.vp - opponent.vp : null,
    isMirror: game.isMirror, isSameGrandAlliance: Boolean(player.grandAlliance) && player.grandAlliance === opponent.grandAlliance
})))
