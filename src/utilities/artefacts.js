import find from 'lodash/find'
import filter from 'lodash/filter'
import some from 'lodash/some'

const dataBase = require('./db')

export const artefactGroupForFaction = (group, factionId) => group.abilityGroupType === 'artefactsOfPower' &&
    !group.isLegends && (group.factionId === factionId || group.isUniversalEnhancement)

// Sparks of Aqshy доступны обычным HERO, но не UNIQUE и не юнитам Regiments of Renown.
// Дополнительные исключения (например Little) берём из связей группы в базе.
export const canTakeUniversalArtefact = (ability, unit, isRegimentOfRenown = false) => {
    const group = find(dataBase.data.ability_group, {id: ability.abilityGroupId})
    if (!group?.isUniversalEnhancement) return true
    if (isRegimentOfRenown || !unit.referenceKeywords?.includes('Hero') || unit.referenceKeywords.includes('Unique')) return false
    const excluded = filter(dataBase.data.ability_group_excluded_keyword, {abilityGroupId: group.id})
    return !some(excluded, item => unit.referenceKeywords.includes(find(dataBase.data.keyword, {id: item.keywordId}).name))
}
