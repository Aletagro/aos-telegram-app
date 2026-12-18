import {buildCompanion, timing} from './armyCompanion'

const db = require('./db')
db.setDatabase(require('../dataBase.json'))

test('saved army includes selected stages, tactic ability and unique scrolls', () => {
    const {id} = db.data.warscroll.find(unit => unit.name === 'Lord Kroak')
    const source = {
        allegiance: 'Seraphon',
        allegiance_id: db.data.ability_group.find(group => group.name === 'Seraphon Battle Traits').factionId,
        tactics: JSON.stringify(['Scorched Earth']),
        note: JSON.stringify({greatPlanStages: ['destroy-the-malefactor']}),
        regiments: JSON.stringify([{units: [{id}, {id}]}])
    }
    const {entries, units, missing} = buildCompanion(source)
    expect(units[0].copies).toHaveLength(2)
    expect(entries.map(item => item.ability.name)).toEqual(expect.arrayContaining(['Destroy the Malefactor', 'Set Ablaze']))
    expect(entries.filter(item => item.ability.name === 'Astral Meditations')).toMatchObject([{phase: 'Passive'}])
    expect(missing).toEqual([])
    expect(typeof source.regiments).toBe('string')
})

test('turn restrictions follow timing rather than the player triggering a reaction', () => {
    expect(timing({phaseDetails: 'Your Hero Phase'}).turn).toBe('your')
    expect(timing({phaseDetails: 'Enemy Combat Phase'}).turn).toBe('enemy')
    expect(timing({phaseDetails: 'Reaction: Opponent declared a Fight ability'})).toMatchObject({
        turn: 'both', reaction: true, phase: 'Combat Phase'
    })
})

test('reactions follow their trigger across phases', () => {
    expect(timing({phase: 'defensive', phaseDetails: 'Reaction: Opponent declared an **ATTACK** ability'}))
        .toMatchObject({phase: 'Shooting Phase', additionalPhases: ['Combat Phase']})
    expect(timing({phase: 'startOfTurn', phaseDetails: 'Reaction: Opponent declared a SPELL or CHARGE ability'}))
        .toMatchObject({phase: 'Hero Phase', additionalPhases: ['Charge Phase']})
    expect(timing({phase: 'movementPhase', phaseDetails: 'Reaction: You declared the ‘Redeploy’ command'}))
        .toMatchObject({phase: 'Movement Phase'})
})

const armyFor = name => {
    const faction = db.data.faction_keyword.find(item => item.name === name)
    return {allegiance: name, allegianceId: faction.id}
}

test.each(['Realmscribe', "The Loonking's Entreaty"])('%s follows its trigger at round start', name => {
    const rule = db.data.warscroll_ability.find(item => item.name === name)
    const {entries} = buildCompanion({auxiliaryUnits: [{id: rule.warscrollId}]})
    expect(entries.filter(item => item.ability.id === rule.id)).toMatchObject([{phase: 'Start of Battle Round'}])
})

test('Daemon Prince only includes abilities for selected options across copies', () => {
    const {id} = db.data.warscroll.find(unit => unit.name === 'Daemon Prince')
    const prince = {id, otherWarscrollOption: 'Wings', marksOfChaos: 'Khorne'}
    const army = armyFor('Slaves to Darkness')
    const first = buildCompanion({...army, auxiliaryUnits: [prince]})
    const names = first.entries.map(item => item.ability.name)
    expect(names).toEqual(expect.arrayContaining(['Khorne', 'Airborne Horror']))
    expect(names).not.toContain('The Mounted Skulls of the Fallen')
    const both = buildCompanion({...army, auxiliaryUnits: [prince, {id, otherWarscrollOption: 'Trophy Rack'}]})
    expect(both.entries.filter(item => item.ability.name === 'Trophy Rack')).toMatchObject([{kind: 'note'}])
    expect(both.entries.map(item => item.ability.name))
        .toEqual(expect.arrayContaining(['Airborne Horror', 'The Mounted Skulls of the Fallen']))
})

test.each(['Visions of Fate', "Plaguefather's Poxes", 'Realm-Shaking Rampages'])('%s resolves to the selected rule', name => {
    const group = db.data.ability_group.find(item => item.name === name)
    const rule = db.data.ability.find(item => item.abilityGroupId === group.id)
    const unit = {id: 'bearer', name: 'Bearer', [name]: rule.name}
    const {entries, missing} = buildCompanion({allegianceId: group.factionId, auxiliary_units: JSON.stringify([unit])})
    expect(missing).toEqual([])
    expect(entries.filter(entry => entry.group === 'Enhancements')).toMatchObject([{source: 'Bearer', ability: {id: rule.id}}])
})

test('Armies of Renown use their own battle traits', () => {
    const {faction_keyword, ability_group, ability} = db.data
    faction_keyword.filter(item => item.armyOfRenown).forEach(faction => {
        const groups = ability_group.filter(group => group.factionId === faction.id && group.abilityGroupType === 'battleTraits')
        const expected = ability.filter(rule => groups.some(group => group.id === rule.abilityGroupId))
        const {entries} = buildCompanion(armyFor(faction.name))
        const traits = entries.filter(entry => entry.group === 'Battle Traits' && entry.kind === 'ability')
        expect(traits.map(entry => entry.ability.id).sort()).toEqual(expected.map(rule => rule.id).sort())
    })
})

test('Regiments of Renown keep their rules and linked warscrolls', () => {
    const data = db.data
    data.ability_group.filter(group => group.abilityGroupType === 'regimentOfRenown').forEach(group => {
        const links = data.ability_group_regiment_of_renown_linked_warscroll.filter(link => link.abilityGroupId === group.id)
        const {entries, units} = buildCompanion({
            regimentOfRenown: group, regimentsOfRenownUnits: links.map(link => ({id: link.warscrollId}))
        })
        expect(units.length).toBe(new Set(links.map(link => link.warscrollId)).size)
        const rules = entries.filter(entry => entry.group === 'Regiment of Renown')
        expect(rules.map(entry => entry.ability)).toEqual(data.ability.filter(rule => rule.abilityGroupId === group.id))
    })
})
