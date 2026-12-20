import {canTakeUniversalArtefact} from '../utilities/artefacts'
import {t} from '../utilities/i18n'
import React from 'react'
import {useNavigate} from 'react-router-dom'
import RowImage from '../components/RowImage'
import Copy from '../icons/copy.svg'
import Close from '../icons/close.svg'
import Plus from '../icons/plus.svg'
import Minus from '../icons/minus.svg'
import DarkGeneral from '../icons/darkGeneral.svg'
import InfoIcon from '../icons/InfoIcon'
import UnitStats from '../components/UnitStats'
import {capitalizeFirstLetter, camelCaseToWords} from '../utilities/utils'

import map from 'lodash/map'
import find from 'lodash/find'
import size from 'lodash/size'
import every from 'lodash/every'
import filter from 'lodash/filter'
import forEach from 'lodash/forEach'
import includes from 'lodash/includes'

import Styles from './styles/UnitRow.module.css'

const dataBase = require('../utilities/db')

const CollectionStock = ({stock}) => {
    const style = !stock.remaining ? Styles.usedUp : stock.missing.length ? Styles.partial : Styles.ready
    return <span className={style}>
        {t('{{count}} owned', {count: stock.owned})} · {stock.remaining
            ? t('{{count}} unused', {count: stock.remaining})
            : t('All used')}
    </span>
}

