import {t} from '../utilities/i18n'
import React, {useState} from 'react';
import {useLocation, useNavigate} from 'react-router-dom'
import {roster, builderFilters} from '../utilities/appState'
import {unitsSortesByType, sortByName, isScourgeOfGhyran, isPotentialLegend} from '../utilities/utils'
import UnitRow from './UnitRow'
import ToggleRow from '../components/ToggleRow'
import Accordion from '../components/Accordion'

import some from 'lodash/some'
import reject from 'lodash/reject'
import find from 'lodash/find'
import filter from 'lodash/filter'
import uniqBy from 'lodash/uniqBy'
import useCollection from '../collection/useCollection'
import {availability, requirements, rosterNeeds} from '../collection/inventory'
import includes from 'lodash/includes'

import Styles from './styles/AddUnit.module.css'

const dataBase = require('../utilities/db')

const AddUnit = () => {
    window.scrollTo(0, 0)
    const navigate = useNavigate()
    const {catalog, rows} = useCollection()
    const [collectionOnly, setCollectionOnly] = useState(builderFilters.collectionOnly)
    const [hidePotentialLegends, setHidePotentialLegends] = useState(builderFilters.hidePotentialLegends)
    const [showLegends, setShowLegends] = useState(builderFilters.showLegends)
    const {alliganceId, heroId, regimentId, isAuxiliary, isRegimentsOfRenown} = useLocation().state
    const warscrollIds = dataBase.data.warscroll_faction_keyword.filter((item) => item.factionKeywordId === alliganceId).map(item => item.warscrollId)
    let units = []
    let hasPotentialLegends = false

    const hasKeyword = (unitKeywords, requiredKeywordsArray , excludedKeywords) => {
        let isHas = false
        requiredKeywordsArray.forEach((requiredKeywords, index) => {
            // Проверка, что все кейворды обязательные имеются
            const filtredKeywords = unitKeywords.filter(Keyword => requiredKeywords.find(requiredKeyword => requiredKeyword.id === Keyword.keywordId))
            if (requiredKeywords?.length === filtredKeywords?.length) {
                // Проверка, что нет исключающих кейвордов
                if (!unitKeywords.find(unitKeyword => {
                    return find(excludedKeywords[index], ['id', unitKeyword.keywordId])
                })) {
                    isHas = true
                }
            }
        })
        return isHas
    }

    if (isRegimentsOfRenown) {
        const regimentsOfRenownKeywords = dataBase.data.ability_group_regiment_of_renown_permitted_faction_keyword.filter(keyword => keyword.factionKeywordId === alliganceId)
        units = regimentsOfRenownKeywords.map(keyword => dataBase.data.ability_group.find(group => group.id === keyword.abilityGroupId))
        if (!showLegends) {
            units = filter(units, unit => !unit.isLegends)
        }
    } else if (isAuxiliary) {
        units = warscrollIds.map(warscrollId => dataBase.data.warscroll.find(scroll => scroll.id === warscrollId)).filter(unit => !unit.isSpearhead && (showLegends ?  true : !unit.isLegends) && unit.points)
        units = unitsSortesByType(units)
    } else if (heroId) {
        // определяем всех юнитов фракции
        const allUnits = warscrollIds.map(warscrollId => dataBase.data.warscroll.find(scroll => scroll.id === warscrollId)).filter(unit =>
            !unit.isSpearhead &&
            (showLegends ?  true : !unit.isLegends) &&
            (showLegends ?  true : !isScourgeOfGhyran(unit.id, true)) &&
            !includes(unit.referenceKeywords, 'Faction Terrain') &&
            !includes(unit.referenceKeywords, 'Manifestation') &&
            !unit.requiredPrimaryHeroWarscrollId
        )
        // определяем кейворды всех юнитов фракции
        const allUnitsKeywordsIds = allUnits.map(unit => dataBase.data.warscroll_keyword.filter(keyword => keyword.warscrollId === unit.id))
        // определяем опция реджимента героя
        const regimentOptions = dataBase.data.warscroll_regiment_option.filter(({warscrollId, requiredRosterFactionKeywordId}) => warscrollId === heroId && (requiredRosterFactionKeywordId ? requiredRosterFactionKeywordId === alliganceId : true))
        const regimentOptionsAny = regimentOptions.filter(option => option.childQuantity === 'any' && !option.requiredWarscrollId && (option.requiredFactionKeywordId !== '298391fb-3d74-4a26-b9cc-5f3ad5fe4852' || option.requiredFactionKeywordId !== '21ed7371-d9e3-4a05-8b2c-db46cee7d29d'))
        const regimentOptionsAnyWithRequiredWarscroll = regimentOptions.filter(option => option.childQuantity === 'any' && option.requiredWarscrollId)
        const regimentOptionsOne = regimentOptions.filter(option => option.childQuantity === 'one' || option.childQuantity === 'zeroToOne')
        const ironjawsOption = regimentOptions.find(option => option.requiredFactionKeywordId === '298391fb-3d74-4a26-b9cc-5f3ad5fe4852')
        const kruleboyzOption = regimentOptions.find(option => option.requiredFactionKeywordId === '21ed7371-d9e3-4a05-8b2c-db46cee7d29d')
        // ищем юнитов из опций с любым количеством
        if (regimentOptionsAny.length) {
            // находим кейворды обязательных опций
            const optionRequiredKeywords = regimentOptionsAny.map(({id}) => dataBase.data.warscroll_regiment_option_required_keyword.filter(({warscrollRegimentOptionId}) => warscrollRegimentOptionId === id))
            const requiredKeywords = optionRequiredKeywords.map(keywords => keywords.map(keyword => dataBase.data.keyword.find(({id}) => id === keyword?.keywordId)))
            // находим кейворды исключающих опций
            const optionExcludedKeywords = regimentOptionsAny.map(({id}) => dataBase.data.warscroll_regiment_option_excluded_keyword.filter(({warscrollRegimentOptionId}) => warscrollRegimentOptionId === id))
            const excludedKeywords = optionExcludedKeywords.map(keywords => keywords.map(keyword => dataBase.data.keyword.find(({id}) => id === keyword?.keywordId)))
            // ищем нужных нам юнитов
            const legalUnits = allUnitsKeywordsIds.filter(unitKeywordsIds => hasKeyword(unitKeywordsIds, requiredKeywords, excludedKeywords))
            const legalUnitsIds = legalUnits.map(unit => unit[0].warscrollId)
            units = legalUnitsIds.map(legalUnitsId => allUnits.find(unit => unit.id === legalUnitsId))
        }
        // ищем юнитов из опций с обязательным юнитом
        if (regimentOptionsAnyWithRequiredWarscroll.length) {
            regimentOptionsAnyWithRequiredWarscroll.forEach(option => {
                const warscroll = allUnits.find(warscroll => warscroll.id === option.requiredWarscrollId)
                if (warscroll) {
                    units.push(warscroll)
                }
            })
        }
        // ищем юнитов из опций с one и zeroToOne
        if (regimentOptionsOne.length) {
            const unitsInRegimentIds = roster.regiments[regimentId].units.map(unit => unit.id)
            unitsInRegimentIds.shift()
            const onlyOneIds = roster.regiments[regimentId].units.map(unit => unit.onlyOne).filter(Boolean)
            regimentOptionsOne.forEach(option => {
                if (!onlyOneIds.find(id => id === option.id)) {
                    let warscroll = {}
                    if (option.requiredWarscrollId) {
                        warscroll = allUnits.find(warscroll => warscroll.id === option.requiredWarscrollId && !unitsInRegimentIds.find(id => id === warscroll.id))
                        if (warscroll) {
                            units.push({...warscroll, onlyOne: true})
                        }
                    } else {
                        // находим кейворды обязательных опций
                        const requiredKeywordId = dataBase.data.warscroll_regiment_option_required_keyword.find(keyword => keyword.warscrollRegimentOptionId === option.id)?.keywordId
                        const warscrollIds = dataBase.data.warscroll_keyword.filter(warscrollKeyword => warscrollKeyword.keywordId === requiredKeywordId)
                        // находим кейворды исключающих опций
                        const excludedKeywordId = dataBase.data.warscroll_regiment_option_excluded_keyword.find(keyword => keyword.warscrollRegimentOptionId === option.id)?.keywordId
                        const excludedKeyword = dataBase.data.keyword.find(keyword => keyword.id === excludedKeywordId)?.name
                        const warscrolls = warscrollIds.map(({warscrollId}) => {
                            const _warscroll = allUnits.find(warscroll => warscroll.id === warscrollId &&
                                !unitsInRegimentIds.find(id => id === warscroll.id) &&
                                !warscroll.referenceKeywords.includes(excludedKeyword) &&
                                (warscroll.referenceKeywords.includes('Unique') ? warscroll.id !== heroId : true)
                            )
                            if (_warscroll) {
                                return {..._warscroll, onlyOne: option.id}
                            }
                            return null
                        }).filter(Boolean)
                        if (warscrolls.length) {
                            units = [...units, ...warscrolls]
                        }
                    }
                }
            })
        }
        if (ironjawsOption && !kruleboyzOption) {
            units = units.filter(unit => includes(unit.referenceKeywords, 'Ironjawz'))
        }
        if (kruleboyzOption && !ironjawsOption) {
            units = units.filter(unit => includes(unit.referenceKeywords, 'Kruleboyz'))
        }
        // У городов убираем лишнию юниты комманд корпса
        if (includes(['62f9bb14-f04f-4ec2-895f-abcaec9b0507', 'f919dae8-4f22-4fb8-86db-8953a8462d47'], alliganceId)) {
            units = filter(units, unit => !includes(['50e64cc9-99c4-4380-b9ef-60a948f9fae9', '5aa56cc8-cac2-4a90-8d11-6cb759a07fd8'], unit.id))
        }
        const uniqUnits = uniqBy(units, 'id')
        units = uniqUnits
        hasPotentialLegends = some(units, isPotentialLegend)
        if (hasPotentialLegends && hidePotentialLegends) {
            units = reject(units, isPotentialLegend)
        }
        units = unitsSortesByType(units)
    } else {
        units = warscrollIds.map(warscrollId => dataBase.data.warscroll.find(scroll => scroll.id === warscrollId)).filter(unit =>
            !unit.isSpearhead &&
            (showLegends ?  true : !unit.isLegends) &&
            (showLegends ?  true : !isScourgeOfGhyran(unit.id, true)) &&
            unit.referenceKeywords.includes('Hero') &&
            !unit.requiredPrimaryHeroWarscrollId
        )
        // У АоРа The Magnate's Crew героем может быть Айронклад
        if (alliganceId === '09e28194-8a37-4c3b-aaa5-8aa38bcfd9ac') {
            const heroIronclad = find(dataBase.data.warscroll, ['id', '816d2c52-aacc-4f1d-bf50-320665911b97'])
            if (heroIronclad) {
                units.push(heroIronclad)
            }
        }
        // У АоРа The Clattering Procession героем может быть Black Coach
        if (alliganceId === '6f6c097c-91af-4684-a487-2e7402fdb990') {
            const heroBlackCoach = find(dataBase.data.warscroll, ['id', 'b6fbb49e-b0c7-417a-8a80-bb95dc344e4f'])
            if (heroBlackCoach) {
                units.push(heroBlackCoach)
            }
            const heroSoGBlackCoach = find(dataBase.data.warscroll, ['id', '5bedefb3-4a40-4b3a-9c9d-4e86d97d9c6f'])
            if (heroSoGBlackCoach) {
                units.push(heroSoGBlackCoach)
            }
        }
        // У АоРов гигантов манкрашеры могут быть героями
        if (alliganceId === '7bed1f9b-81ee-4357-92be-e7589105aa5f' || alliganceId === '5509fecf-2893-42a6-88cc-a99f260e6a14') {
            const heroMancrusher = find(dataBase.data.warscroll, ['id', 'aa8102b6-3a99-454f-8d32-24d5dcd207e2'])
            if (heroMancrusher) {
                units.push(heroMancrusher)
            }
            const heroAoGMancrusher = find(dataBase.data.warscroll, ['id', '62ae4aa1-88e6-4caf-8d95-0a869f06dbb9'])
            if (heroAoGMancrusher) {
                units.push(heroAoGMancrusher)
            }
        }
        hasPotentialLegends = some(units, isPotentialLegend)
        if (hasPotentialLegends && hidePotentialLegends) {
            units = reject(units, isPotentialLegend)
        }
        sortByName(units)
    }

    // Use the same bundle for the availability preview and the actual addition.
    const unitsToAdd = unit => {
        if (isRegimentsOfRenown) {
            return dataBase.data.ability_group_regiment_of_renown_linked_warscroll
                .filter(link => link.abilityGroupId === unit.id)
                .flatMap(link => Array(link.maxCount ?? 1).fill(find(dataBase.data.warscroll, ['id', link.warscrollId])))
        }
        if (isAuxiliary) return [unit]
        const additions = [unit]
        if (!heroId) {
            additions.push(...dataBase.data.warscroll.filter(scroll => scroll.requiredPrimaryHeroWarscrollId === unit.id &&
                !scroll.isSpearhead && (showLegends || !scroll.isLegends)))
        }
        if (unit.id === '4367a305-83ac-415e-b2b3-d26b86050468') {
            additions.push(find(dataBase.data.warscroll, ['id', '50e64cc9-99c4-4380-b9ef-60a948f9fae9']),
                find(dataBase.data.warscroll, ['id', '5aa56cc8-cac2-4a90-8d11-6cb759a07fd8']))
        }
        return additions
    }

    const hasArmy = rows && catalog.models.some(model => rows[model.key]?.owned && model.armies.includes(alliganceId))
    const filterByCollection = hasArmy && collectionOnly
    const used = filterByCollection && rosterNeeds(catalog, roster)
    const stock = new Map()
    const collectionUnits = candidates => {
        if (!filterByCollection) return candidates
        const ready = []
        const partial = []
        const usedUp = []
        for (const unit of candidates) {
            const status = availability(requirements(catalog, unitsToAdd(unit)), rows, used)
            // A companion alone does not mean the player owns its hero.
            if (!isRegimentsOfRenown && !rows[catalog.byId[unit.id]?.key]?.owned) continue
            if (!status.owned) continue
            stock.set(unit.id, status)
            if (!status.remaining) usedUp.push(unit)
            else if (status.missing.length) partial.push(unit)
            else ready.push(unit)
        }
        return [...ready, ...partial, ...usedUp]
    }
    units = heroId || isAuxiliary
        ? units.map(group => ({...group, units: collectionUnits(group.units)})).filter(group => group.units.length)
        : collectionUnits(units)

    const handleClick = (unit) => {
        navigate(-1)
        const additions = unitsToAdd(unit)
        if (isRegimentsOfRenown) {
            roster.regimentOfRenown = unit
            roster.regimentsOfRenownUnits = additions
        } else if (isAuxiliary) {
            roster.auxiliaryUnits.push(unit)
        } else {
            const regiment = roster.regiments[regimentId]
            roster.regiments[regimentId] = {
                ...regiment,
                units: [...regiment.units, ...additions],
                points: regiment.points + unit.points,
                heroId: heroId ? regiment.heroId : unit.id
            }
        }
        roster.points.all += unit.points || unit.regimentOfRenownPointsCost || 0
    }

    const handleChangeHidePotentialLegends = () => {
        setHidePotentialLegends(!hidePotentialLegends)
        builderFilters.hidePotentialLegends = !hidePotentialLegends
    }

    const handleChangeShowLegends = () => {
        setShowLegends(!showLegends)
        builderFilters.showLegends = !showLegends
    }

    const renderRow = (unit) => <UnitRow key={unit?.id} unit={unit} stock={stock.get(unit.id)} onClick={handleClick} isAddUnit withoutMargin isRegimentsOfRenown={isRegimentsOfRenown}/>

    const renderUnitsType = (type) => <Accordion
        key={type.title}
        title={type.title}
        data={type.units}
        renderItem={renderRow}
    />

    return <div id='column' className='Chapter'>
        <div className={Styles.filters}>
            {hasArmy && <ToggleRow label={t('Only from my collection')} checked={collectionOnly} onChange={() => {
                builderFilters.collectionOnly = !collectionOnly
                setCollectionOnly(!collectionOnly)
            }}/>}
            {hasPotentialLegends
                ? <ToggleRow label={t('Hide Potential Legends')} checked={hidePotentialLegends} onChange={handleChangeHidePotentialLegends} />
                : null
            }
            <ToggleRow label={t('Show Legends')} checked={showLegends} onChange={handleChangeShowLegends} />
        </div>
        {!rows && <p role="alert">{t('Collection storage unavailable')}</p>}
        {!units.length && <p>{t('No results found')}</p>}
        {heroId || isAuxiliary
            ? units.map(renderUnitsType)
            : units.map(renderRow)
        }
    </div>
}

export default AddUnit