import map from 'lodash/map'
import filter from 'lodash/filter'
import compact from 'lodash/compact'
import find from 'lodash/find'
import range from 'lodash/range'
import uniq from 'lodash/uniq'
import forEach from 'lodash/forEach'
import some from 'lodash/some'
import {FORMAT} from './model'
import {defaultSettings} from './settings'
import {dayLabel, eventDays, scheduleDays} from './schedule'
import {getAppendices} from './appendices'
import {formatTimeZone} from './timeZones'

const dataBase = require('../utilities/db')

// Таблица из действующего регламента ural-gt-bot. Экран и PDF используют общие данные.
export const SCORING_20_0 = [
    ['Draw', '10', '10'],
    ['Tiebreak win', '11', '9'],
    ['1–5', '12', '8'], ['6–10', '13', '7'], ['11–15', '14', '6'],
    ['16–20', '15', '5'], ['21–25', '16', '4'], ['26–30', '17', '3'],
    ['31–35', '18', '2'], ['36–40', '19', '1'], ['41+', '20', '0']
]

const metrics = {
    wins: 'Wins — number of games won.',
    draws: 'Draws — number of games drawn.',
    'tournament-points': 'TP — total tournament points after the selected conversion.',
    'opponent-strength': 'SoS — sum of opponents’ tournament points.',
    'victory-points': 'VP — total victory points before conversion to tournament points.'
}
const scoring = {
    '20-0': 'Players submit victory points (VP) for both sides. The app converts them to tournament points (TP) using the table below. In the event of a tie in victory points (VP), the number of completed battle tactics determines the winner.',
    vp: 'Victory points (VP) are used directly as tournament points (TP). Each side receives exactly the points it scored in the game, without conversion.',
    '50-difference': 'Subtract the loser’s VP from the winner’s VP. The winner receives 50 plus the difference and the loser receives 50 minus the difference. Scores are limited to 0–100. Equal VP gives 50–50.'
}

export const reglamentCellText = cell => typeof cell === 'object' ? cell.text : String(cell ?? '')