const UnitRow = ({
    unit: suppliedUnit, stock, unitIndex, regimentIndex, isAddUnit, onClick, onDelete, onCopy,onReinforced, artefacts, withoutMargin, isInfo, onOpenModal,
    heroicTraits, withoutCopy, isAuxiliary, isGeneral, alliganceId, isRegimentsOfRenown, isRoRUnitWithKeyword, otherEnhancements
}) => {
    const navigate = useNavigate()
    // В режиме просмотра дополняем сохранённый юнит данными базы, не меняя исходный объект.
    const unit = isInfo ? {
        ...find(isRegimentsOfRenown ? dataBase.data.ability_group : dataBase.data.warscroll, ['id', suppliedUnit.id]),
        ...suppliedUnit
    } : suppliedUnit
    const isHero = unit?.referenceKeywords?.includes('Hero') 
    const isShowEnhancements = isHero && !unit?.referenceKeywords?.includes('Unique')
    const optionGroups = dataBase.data.option_group.filter(group => group.warscrollId === unit.id)
    const marksOfChaos = isRoRUnitWithKeyword ? undefined : optionGroups.find(group => group.optionGroupType === 'marksOfChaos')
    const otherWarscrollOption = optionGroups.find(group => group.optionGroupType === 'otherWarscrollOption')
    let additionalOption = dataBase.data.ability_group_required_warscroll.find(group => group.warscrollId === unit.id)?.abilityGroupId
    if (additionalOption) {
        additionalOption = dataBase.data.ability_group.find(group => group.id === additionalOption && group.factionId === alliganceId)
    }
    const weaponOptions = optionGroups.filter(group => group.optionGroupType === 'weapon')
    let rowImage = unit?.rowImage
    if (isRegimentsOfRenown) {
        rowImage = find(dataBase.data.warscroll, ['id', unit.regimentOfRenownRowImageWarscrollId])?.rowImage
    }
    let requiredOtherEnhancementKeywords = []
    let excludedOtherEnhancementKeywords = []
    let hiddenEnhancements = []
    if (size(otherEnhancements)) {
        forEach(otherEnhancements, otherEnhancement => {
            const requiredWarscrolls = filter(dataBase.data.ability_group_required_warscroll, ['abilityGroupId', otherEnhancement.id])
            if (size(requiredWarscrolls)) {
                const isShowEnhancement = Boolean(find(requiredWarscrolls, ['warscrollId', unit.id]))
                if (!isShowEnhancement) {
                    hiddenEnhancements.push(otherEnhancement.id)
                }
            }
            if (additionalOption && additionalOption.id === otherEnhancement.id) {
                hiddenEnhancements.push(otherEnhancement.id)
            }
            const requiredKeywords = map(
                filter(dataBase.data.ability_group_required_keyword, ['abilityGroupId', otherEnhancement.id]),
                ({keywordId}) => find(dataBase.data.keyword, ['id', keywordId])?.name
            )
            requiredOtherEnhancementKeywords.push(requiredKeywords)
            const excludedKeywords = filter(dataBase.data.ability_group_excluded_keyword, ['abilityGroupId', otherEnhancement.id])
            excludedOtherEnhancementKeywords.push(map(excludedKeywords, excludedKeyword => find(dataBase.data.keyword, ['id', excludedKeyword.keywordId])?.name))
        })
    }
    let isCogfort = false
    if (unit.id === '0c632405-8a16-4429-8437-11e6dfdcca1c' || unit.id === '9d0a2d00-22f4-49b3-9c66-af03cefb4b93') {
        isCogfort = true
    }

    const handleClick = () => {
        if (onClick) {
            onClick(unit)
        }
    }

    const handleDelete = () => {
        if (onDelete) {
            onDelete(unit, unitIndex)
        }
    }

    const handleCopy = () => {
        if (onCopy) {
            onCopy(unit)
        }
    }

    const handleReinforced = () => {
        if (onReinforced) {
            onReinforced(unit, unitIndex)
        }
    }

    const handleChooseEnhancement = (name, type) => () => {
        const data = type === 'artefact'
            ? filter(artefacts, ability => canTakeUniversalArtefact(ability, unit, isRoRUnitWithKeyword || isRegimentsOfRenown))
            : heroicTraits
        navigate('/chooseEnhancement', {state: {title: name, data, type, unitIndex, regimentIndex, isAuxiliary, isRoRUnitWithKeyword}})
    }

    const handleChooseAdditionalOption = (option) => () => {
        navigate('/chooseEnhancement', {state: {title: option.name, data: option, type: option.name, unitIndex, regimentIndex, isAuxiliary, isAdditionalOption: true}})
    }

    const handleChooseOption = (optionGroup) => () => {
        navigate('/chooseOption', {state: {title: camelCaseToWords(capitalizeFirstLetter(optionGroup.optionGroupType)), optionGroup, unitIndex, regimentIndex, isAuxiliary, isRoRUnitWithKeyword}})
    }

    const handleWeaponOption = () => {
        navigate('/chooseWeapon', {state: {
            title: 'Weapon Options',
            selectedWeaponOptions: unit.weaponOptions,
            weaponOptions,
            unitIndex,
            regimentIndex,
            isAuxiliary,
            isReinforced: unit.isReinforced
        }})
    }

    const handleClickInfo = () => {
        if (isRegimentsOfRenown) {
            navigate('/regimentOfRenown', {state: {title: unit.name, regiment: unit}})
        } else {
            navigate('/warscroll', {state: {title: unit.name, unit}})
        }
    }

    const renderChooseOptionButton = (option) => <button id={Styles.chooseEnhancementButton} onClick={isInfo ? handleClickInfo : handleChooseOption(option)}>
        {unit[option.optionGroupType]
            ? `${camelCaseToWords(option.optionGroupType)}: ${unit[option.optionGroupType]}`
            : `${camelCaseToWords(option.optionGroupType)}`
        }
    </button>

    const renderAdditionalOption = (option) => <button key={option.id} id={Styles.chooseEnhancementButton} onClick={isInfo ? onOpenModal?.(unit[option.name], option.name) : handleChooseAdditionalOption(option)}>
        {unit[option.name]
            ? `${option.name}: ${unit[option.name]}`
            : `${option.name}`
        }
    </button>

    const renderOtherEnhancement = (otherEnhancement, index) => {
        if (isInfo) return unit[otherEnhancement.name] && otherEnhancement.id !== additionalOption?.id ? renderAdditionalOption(otherEnhancement) : null
        if (
            otherEnhancement &&
            (!size(requiredOtherEnhancementKeywords[index]) || find(requiredOtherEnhancementKeywords[index], keyword => includes(unit.referenceKeywords, keyword))) &&
            (excludedOtherEnhancementKeywords[index] ? every(excludedOtherEnhancementKeywords[index], keyword => !includes(unit.referenceKeywords, keyword)) : true) &&
            !unit.referenceKeywords?.includes('Unique') &&
            !includes(hiddenEnhancements, otherEnhancement.id)
        ) {
            return renderAdditionalOption(otherEnhancement)
        } else if (isCogfort && otherEnhancement.name === 'Ironweld Innovations') {
            return renderAdditionalOption(otherEnhancement)
        } else {
            return null
        }
    }

    const renderChooseWeapon = () => <button id={Styles.chooseEnhancementButton} onClick={handleWeaponOption}>
        {t('Weapon Options')}
    </button>

    const renderWeapon = (count, weapon) => Number(count) > 0 ? <p key={weapon} id={Styles.weapon}>{count} x {weapon}</p> : null
    const renderWeaponOption = (weapons) => map(weapons, renderWeapon)

    const showStats = !isAddUnit && !isRegimentsOfRenown

    return <div id={withoutMargin ? Styles.rorContainer : Styles.container}>
        <div className={Styles.row}>
            <button id={Styles.addUnitButton} onClick={handleClick}>
                {rowImage ? <RowImage src={rowImage} alt={unit.name} /> : null}
                <div className={`${Styles.main} ${isInfo ? '' : Styles.stacked}`}>
                    <div id={Styles.addUnitButtonSubContainer}>
                        {isGeneral ? <img id={Styles.generalIcon} src={DarkGeneral} alt=''/> : null}
                        <p id={Styles.name}>{unit.modelCount ? `${unit.modelCount * (unit.isReinforced ? 2 : 1)} ` : ''}{unit.name}</p>
                    </div>
                    <p id={Styles.price}>{unit.points || unit.regimentOfRenownPointsCost || 0} {t('pts')}</p>
                    {stock && <CollectionStock stock={stock}/>}
                </div>
            </button>
            {isInfo || isAddUnit || unit.cannotBeReinforced || unit.abilityGroupType === 'regimentOfRenown'
                ? null
                : unit.isReinforced
                    ? <button id={Styles.button} onClick={handleReinforced}><img src={Minus} alt="" /></button>
                    : <button id={Styles.button} onClick={handleReinforced}><img src={Plus} alt="" /></button>
            }
            {isInfo || isAddUnit || isHero || withoutCopy || isAuxiliary || unit.onlyOne || unit.requiredPrimaryHeroWarscrollId
                ? null
                : <button id={Styles.button} onClick={handleCopy}><img src={Copy} alt="" /></button>
            }
            {onDelete && !isInfo && !unit.requiredPrimaryHeroWarscrollId ? <button id={Styles.button} onClick={handleDelete}><img src={Close} alt="" /></button> : null}
            {isAddUnit && !isInfo ? <button id={Styles.infoButton} onClick={handleClickInfo} aria-label={t('Info')}><InfoIcon /></button> : null}
        </div>
        {isInfo
            ? <div id={Styles.enhancementsContainer}>
                {unit.artefact ? <button id={Styles.infoEnhancementButton} onClick={onOpenModal?.(unit.artefact, 'artefact')}>
                    {`Artefact: ${unit.artefact}`}
                </button> : null}
                {unit.heroicTrait ? <button id={Styles.infoEnhancementButton} onClick={onOpenModal?.(unit.heroicTrait, 'heroicTrait')}>
                    {`Heroic Trait: ${unit.heroicTrait}`}
                </button> : null}
                {map(unit.weaponOptions, renderWeaponOption)}
                {unit.marksOfChaos ? renderChooseOptionButton({optionGroupType: 'marksOfChaos'}) : null}
                {unit.otherWarscrollOption ? renderChooseOptionButton({optionGroupType: 'otherWarscrollOption'}) : null}
                {unit[additionalOption?.name] ? renderAdditionalOption(additionalOption) : null}
                {map(otherEnhancements, renderOtherEnhancement)}
            </div>
            : isShowEnhancements && !isAddUnit && !isCogfort
            ? <div id={Styles.enhancementsContainer}>
                <button id={Styles.chooseEnhancementButton} onClick={handleChooseEnhancement('Artefacts', 'artefact')}>
                    {unit.artefact ? `Artefact: ${unit.artefact}` : 'Сhoose Artefact'}
                </button>
                <button id={Styles.chooseEnhancementButton} onClick={handleChooseEnhancement('Heroic Traits', 'heroicTrait')}>
                    {unit.heroicTrait ? `Heroic Trait: ${unit.heroicTrait}` : 'Сhoose Heroic Trait'}
                </button>
            </div>
            : null
        }
        {(optionGroups.length > 0 || additionalOption || size(otherEnhancements)) && !isAddUnit && !isInfo
            ? <div id={Styles.enhancementsContainer}>
                {weaponOptions.length > 0 ? renderChooseWeapon() : null}
                {marksOfChaos ? renderChooseOptionButton(marksOfChaos) : null}
                {additionalOption ? renderAdditionalOption(additionalOption) : null}
                {otherWarscrollOption ? renderChooseOptionButton(otherWarscrollOption) : null}
                {map(otherEnhancements, renderOtherEnhancement)}
            </div>
            : null
        }
        {showStats ? <div className={Styles.statsFooter}><UnitStats unit={unit} /></div> : null}
    </div>
}

export default UnitRow