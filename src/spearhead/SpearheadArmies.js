import React from 'react'
import {sortByName} from '../utilities/utils'
import {ListCard, ListItem} from '../components/ListCard'

import map from 'lodash/map'
import find from 'lodash/find'
import filter from 'lodash/filter'
import replace from 'lodash/replace'
import includes from 'lodash/includes'


const dataBase = require('../utilities/db')

export function spearheadFaction(army, data) {
    if (army.factionKeywordId) return army.factionKeywordId
    const ids = new Set(data.ability_group_publication.filter(link => link.publicationId === army.id).map(link => link.abilityGroupId))
    const factions = new Set(data.ability_group.filter(group => ids.has(group.id) && group.factionId).map(group => group.factionId))
    return factions.size === 1 ? [...factions][0] : null
}

const SpearheadArmies = () => {
    const _armies = filter(dataBase.data.publication, publication => includes(publication.name, 'Spearhead: '))
    const armies = sortByName(map(_armies, army => {
        const factionKeywordId = spearheadFaction(army, dataBase.data)
        const factionName = find(dataBase.data.faction_keyword, ['id', factionKeywordId])?.name
        const title = replace(army.name, 'Spearhead: ', '')
        return {...army, factionKeywordId, name: factionName ? `${factionName}: ${title}` : title}
    }))

    const renderRow = (army) => <ListItem
        key={army.id}
        title={replace(army.name, 'Spearhead Battlepack: ', '')}
        navigateTo='spearheadArmy'
        state={{army}}
    />

    return <div id='column' className='Chapter'>
        <ListCard>
            {map(armies, renderRow)}
        </ListCard>
    </div>
}

export default SpearheadArmies