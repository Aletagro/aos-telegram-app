import {t} from '../utilities/i18n'
import React from 'react';
import {useLocation, useNavigate} from 'react-router-dom'
import {roster} from '../utilities/appState'
import Ability from '../components/Ability'
import RowImage from '../components/RowImage'
import {renderRightText} from '../components/Row'
import {getUnitsRowRightText} from '../utilities/utils'
import Button from '../components/Button'

import map from 'lodash/map'
import find from 'lodash/find'
import size from 'lodash/size'
import filter from 'lodash/filter'
import includes from 'lodash/includes'

import Styles from './styles/ChooseEnhancement.module.css'

const dataBase = require('../utilities/db')

const ChooseEnhancement = () => {
    const {
        data, type, unitIndex, regimentIndex, title, isInfo, isRosterInfo, isAuxiliary, isAdditionalOption, isRoRUnitWithKeyword, alliganceId
    } = useLocation().state
    const navigate = useNavigate()
    let _data = data
    let info = type === 'artefact' ? {abilityKeywordsName: 'ability_keyword', abilityIdName: 'abilityId'} : {}
    if (type === 'battleFormation') {
        const formationsRules = data.map(formation => dataBase.data.battle_formation_rule.filter((item) => item.battleFormationId === formation?.id))
        _data = data.map((formation, index) => {
            return {name: formation?.name, id: formation?.id, points:formation?.points, abilities: formationsRules[index]}
        })
    }
    if (type === 'spellsLore' || type === 'prayersLore') {
        const loresRules = data.map(lore => dataBase.data.lore_ability.filter((item) => item.loreId === lore?.id))
        _data = data.map((lore, index) => {
            return {name: lore?.name, id: lore?.id, points: lore?.points || 0, abilities: loresRules[index]}
        })
        info = {
            abilityKeywordsName: 'lore_ability_keyword',
            abilityIdName: 'loreAbilityId'
        }
    }
    if (type === 'factionTerrain') {
        _data = data.map((terrain, index) => ({name: terrain?.name, id: terrain?.id, points: terrain?.points || 0}))
    }
    if (type === 'manifestationLore') {
        const lores = data.map(lore => dataBase.data.lore_ability.filter((item) => item.loreId === lore?.id))
        const isArmyOfRenown = find(dataBase.data.faction_keyword, ['id', alliganceId])?.armyOfRenown
        const units = map(lores, (lore, index) => {
            let warscrollIds = []
            if (isArmyOfRenown && index === 0) {
                const loreId = find(dataBase.data.lore, lore => lore.factionId === alliganceId && includes(lore.name, 'Manifestation'))?.id
                const loreAbilityId = find(dataBase.data.lore_ability, ['loreId', loreId])?.id
                warscrollIds = map(filter(dataBase.data.lore_ability_linked_warscroll, ['loreAbilityId', loreAbilityId]), 'warscrollId')
            } else {
                warscrollIds = map(lore, spell => {
                    const warscrollId = find(dataBase.data.lore_ability_linked_warscroll, ['loreAbilityId', spell.id])?.warscrollId
                    return warscrollId
                })
            }
            return map(warscrollIds, id => find(dataBase.data.warscroll, ['id', id]))
        })
        _data = data.map((lore, index) => {
            return {name: lore?.name, id: lore?.id, points: lore?.points || 0, abilities: units[index]}
        })
    }
    if (isAdditionalOption) {
        _data = dataBase.data.ability.filter(ability => ability.abilityGroupId === data.id)
    }

    const handleClickEnhancement = enhancement => {
        const regiment = roster.regiments[regimentIndex]
        const units = isRoRUnitWithKeyword ? roster.regimentsOfRenownUnits
            : isAuxiliary ? roster.auxiliaryUnits : regiment.units
        const unit = units[unitIndex]
        const priceKey = type + '-points'
        const oldPoints = unit[priceKey] ?? find(_data, ['name', unit[type]])?.points ?? 0
        const points = enhancement?.points || 0
        const delta = points - oldPoints
        units[unitIndex] = {
            ...unit,
            [type]: enhancement?.name || '',
            [priceKey]: points,
            points: unit.points + delta
        }
        if (!isAuxiliary && !isRoRUnitWithKeyword) regiment.points += delta
        roster.points.all += delta
        navigate(-1)
    }

    const handleClickBlock = (block) => () => {
        roster[type] = block.name
        if (type === 'manifestationLore') {
            roster.manifestationsList = block.abilities
            if (block.points !== roster.points.manifestations) {
                const pointsDiff = block.points - (roster.points.manifestations || 0)
                roster.points.all += pointsDiff
                roster.points.manifestations = block.points
            }
        } else if (type === 'spellsLore' && block.points !== roster.points.spellsLore) {
            const pointsDiff = block.points - (roster.points.spellsLore || 0)
            roster.points.all += pointsDiff
            roster.points.spellsLore = block.points
        } else if (type === 'prayersLore' && block.points !== roster.points.prayersLore) {
            const pointsDiff = block.points - (roster.points.prayersLore || 0)
            roster.points.all += pointsDiff
            roster.points.prayersLore = block.points
        } else if (type === 'factionTerrain' && block.points !== roster.points.terrain) {
            const pointsDiff = block.points - (roster.points.terrain || 0)
            roster.points.all += pointsDiff
            roster.points.terrain = block.points
        } else if (type === 'battleFormation' && block.points !== roster.points.battleFormation) {
            const pointsDiff = block.points - (roster.points.battleFormation || 0)
            roster.points.all += pointsDiff
            roster.points.battleFormation = block.points
        }
        navigate(-1)
    }

    const handleDeleteEnhancement = () => {
        if (!isRosterInfo) return handleClickEnhancement(null)
        if (isRosterInfo) {
            roster[type] = ''
            if (type === 'manifestationLore') {
                roster.manifestationsList = []
                if (roster.points.manifestations) {
                    roster.points.all -= roster.points.manifestations
                    roster.points.manifestations = 0
                }
            } else if (type === 'spellsLore' && roster.points.spellsLore) {
                roster.points.all -= roster.points.spellsLore
                roster.points.spellsLore = 0
            } else if (type === 'prayersLore' && roster.points.prayersLore) {
                roster.points.all -= roster.points.prayersLore
                roster.points.prayersLore = 0
            } else if (type === 'factionTerrain' && roster.points.terrain) {
                roster.points.all -= roster.points.terrain
                roster.points.terrain = 0
            } else if (type === 'battleFormation' && roster.points.battleFormation) {
                roster.points.all -= roster.points.battleFormation
                roster.points.battleFormation = 0
            }
        }
        navigate(-1)
    }

    const handleGoBack = () => {
        navigate(-1)
    }

    const renderEnhancement = (enhancement) => <Ability
        key={enhancement.id}
        ability={enhancement}
        onClick={isRosterInfo ? undefined : handleClickEnhancement}
        {...info}
    />

    const renderManifestation = (loreId) => (manifestation) => {
        const rightText = getUnitsRowRightText(manifestation, {allegianceId: alliganceId, loreId})
        return <div key={manifestation?.id} id={Styles.manifestation}>
            <RowImage src={manifestation?.rowImage} alt={manifestation?.name} />
            <b className={Styles.manifestationName}>{manifestation?.name}</b>
            {rightText ? renderRightText(rightText) : null}
        </div>
    }

    const renderBlock = (block) => <button type='button' key={block.id} id={Styles.block} onClick={handleClickBlock(block)}>
        <div id={Styles.blockHeader} className={size(block.abilities) ? '' : Styles.blockHeaderAlone}>
            <b id={Styles.title}>{block.name}</b>
            {block.points ? <p id={Styles.points}>{block.points} {t('pts')}</p> : null}
        </div>
        {size(block.abilities)
            ? <div id={Styles.blockBody}>
                {block.abilities.map(type === 'manifestationLore' ? renderManifestation(block.id) : renderEnhancement)}
            </div>
            : null
        }
    </button>

    return  <div id='column' className='Chapter'>
        {_data?.map(isRosterInfo ? renderBlock : renderEnhancement)}
        {isInfo
            ? <Button className={Styles.footerButton} type='secondary' onClick={handleGoBack}>{t('Back')}</Button>
            : <Button className={Styles.footerButton} type='secondary' onClick={handleDeleteEnhancement}>{t('Delete')} {title}</Button>
        }
    </div>
}

export default ChooseEnhancement