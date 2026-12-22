import React, {useMemo, useState} from 'react'
import {t} from '../utilities/i18n'
import {prepareRoster} from '../utilities/prepareRoster'
import InfoNote from './InfoNote'
import {getGreatPlanStages} from '../utilities/greatPlan'
import {useNavigate} from 'react-router-dom'
import Row from './Row'
import UnitStats from './UnitStats'
import Modal from './Modal'
import Regiment from '../builder/Regiment'
import UnitRow from '../builder/UnitRow'
import Constants from '../Constants'
import {getInfo, findEnhancementByName, findTacticRules, getUnitsRowRightText, getWoundsCount, getDropsCount} from '../utilities/utils'

import map from 'lodash/map'
import find from 'lodash/find'
import size from 'lodash/size'
import filter from 'lodash/filter'
import forEach from 'lodash/forEach'

import {Facts, Fact, Group, SummaryCard, Stat} from './RosterParts'


const dataBase = require('../utilities/db')

// Для просмотра используем те же карточки, что и в билдере, с отключённым редактированием.
const Roster = ({roster: source, info, unitsOnly = false}) => {
    const roster = useMemo(() => source ? prepareRoster(source, dataBase.data) : null, [source])
    const navigate = useNavigate()
    const [modalData, setModalData] = useState({visible: false, title: '', text: ''})
    if (!roster) return null

    let otherEnhancements = []
    const otherEnhancementsGroups = filter(dataBase.data.ability_group, (item) => item.factionId === roster.allegianceId && item.abilityGroupType === 'otherEnhancements')
    if (size(otherEnhancementsGroups)) {
        forEach(otherEnhancementsGroups, otherEnhancementsGroup => {
            const abilities = filter(dataBase.data.ability, ['abilityGroupId', otherEnhancementsGroup.id])
            otherEnhancements.push({name: otherEnhancementsGroup?.name, id: otherEnhancementsGroup?.id, abilities})
        })
    }

    const handleClickAllegiance = () => {
        const armyInfo = getInfo(Constants.armyEnhancements[0], {id: roster.allegianceId, name: roster.allegiance})
        if (armyInfo) navigate('/armyInfo', {state: {title: Constants.armyEnhancements[0].title, info: armyInfo, allegiance: {name: roster.allegiance}}})
    }

    const handleClickFormation = () => {
        const formations = getInfo(Constants.armyEnhancements[1], {id: roster.allegianceId, name: roster.allegiance})
        if (!formations) return
        formations.abilities = filter(formations.abilities, ['name', roster.battleFormation])
        navigate('/armyInfo', {state: {title: Constants.armyEnhancements[1].title, info: formations, allegiance: {name: roster.allegiance}}})
    }

    const handleClickSpellsLore = () => {
        const lore = find(dataBase.data.lore, ['name', roster.spellsLore])
        const spells = filter(dataBase.data.lore_ability, ['loreId', lore?.id])
        const data = {
            title: 'Spells Lore',
            abilities: [{...lore, abilities: spells}]
        }
        navigate('/armyInfo', {state: {title: data.title, info: data, allegiance: {name: roster.allegiance}}})
    }

    const handleClickPrayersLore = () => {
        const lore = find(dataBase.data.lore, ['name', roster.prayersLore])
        const spells = filter(dataBase.data.lore_ability, ['loreId', lore?.id])
        const data = {
            title: 'Prayers Lore',
            abilities: [{...lore, abilities: spells}]
        }
        navigate('/armyInfo', {state: {title: data.title, info: data, allegiance: {name: roster.allegiance}}})
    }

    const handleCloseModal = () => {
        setModalData({visible: false, title: '', text: ''})
    }

    const handleOpenModal = (title) => () => {
        const ability = findEnhancementByName(title, roster.allegianceId)
        setModalData({visible: true, title, ability, text: ability ? undefined : title, abilityKeywordsName: 'ability_keyword', abilityIdName: 'abilityId'})
    }

    const handleClickRegimentOfRenown = (regiment) => {
        navigate('/regimentOfRenown', {state: {title: regiment.name, regiment}})
    }

    const handleClickAuxiliaryUnit = (unit) => {
        navigate('/warscroll', {state: {title: unit.name, unit, allegianceId: roster.allegianceId}})
    }

    const handleClickTacticCard = (cardName) => () => {
        const tacticCard = findTacticRules(cardName)
        if (tacticCard) navigate('/tactic', {state: {title: cardName, tactic: tacticCard}})
    }

    const renderRegiment = (regiment, index) => <Regiment
        key={index}
        regiment={regiment}
        alliganceId={roster.allegianceId}
        index={index}
        isGeneral={index === roster.generalRegimentIndex}
        otherEnhancements={otherEnhancements}
        onOpenModal={handleOpenModal}
        isInfo
    />

    const renderManifestation = (manifestation) => {
        const loreId = find(dataBase.data.lore, ['name', roster.manifestationLore])?.id
        return <Row
            key={manifestation.id}
            title={manifestation.name}
            image={manifestation.rowImage}
            rightText={getUnitsRowRightText(manifestation, {allegianceId: roster.allegianceId, loreId})}
            navigateTo='warscroll'
            state={{unit: manifestation, allegianceId: roster.allegianceId, loreId}}
        />
    }

    const renderRegimentOfRenown = () => <UnitRow
        unit={roster.regimentOfRenown}
        onClick={handleClickRegimentOfRenown}
        otherEnhancements={otherEnhancements}
        alliganceId={roster.allegianceId}
        isRegimentsOfRenown
        withoutMargin
        isInfo
    />

    // Юнит из этого RoR может брать артефакты и героические черты.
    const renderRegimentOfRenownUnit = (unit, index) => {
        const _unit = {...find(dataBase.data.warscroll, ['id', unit.id]), ...unit}
        return roster.regimentOfRenown.id === '11cc4585-4cf5-43eb-af29-e2cbcdb6f5dd'
            ? <UnitRow
                key={unit.id}
                unit={_unit}
                onClick={handleClickAuxiliaryUnit}
                otherEnhancements={otherEnhancements}
                onOpenModal={handleOpenModal}
                unitIndex={index}
                isRoRUnitWithKeyword
                withoutMargin
                isInfo
            />
            : <Row
                key={`${_unit.id}-${index}`}
                title={`${_unit.modelCount} ${_unit.name}`}
                image={_unit?.rowImage}
                extra={<UnitStats unit={_unit} />}
                navigateTo='warscroll'
                state={{unit: _unit}}
            />
    }

    const renderAuxiliaryUnit = (unit, index) => <UnitRow
        key={index}
        unit={unit}
        onClick={handleClickAuxiliaryUnit}
        unitIndex={index}
        alliganceId={roster.allegianceId}
        onOpenModal={handleOpenModal}
        otherEnhancements={otherEnhancements}
        withoutMargin
        isAuxiliary
        isInfo
    />

    const renderTerrain = () => {
        const terrain = find(dataBase.data.warscroll, ['name', roster.factionTerrain])
        return terrain ? <UnitRow
            unit={{...terrain, points: roster.points.terrain ?? terrain.points}}
            onClick={handleClickAuxiliaryUnit}
            alliganceId={roster.allegianceId}
            withoutMargin
            isInfo
        /> : null
    }

    const renderBattleTacticCard = (card, index) => <Fact
        key={index}
        label={t(index === 0 ? 'First Tactics Card' : 'Second Tactics Card')}
        value={card}
        onClick={handleClickTacticCard(card)}
    />

    const pointsAll = roster.points?.all
    const isOverLimit = Boolean(roster.pointsLimit) && pointsAll > roster.pointsLimit

    return <div>
        {!unitsOnly && <>
            <SummaryCard roster={roster} alliance={roster.grandAlliance} army={roster.allegiance} onClick={handleClickAllegiance}>
                <Stat label={t('Points')} value={`${pointsAll ?? 0}/${roster.pointsLimit ?? '–'}`} isOver={isOverLimit} />
                <Stat label={t('Wounds')} value={info?.wounds ?? roster.note.wounds ?? getWoundsCount(roster)} />
                <Stat label={t('Drops')} value={info?.drops ?? roster.note.drops ?? getDropsCount(roster)} />
            </SummaryCard>
            <Facts>
                <Fact label={t('Battle Formation')} value={roster.battleFormation} onClick={handleClickFormation} />
                {map(roster.tactics, renderBattleTacticCard)}
                {map(getGreatPlanStages(roster.greatPlanStages), stage => <Fact
                    key={stage.id}
                    label={t('Great Plan Stage')}
                    value={stage.name}
                    onClick={() => setModalData({visible: true, title: stage.name, text: stage.rulesText.replace(/\*\*/g, '')})}
                />)}
                {roster.spellsLore ? <Fact label={t('Spells Lore')} value={roster.spellsLore} onClick={handleClickSpellsLore} /> : null}
                {roster.prayersLore ? <Fact label={t('Prayers Lore')} value={roster.prayersLore} onClick={handleClickPrayersLore} /> : null}
            </Facts>
        </>}
        {map(roster.regiments, renderRegiment)}
        {size(roster.auxiliaryUnits)
            ? <Group title={t('Auxiliary Units')}>
                {map(roster.auxiliaryUnits, renderAuxiliaryUnit)}
            </Group>
            : null
        }
        {roster.regimentOfRenown
            ? <Group title={t('Regiment Of Renown')}>
                {renderRegimentOfRenown()}
                {map(roster.regimentsOfRenownUnits, renderRegimentOfRenownUnit)}
            </Group>
            : null
        }
        {roster.manifestationLore
            ? <Group title={t('Manifestation Lore')} subtitle={roster.manifestationLore}>
                {map(roster.manifestationsList, renderManifestation)}
            </Group>
            : null
        }
        {roster.factionTerrain
            ? <Group title={t('Faction Terrain')}>
                {renderTerrain()}
            </Group>
            : null
        }
        {!unitsOnly && (roster.note.noteText || roster.noteText) ? <InfoNote title={t('Note')}><p style={{whiteSpace: 'pre-wrap'}}>{roster.note.noteText || roster.noteText}</p></InfoNote> : null}
        {!unitsOnly && source.last_changes && source.last_changes < Constants.fullDatelastUpdate ? <InfoNote>{t('Warning: List created before last update!')}</InfoNote> : null}
        <Modal {...modalData} onClose={handleCloseModal} />
    </div>
}

export default Roster