export const buildReglament = (tournament, rules = dataBase.data) => {
    const settings = {...defaultSettings(tournament.format, tournament.teamSize || 4), ...tournament.settings}
    const team = tournament.format === FORMAT.TEAM
    const doubles = tournament.format === FORMAT.DOUBLES
    const online = tournament.eventType === 'online'
    const timeZone = tournament.timeZone
    const location = tournament.location || {}
    const format = team ? `Teams of ${tournament.teamSize}` : doubles ? 'Doubles' : 'Singles'
    const entry = team ? 'teams' : doubles ? 'pairs' : 'players'
    const recipient = doubles ? 'pair' : 'player'
    const number = value => Number(value).toLocaleString('en-GB')
    const zoneLabel = date => timeZone ? formatTimeZone(timeZone, date ? new Date(`${date}T12:00:00Z`) : undefined) : ''
    const deadline = date => `${dayLabel(date)}, 23:59${timeZone ? ` — ${zoneLabel(date)}` : ''}`
    const sections = []

    const add = (id, title, {paragraphs = [], items = [], tables = [], ordered = false}) => {
        const content = {
            paragraphs: compact(paragraphs),
            items: compact(items),
            tables: filter(tables, table => table.rows.length),
            ordered
        }
        if (content.paragraphs.length || content.items.length || content.tables.length) {
            sections.push({id, title, ...content})
        }
    }

    add('information', 'Tournament information', {
        tables: [{headers: ['Detail', 'Information'], rows: compact([
            ['Game', 'Warhammer Age of Sigmar'],
            ['Format', format],
            ['Event type', online ? 'Online' : 'In-person'],
            tournament.startDate && ['Start date', dayLabel(tournament.startDate)],
            tournament.endDate && tournament.endDate !== tournament.startDate && [online ? 'Expected end date' : 'End date', dayLabel(tournament.endDate)],
            online && timeZone && ['Time zone', zoneLabel(tournament.startDate)],
            !online && location.country && ['Country', location.country],
            !online && location.city && ['City', location.city],
            !online && location.address && ['Address', location.address],
            settings.entryLimit && ['Entry limit', `${number(settings.entryLimit)} ${entry}`],
            settings.playerPoints && ['Points per player', `${number(settings.playerPoints)} pts`],
            doubles && settings.pairPoints && ['Total points per pair', `${number(settings.pairPoints)} pts`],
            settings.rounds && ['Rounds', String(settings.rounds)],
            !online && settings.roundMinutes && ['Round duration', `${settings.roundMinutes} minutes`],
            tournament.contact?.trim() && ['Organizer contact', tournament.contact.trim()]
        ])}]
    })
    add('description', 'Event Description', {paragraphs: [settings.regulationNotes?.trim()]})

    add('registration', 'Registration and participation', {paragraphs: [
        team || doubles
            ? `The captain registers the ${team ? 'team' : 'pair'} and adds its players. Army lists and remaining players can be added after registration.`
            : 'Players register through the tournament page in the app.',
        settings.entryLimit && `The first ${settings.entryLimit} ${entry} in registration order form the main list. Further entries join the waiting list.`,
        'For entry fees and payment details, contact the organizer.',
        'If you cannot attend, drop from the tournament before the tournament starts or contact an organizer. Once play has started, contact an organizer to drop from the tournament.',
        online
            ? 'Games are played online in Tabletop Simulator. Arrange a game time with your opponent within each round’s deadline.'
            : 'Bring your army, dice, measuring tools and access to your army rules. Check in with the organizers when you arrive.'
    ]})

    add('rosters', 'Armies and roster submission', {paragraphs: [
        `Each player submits their army list through the app’s builder${team || doubles ? '; the captain can also submit lists for their players' : ''}.`,
        settings.playerPoints && `Each army may contain up to ${number(settings.playerPoints)} points.`,
        doubles && `Both armies together may contain up to ${number(settings.pairPoints)} points. There are no additional faction restrictions on a pair.`,
        settings.rulesFreezeDate && `Rules freeze: ${dayLabel(settings.rulesFreezeDate)}. Army lists, unit rules, points and missions follow the rules in effect on that date.`,
        settings.rosterDeadline && `Roster submission deadline: ${deadline(settings.rosterDeadline)}.`,
        settings.photoValidation && 'Army photo validation is enabled. Submit up to three clear photos of your army for organizer review. These photos are visible only to organizers.',
        team && 'Teams may add reserve players.'
    ]})

    if (team) {
        add('team-restrictions', 'Team army restrictions', {
            paragraphs: [],
            items: [
                settings.uniqueFactions && `No repeated factions within a team. Armies of Renown ${settings.armiesOfRenownSeparate ? 'count as separate factions' : 'are grouped with their parent faction'}.`,
                settings.uniqueUnits && 'A unit may appear in only one player’s roster within a team, including Regiments of Renown. Repeating a unit within that player’s own roster is allowed.',
                settings.tacticLimit && `Each tactic card may be used at most ${settings.tacticLimit} times across the team.`,
                settings.uniqueManifestationLores && 'No repeated manifestation lores within a team.'
            ]
        })
    }

    const missionCell = id => {
        const mission = find(rules.rule_container, ['id', id])
        return mission ? {text: mission.title, missionId: mission.id} : null
    }
    const missionTables = []
    if (settings.missionMode === 'by-round' || settings.missionMode === 'single') {
        const rows = []
        forEach(range(1, Number(settings.rounds) + 1), round => {
            forEach(range(1, team ? tournament.teamSize / 2 + 1 : 2), slot => {
                const mission = missionCell(settings.missions[`${round}:${slot}`])
                if (mission) rows.push(team ? [String(round), `Games ${slot * 2 - 1}–${slot * 2}`, mission] : [String(round), mission])
            })
        })
        missionTables.push({headers: team ? ['Round', 'Planned games', 'Mission'] : ['Round', 'Mission'], rows})
    }
    if (settings.missionMode === 'random-pool') {
        missionTables.push({headers: ['Random mission pool'], rows: compact(map(uniq(settings.missionPool), id => {
            const mission = missionCell(id)
            return mission && [mission]
        }))})
    }
    add('missions', 'Missions', {
        paragraphs: [
            settings.missionMode === 'random-pool'
                ? 'Missions are drawn randomly from the selected pool. The organizer makes the draw before starting each round.'
                : settings.missionMode === 'round-start'
                    ? 'Before each round, the organizer chooses a mission manually or draws randomly from missions not yet played at this tournament.'
                    : 'Missions for each round are listed below.'
        ],
        tables: missionTables
    })

    if (online) {
        add('round-deadlines', 'Online round deadlines', {paragraphs: [
            `Before each round starts, the organizer selects its end date. The deadline is 23:59${timeZone ? ` in ${zoneLabel(tournament.startDate)}` : ' in the tournament time zone'}.`,
            'Organizers can move the deadline of a round in progress and change the expected tournament end date.'
        ]})
    } else {
        const dates = eventDays(tournament.startDate, tournament.endDate)
        const days = scheduleDays({...tournament, settings})
        add('schedule', 'Tournament schedule', {
            paragraphs: some(days, day => day.events.length) ? ['Please arrive in time for registration. The organizer will announce any schedule changes.'] : [],
            tables: compact(map(days, (day, index) => day.events.length && {
                title: dayLabel(dates[index]),
                headers: ['Time', 'Event'],
                rows: map(day.events, event => [`${event.start} – ${event.end}`, event.name])
            }))
        })
    }

    add('pairings', 'Pairings and rounds', {paragraphs: [
        `The first round is paired randomly${settings.challenges ? ', with accepted challenges applied' : ''}.`,
        settings.challenges && 'First-round challenges are allowed and require agreement from both sides.',
        settings.pairing === 'swiss'
            ? 'Later rounds use Swiss pairings by standings position: 1st plays 2nd, 3rd plays 4th, and so on, using the standings criteria below.'
            : 'Later rounds use Swiss pairings by number of wins. Entrants are grouped by wins and paired randomly within those groups; draws are taken into account.',
        settings.avoidSameCity && `Pairings aim to avoid players from the same city in the first ${settings.avoidSameCityRounds} round${Number(settings.avoidSameCityRounds) === 1 ? '' : 's'}. This is a preference, not a guaranteed restriction.`,
        !online && `Each round lasts ${settings.roundMinutes} minutes from its actual start.`
    ]})

    add('scoring', 'Game results and scoring', {
        paragraphs: [
            scoring[settings.scoring],
            'After your game, one player submits the VP scored by both sides. If you spot a mistake, resubmit the result before the round ends. For corrections to an earlier round, contact an organizer.',
            team && 'The team result is the sum of its players’ game scores after the selected conversion. It is complete only once all internal games have results.',
            team && (settings.teamCaps
                ? `The final team total has a lower cap of ${settings.capMin} and an upper cap of ${settings.capMax}. A total below the lower cap is raised to it; a total above the upper cap is reduced to it.`
                : 'No team score caps apply.'),
            team && 'After applying any team caps, the team with the higher final total wins, even by one point. Equal totals are a draw.',
            'Please submit your result as soon as your game ends.'
        ],
        tables: settings.scoring === '20-0' ? [{headers: ['VP difference', 'Winner TP', 'Loser TP'], rows: SCORING_20_0}] : []
    })

    add('standings', 'Standings', {
        paragraphs: [
            settings.tiebreakers.length && 'Standings are ranked by the following criteria, in order. Higher values rank first; each subsequent criterion breaks a tie.'
        ],
        items: map(settings.tiebreakers, key => metrics[key]),
        ordered: true
    })

    add('awards', 'Awards', {
        items: [
            settings.firstPlace && `First place — the top ${team ? 'team' : recipient} in the final standings.`,
            settings.secondThird && `Second and third place — the next two ${team ? 'teams' : `${recipient}s`} in the final standings.`,
            !doubles && settings.bestGenerals && 'Best general in each Grand Alliance — players with the best overall performance in each Grand Alliance. The player who takes first place is excluded from the best general awards.',
            settings.sportsmanship && `Sportsmanship — awarded to the ${recipient} voted the most pleasant opponent.`,
            settings.painting && 'Players vote for the best-looking army at the tournament.',
            settings.hardestPath && `Hardest path — the ${recipient} with the highest SoS.`
        ]
    })

    return {
        title: tournament.name?.trim() || 'Untitled tournament',
        subtitle: 'Warhammer Age of Sigmar',
        logoUrl: tournament.logoUrl,
        dates: tournament.startDate ? `${dayLabel(tournament.startDate)}${tournament.endDate && tournament.endDate !== tournament.startDate ? ` – ${dayLabel(tournament.endDate)}` : ''}` : '',
        closing: 'We look forward to seeing you at the tournament!',
        appendices: filter(getAppendices(tournament.teamSize || 4), item => (!item.teamOnly || team) && settings.appendices.includes(item.id)),
        sections
    }
}
