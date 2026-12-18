import React, {useCallback, useReducer} from 'react'
import {useLocation} from 'react-router-dom'
import {unitsSortesByType, getUnitsRowRightText, isScourgeOfGhyran, isPotentialLegend} from '../utilities/utils'
import {useTab} from '../navigation/TabContext'
import {t} from '../utilities/i18n'
import ToggleRow from '../components/ToggleRow'
import some from 'lodash/some'
import reject from 'lodash/reject'
import Row from '../components/Row'
import HeaderImage from '../components/HeaderImage'
import Accordion from '../components/Accordion'
import Constants from '../Constants'
import FilterStyles from '../builder/styles/AddUnit.module.css'

import map from 'lodash/map'
import find from 'lodash/find'
import size from 'lodash/size'
import every from 'lodash/every'
import filter from 'lodash/filter'
import forEach from 'lodash/forEach'
import includes from 'lodash/includes'
import startCase from 'lodash/startCase'

const dataBase = require('../utilities/db')

const Units = () => {
    const {ui} = useTab()
    const {isCollapseUnitsTypes, hidePotentialLegends} = ui
    const {allegiance, units, isArmyOfRenown, includedKeywords, excludedKeywords} = useLocation().state
    // eslint-disable-next-line
    const [_, forceUpdate] = useReducer((x) => x + 1, 0)
    let warscrolls = units

    const checkIncludedKeywords = (unit) => {
        if (size(excludedKeywords)) {
            let isIncluded = false
            forEach(includedKeywords, keyword => {
                const _isIncluded = includes(unit.referenceKeywords, startCase(keyword))
                if (_isIncluded) {
                    isIncluded = true
                }
            })
            return isIncluded
        } else {
            const data = map(includedKeywords, keyword => includes(unit.referenceKeywords, startCase(keyword)))
            return every(data, Boolean)
        }
    }

    const checkExcludedKeywords = (unit) => {
        let isExcluded = true
        forEach(excludedKeywords, keyword => {
            const isIncluded = includes(unit.referenceKeywords, keyword)
            if (isIncluded) {
                isExcluded = false
            }
        })
        return isExcluded
    }

    if (!units) {
        const isLegendaryArmies = includes(Constants.legendaryArmies, allegiance?.id)
        let warscrollIds = map(filter(dataBase.data.warscroll_faction_keyword, (item) => item.factionKeywordId === allegiance.id), item => item.warscrollId)
        if (isArmyOfRenown) {
            const loreId = find(dataBase.data.lore, lore => lore.factionId === allegiance?.id && includes(lore.name, 'Manifestation'))?.id
            const loreAbilityId = find(dataBase.data.lore_ability, ['loreId', loreId])?.id
            const spellsWarscrollIds = map(filter(dataBase.data.lore_ability_linked_warscroll, ['loreAbilityId', loreAbilityId]), 'warscrollId')
            if (size(spellsWarscrollIds)) {
                warscrollIds = [...warscrollIds, ...spellsWarscrollIds]
            }
        }
        const armyUnits = map(warscrollIds, id => find(dataBase.data.warscroll, ['id', id]))
        warscrolls = filter(armyUnits, unit =>
            !unit.isSpearhead &&
            (isLegendaryArmies || (!unit.isLegends && !isScourgeOfGhyran(unit.id, true))) &&
            (!size(includedKeywords) || checkIncludedKeywords(unit)) &&
            (!size(excludedKeywords) || checkExcludedKeywords(unit))
        )
    }

    const hasPotentialLegends = some(warscrolls, isPotentialLegend)
    const visibleUnits = hidePotentialLegends ? reject(warscrolls, isPotentialLegend) : warscrolls

    const togglePotentialLegends = () => {
        ui.hidePotentialLegends = !hidePotentialLegends
        forceUpdate()
    }

    const handleChangeExpand = useCallback((e) => {
        isCollapseUnitsTypes[e.nativeEvent.target?.innerText] = !isCollapseUnitsTypes[e.nativeEvent.target?.innerText]
        forceUpdate()
    }, [isCollapseUnitsTypes])

    const renderRow = (unit) => <Row
        key={unit?.id}
        title={unit?.name}
        rightText={getUnitsRowRightText(unit, {allegianceId: allegiance?.id})}
        image={unit?.rowImage}
        navigateTo='warscroll'
        state={{unit, allegianceId: allegiance?.id}}
    />

    const renderUnitsType = (type) => <Accordion
        key={type.title}
        title={type.title}
        data={type.units}
        renderItem={renderRow}
        expanded={!isCollapseUnitsTypes[type.title]}
        onChangeExpand={handleChangeExpand}
    />

    return <>
        {allegiance?.rosterHeaderImage
            ? <HeaderImage src={allegiance?.rosterHeaderImage} alt={allegiance?.name} isWide />
            : null
        }
        <div id='column' className='Chapter'>
            {hasPotentialLegends && (
                <div className={FilterStyles.filters}>
                    <ToggleRow
                        label={t('Hide Potential Legends')}
                        checked={hidePotentialLegends}
                        onChange={togglePotentialLegends}
                    />
                </div>
            )}
            {map(unitsSortesByType(visibleUnits), renderUnitsType)}
        </div>
    </>
}

export default Units