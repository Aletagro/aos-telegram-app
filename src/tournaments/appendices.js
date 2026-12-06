import map from 'lodash/map'
import range from 'lodash/range'
import flatMap from 'lodash/flatMap'

// Один цикл определяет две пары; после последнего цикла остаются ещё две пары.
const teamPairingParagraphs = teamSize => {
    const cycles = teamSize / 2 - 1
    const steps = flatMap(range(cycles), cycle => {
        const step = cycle * 3
        const firstPair = cycle * 2 + 1
        return [
            `Step ${step + 1}. Each team selects one unpaired army as its defender. Both teams reveal their choices simultaneously.`,
            `Step ${step + 2}. Each team selects two other unpaired armies as attackers. Both teams reveal their choices simultaneously.`,
            `Step ${step + 3}. Each team chooses which of the two opposing attackers will face its defender. Both teams reveal their choices simultaneously. This forms player pairs ${firstPair} and ${firstPair + 1}.${cycle < cycles - 1 ? ' The rejected attackers return to their teams’ pools of unpaired armies and may be selected in the next cycle.' : ''}`
        ]
    })
    const missions = map(range(1, teamSize / 2 + 1), mission =>
        `Pairs ${mission * 2 - 1}–${mission * 2} play mission ${mission}.`
    ).join(' ')
    return [
        `The following procedure forms ${teamSize} player pairs between two teams. Only armies not already paired may be selected.`,
        ...steps,
        `Step ${cycles * 3 + 1}. Each attacker rejected in the last cycle plays against the opposing player who was not selected as a defender or attacker in that cycle. This forms player pairs ${teamSize - 1} and ${teamSize}.`,
        missions,
        'Team captains allocate the tables within their line.'
    ]
}

// Готовые блоки по действующим приложениям ural-gt-bot, адаптированные для английского интерфейса.
// Организатор включает блок целиком, без редактирования его текста и параметров.
const appendices = [
    {id: 'team-pairings', title: 'Team pairing procedure', teamOnly: true},
    {id: 'chess-clocks', title: 'Chess clocks', paragraphs: [
        'Chess clocks should be used. If both players decline to use a clock, or have neither a physical clock nor an app and cannot borrow one, the organizers cannot force its use. In that case, the organizers and judges accept no responsibility for deciding how to score a game that ends on time before it is completed.',
        'Both players are responsible for using the clock correctly. Its position on the table may not be changed without both players agreeing.',
        'If a player arrives late, the time lost is deducted from that player’s available playing time.',
        'A player who runs out of time may only make save rolls, ward rolls, remove casualties and perform other mandatory actions needed for the game to continue. If time expires during an attack, that attack may be completed.',
        'Start the clocks immediately after the first roll-off. Do not pause them before the game ends, including while calling a judge: the time of the player raising the dispute continues to run. A judge may pause the clocks. The clocks may also be paused while a player who has run out of time performs a mandatory action.',
        'If a game started without clocks and a player requests them after the first battle round, use clocks from then on. Split the remaining round time equally between the players.',
    ]},
    {id: 'yellow-cards', title: 'Yellow cards and conduct', paragraphs: [
        'Contact the organizers immediately if an opponent deliberately breaks the rules, misrepresents their roster, knowingly misreads a warscroll to gain an advantage, measures distances incorrectly, or behaves abusively or aggressively.',
        'Depending on the situation, the organizers may issue a warning or remove the player from the tournament. The same organizers may also refuse entry to their future events.',
        'These measures protect players. Games must be fair and played in a friendly, respectful atmosphere.',
    ]},
    {id: 'speed-etiquette', title: 'Pace of play and etiquette', paragraphs: [
        'Playing at a reasonable pace is the responsibility of both players. Avoid distractions and resolve disagreements constructively. Learn your warscrolls, spells, artefacts, tactics and command abilities before the event.',
        'If time is running short, focus on decisions that affect the result rather than actions with no meaningful impact on the game.',
        'Roll dice together wherever possible instead of one at a time. Keep phone calls and messages to a minimum. Politely remind an opponent to keep the game moving, and accept the same reminder in good spirit.',
        'A player may concede before the round ends. The players must then submit their game results in the app. Submit results immediately after finishing a game.',
        'Spectators may remain at a table with an ongoing game only with both players’ permission. Watch silently, without advice, hints, criticism or distracting reactions.',
        'Do not touch another player’s miniatures or belongings without permission. Do not handle an army when its owner is absent.',
        'Clear the table immediately after your game. Leaving belongings on another table less than five minutes before the next round may result in a tournament-point penalty. A judge decides any dispute about table cleanliness and the appropriate penalty.',
    ]},
]

// Один текст используется в форме, на экране приложения к правилам и в PDF.
export const getAppendices = (teamSize = 4) => map(appendices, item => item.id === 'team-pairings'
    ? {...item, paragraphs: teamPairingParagraphs(teamSize)}
    : item)
