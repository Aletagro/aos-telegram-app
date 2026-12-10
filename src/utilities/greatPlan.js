import find from 'lodash/find'
import filter from 'lodash/filter'
import map from 'lodash/map'
import uniq from 'lodash/uniq'

const dataBase = require('./db')

export const GREAT_PLAN_LIMIT = 3

// Стадии из книги Seraphon. Перенесём в базу, когда они появятся отдельными записями.
export const GREAT_PLAN_STAGES = [
    {
        id: 'destroy-the-malefactor',
        name: 'Destroy the Malefactor',
        rulesText: 'An enemy **HERO** has been destroyed this battle.'
    },
    {
        id: 'restore-the-astromatrix',
        name: 'Restore the Astromatrix',
        rulesText: 'There is a friendly **SERAPHON** unit wholly within 12" of each battlefield corner.'
    },
    {
        id: 'awaken-the-ley-lines',
        name: 'Awaken the Ley Lines',
        rulesText: '5 or more spells cast or prayers chanted by friendly **SERAPHON** units, in combination, have been successfully cast or answered this battle.'
    },
    {
        id: 'scour-the-corruption',
        name: 'Scour the Corruption',
        rulesText: 'There is a friendly **SERAPHON** unit contesting a terrain feature that you control, and that terrain feature is within enemy territory and not within friendly territory.'
    },
    {
        id: 'protect-the-realmshaper',
        name: 'Protect the Realmshaper',
        rulesText: 'It is the third battle round or later, there is a friendly **Realmshaper Engine** on the battlefield, and there are no enemy units within 6" of that friendly **Realmshaper Engine**.'
    }
]

export const getGreatPlanGroup = () => find(dataBase.data.ability_group, {
    name: 'Seraphon Battle Traits',
    abilityGroupType: 'battleTraits'
})

export const usesGreatPlan = roster => Boolean(getGreatPlanGroup()?.factionId === roster.allegianceId)

export const getGreatPlanStages = ids => map(
    uniq(filter(ids, id => Boolean(find(GREAT_PLAN_STAGES, {id})))),
    id => find(GREAT_PLAN_STAGES, {id})
)

export const greatPlanStageNames = ids => map(getGreatPlanStages(ids), 'name').join('; ')

export const parseGreatPlanStages = text => {
    const line = text.match(/^Great Plan Stages: (.+)$/m)?.[1] || ''
    return map(filter(GREAT_PLAN_STAGES, stage => line.split('; ').includes(stage.name)), 'id')
}
