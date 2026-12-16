import {t} from '../utilities/i18n'
import React, {useCallback, useReducer, useState, useEffect, useRef} from 'react'
import {useLocation, useNavigate} from 'react-router-dom'
import Modal from '../components/Modal'
import Button from '../components/Button'
import {Facts, Fact, Group, SummaryCard, Stat} from '../components/RosterParts'
import Textarea from '@mui/joy/Textarea'
import Constants from '../Constants'
import {roster} from '../utilities/appState'
import {getWoundsCount, getInfo, setRosterGrandAlliance, isScourgeOfGhyran, getErrors, getWarnings, getUnitsRowRightText, getDropsCount} from '../utilities/utils'
import {usesGreatPlan, greatPlanStageNames} from '../utilities/greatPlan'
import {artefactGroupForFaction} from '../utilities/artefacts'
import ListStatus, {getStatusText, getRegimentIndexFromIssue} from './ListStatus'
import useSaveList from './useSaveList'
import {ToastContainer} from 'react-toastify'
import Regiment from './Regiment'
import UnitRow from './UnitRow'
import UnitStats from '../components/UnitStats'
import Row from '../components/Row'

import map from 'lodash/map'
import size from 'lodash/size'
import find from 'lodash/find'
import filter from 'lodash/filter'
import flatten from 'lodash/flatten'
import forEach from 'lodash/forEach'
import includes from 'lodash/includes'
import startsWith from 'lodash/startsWith'
import isEmpty from 'lodash/isEmpty'

import Styles from './styles/Builder.module.css'
import SaveStyles from './styles/SaveBar.module.css'

const dataBase = require('../utilities/db')

const spellsIncludesTexts = ['Lore of', 'Spell Lore', 'Arcane', 'Of The Runes']
const spellsExcludedTexts = ['Lore of the Abyss', 'Lore of Virulence', 'Lore of the Spirit-Song', 'Lore of the Everwinter', "Brodd's Bellows", 'Ancestor God Recitations']
const preyersIncludesTexts = ['Prayer', 'Bless', 'Rites', 'Warbeats', 'Scriptures', 'Benedictions', 'Gifts', 'Lore of Virulence', 'Lore of the Spirit-Song', 'Proclamations', 'Lore of the Everwinter', "Brodd's Bellows", 'Ancestor God Recitations']
const pointsLimits = ['1000', '1500', '2000', '2500', '3000']

const emptyRegiment = {
    units: [],
    heroId: '',
    points: 0
}

const Builder = () => {
    const {allegiance, alliganceId} = useLocation().state
    const [open, setOpen] = useState(false)
    const [pointError, setPointError] = useState(false)
    const [showIssues, setShowIssues] = useState(false)
    const statusRef = useRef(null)
    const [flashRegiment, setFlashRegiment] = useState(null)
    const {handleClickSaveButton, saveModal, tournamentEditor} = useSaveList()
    const _alliganceId = alliganceId || allegiance?.id
    const navigate = useNavigate()
    // eslint-disable-next-line
    const [_, forceUpdate] = useReducer((x) => x + 1, 0)
    const warscrollIds = dataBase.data.warscroll_faction_keyword.filter((item) => item.factionKeywordId === _alliganceId).map(item => item.warscrollId)
    const factionTerrains = warscrollIds.map(warscrollId => dataBase.data.warscroll.find(scroll => scroll.id === warscrollId)).filter(unit => !unit.isSpearhead && !unit.isLegends && unit?.referenceKeywords?.includes('Terrain'))
    const lores = dataBase.data.lore.filter(lore => lore.factionId === _alliganceId && !isScourgeOfGhyran(lore.publicationId))
    const spellsLores = []
    const preyersLores = []
    const manifestationsLores = dataBase.data.lore.filter(lore => lore.factionId === null)
    const canCreateNewRegiment = size(roster.regiments) + (roster.regimentOfRenown ? 1 : 0) < 5
    lores.forEach(lore => {
        if (spellsIncludesTexts.find(text => lore.name.includes(text)) && isEmpty(filter(spellsExcludedTexts, text => lore.name.includes(text)))) {
            spellsLores.push(lore)
        } else if (preyersIncludesTexts.find(text => lore.name.includes(text))) {
            preyersLores.push(lore)
        } else {
            manifestationsLores.unshift(lore)
        }
    })
    const artefactsGroups = filter(dataBase.data.ability_group, group => artefactGroupForFaction(group, _alliganceId))
    const artefacts = flatten(map(artefactsGroups, artefactsGroup => dataBase.data.ability.filter(ability => ability.abilityGroupId === artefactsGroup?.id && !isScourgeOfGhyran(ability.abilityGroupId, false, true))))
    const heroicTraitsGroups = dataBase.data.ability_group.filter(group => group.factionId === _alliganceId && group.abilityGroupType === 'heroicTraits')
    const heroicTraits = flatten(map(heroicTraitsGroups, heroicTraitsGroup => dataBase.data.ability.filter(ability => ability.abilityGroupId === heroicTraitsGroup?.id && !isScourgeOfGhyran(ability.abilityGroupId, false, true))))
    const battleFormations = dataBase.data.battle_formation.filter(formation => formation.factionId === _alliganceId && !isScourgeOfGhyran(formation.publicationId))
    const otherEnhancementsGroups = filter(dataBase.data.ability_group, (item) =>
        item.factionId === _alliganceId &&
        item.abilityGroupType === 'otherEnhancements' &&
        !isScourgeOfGhyran(item.id, false, true)
    )
    let otherEnhancements = []
    if (size(otherEnhancementsGroups)) {
        roster.otherEnhancements = []
        forEach(otherEnhancementsGroups, otherEnhancementsGroup => {
            const abilities = filter(dataBase.data.ability, ['abilityGroupId', otherEnhancementsGroup.id])
            otherEnhancements.push({name: otherEnhancementsGroup?.name, id: otherEnhancementsGroup?.id, abilities})
            roster.otherEnhancements.push(otherEnhancementsGroup?.name)
        })
    }
    if (spellsLores.length === 1 && !roster.spellsLore) {
        roster.spellsLore = spellsLores[0].name
    }
    if (preyersLores.length === 1 && !roster.prayersLore) {
        roster.prayersLore = preyersLores[0].name
    }
    if (manifestationsLores.length === 1 && !roster.manifestationLore) {
        roster.manifestationLore = manifestationsLores[0].name
    }
    if (factionTerrains.length === 1 && !roster.factionTerrain && !factionTerrains[0].points) {
        roster.factionTerrain = factionTerrains[0].name
        roster.points.terrain = factionTerrains[0].points
        roster.points.all += factionTerrains[0].points
    }
    if (!battleFormations.length) {
        roster.withoutBattleFormation = true
    }
    const requiredGeneralIds = filter(dataBase.data.roster_faction_keyword_required_general_warscroll, ['factionKeywordId', _alliganceId])
    if (size(requiredGeneralIds) === 1) {
        roster.requiredGeneral = find(dataBase.data.warscroll, ['id', requiredGeneralIds[0].warscrollId])
    }
    roster.requiredUnitsIds = map(filter(dataBase.data.roster_faction_keyword_required_warscroll, ['factionKeywordId', _alliganceId]), 'warscrollId')
    if (size(roster.requiredUnitsIds) > 1) {
        roster.requiredUnitsLimit = find(dataBase.data.faction_keyword_restriction_group, ['factionKeywordId', _alliganceId])?.limit
    }
    if (!roster.grandAlliance) {
        setRosterGrandAlliance(roster.allegiance)
    }

    useEffect(() => {
        let hasError = false
        if (roster.pointsLimit - roster.points.all < 0) {
            hasError = true
        }
        if (hasError !== pointError) {
            setPointError(hasError)
        }
    // eslint-disable-next-line
    }, [roster.points.all])

    const handleAddRegiment = useCallback(() => {
        roster.regiments = [...roster.regiments, emptyRegiment]
        forceUpdate()
    }, [])

    const handleClickAuxiliaryUnit = (unit) => {
        navigate('/warscroll', {state: {title: unit.name, unit}})
    }

    const handleClickRegimentOfRenown = (regiment) => {
        navigate('/regimentOfRenown', {state: {title: regiment.name, regiment}})
    }

    const handleDeleteAuxiliaryUnit = (unit, index) => {
        roster.auxiliaryUnits.splice(index, 1)
        roster.points.all -= unit.points
        forceUpdate()
    }

    const handleDeleteRegimentOfRenown = (regiment, index) => {
        roster.regimentOfRenown = null
        roster.regimentsOfRenownUnits = []
        roster.points.all -= regiment.regimentOfRenownPointsCost
        forceUpdate()
    }

    const handleAddAuxiliaryUnit = () => {
        navigate('/addUnit', {state: {
            isAuxiliary: true,
            alliganceId: _alliganceId,
            title: 'Add Auxiliary Unit'
        }})
    }

    const handleAddRegimentsOfRenown = () => {
        navigate('/addUnit', {state: {
            isRegimentsOfRenown: true,
            alliganceId: _alliganceId,
            title: 'Add Regiments Of Renown'
        }})
    }

    const handleChooseEnhancement = (name, type, data, isInfo) => () => {
        if (type === 'factionTerrain' && isInfo) {
            const terrain = data.find(terrain => terrain.name === roster.factionTerrain)
            navigate('/warscroll', {state: {unit: terrain, title: terrain.name}})
        } else {
            navigate('/chooseEnhancement', {state: {title: name, data, type, isRosterInfo: true, isInfo, alliganceId: _alliganceId}})
        }
    }

    const handleChooseTactics = () => {
        navigate('/builderChooseTacticsCard', {state: {title: 'Choose Tactics Card'}})
    }

    const handleReinforcedAuxiliary = (unit, unitIndex) => {
        if (unit.isReinforced) {
            const _points = unit.points / 2
            roster.auxiliaryUnits[unitIndex] = {
                ...roster.auxiliaryUnits[unitIndex],
                isReinforced: false,
                points: _points
            }
            roster.points.all -= _points
        } else {
            roster.auxiliaryUnits[unitIndex] = {
                ...roster.auxiliaryUnits[unitIndex],
                isReinforced: true,
                points: unit.points * 2
            }
            roster.points.all += unit.points
        }
        forceUpdate()
    }

    const handleClickAllegiance = () => {
        const info = getInfo(Constants.armyEnhancements[0], {id: _alliganceId, name: roster.allegiance})
        navigate('/armyInfo', {state: {title: Constants.armyEnhancements[0].title, info, allegiance: {name: roster.allegiance}}})
    }

    const handleOpenModal = () => {setOpen(true)}

    const handleCloseModal = () => {setOpen(false)}

    const handleClickPointsLimitButton = (limit) => () => {
        roster.pointsLimit = limit
        handleCloseModal()
    }

    const handleClickTactics = (card) => () => {
        navigate('/tactic', {state: {title: card.name, tactic: card}})
    }

    const handleChangeNote = (e) => {
        roster.noteText = e.target.value
    }

    const renderRegiment = (regiment, index) => <div
        key={index}
        id={`regiment-${index}`}
        className={Styles.regimentWrap}
    >
        <Regiment
            regiment={regiment}
            alliganceId={_alliganceId}
            index={index}
            forceUpdate={forceUpdate}
            artefacts={artefacts}
            heroicTraits={heroicTraits}
            otherEnhancements={otherEnhancements}
            highlight={flashRegiment === index ? 'flash' : includes(regimentsWithErrors, index) ? 'error' : undefined}
        />
    </div>

    const renderAuxiliaryUnit = (unit, index) => <UnitRow
        key={index}
        unit={unit}
        onClick={handleClickAuxiliaryUnit}
        onDelete={handleDeleteAuxiliaryUnit}
        unitIndex={index}
        artefacts={artefacts}
        heroicTraits={heroicTraits}
        onReinforced={handleReinforcedAuxiliary}
        alliganceId={_alliganceId}
        withoutMargin
        isAuxiliary
        otherEnhancements={otherEnhancements}
    />

    const renderRegimentOfRenown = () => <UnitRow
        unit={roster.regimentOfRenown}
        onClick={handleClickRegimentOfRenown}
        onDelete={handleDeleteRegimentOfRenown}
        alliganceId={_alliganceId}
        withoutMargin
        withoutCopy
    />

    // RoR с дп может брать артефакты и трейты
    const renderRegimentOfRenownUnit = (unit, index) => roster.regimentOfRenown.id === '11cc4585-4cf5-43eb-af29-e2cbcdb6f5dd'
        ? <UnitRow
            key={unit.id}
            unit={unit}
            onClick={handleClickAuxiliaryUnit}
            unitIndex={index}
            artefacts={artefacts}
            heroicTraits={heroicTraits}
            isRoRUnitWithKeyword
            withoutMargin
            withoutCopy
        />
        : <Row
            key={`${unit.id}-${index}`}
            title={`${unit.modelCount} ${unit.name}`}
            image={unit?.rowImage}
            extra={<UnitStats unit={unit} />}
            navigateTo='warscroll'
            state={{unit}}
        />


    const getManifestationsToShow = () => {
        const saved = filter(roster.manifestationsList, Boolean)
        if (size(saved) || !roster.manifestationLore) {
            return saved
        }
        const lore = find(manifestationsLores, ['name', roster.manifestationLore])
        const abilities = filter(dataBase.data.lore_ability, ['loreId', lore?.id])
        return filter(map(abilities, ability => {
            const warscrollId = find(dataBase.data.lore_ability_linked_warscroll, ['loreAbilityId', ability.id])?.warscrollId
            return find(dataBase.data.warscroll, ['id', warscrollId])
        }), Boolean)
    }

    const renderManifestation = (manifestation) => manifestation
        ? <Row
            key={manifestation.id}
            title={manifestation.name}
            image={manifestation.rowImage}
            rightText={getUnitsRowRightText(manifestation, {allegianceId: _alliganceId, loreId: find(manifestationsLores, ['name', roster.manifestationLore])?.id})}
            navigateTo='warscroll'
            state={{unit: manifestation, allegianceId: _alliganceId, loreId: find(manifestationsLores, ['name', roster.manifestationLore])?.id}}
        />
        : null

    const renderEnhancementPoints = (type) => {
        switch (type) {
            case 'manifestationLore':
                return roster.points?.manifestations ? ` (${roster.points?.manifestations}${Constants.noBreakSpace}${t('pts')})` : ''
            case 'factionTerrain':
                return roster.points?.terrain ? ` (${roster.points?.terrain}${Constants.noBreakSpace}${t('pts')})` : ''
            case 'spellsLore':
                return roster.points?.spellsLore ? ` (${roster.points?.spellsLore}${Constants.noBreakSpace}${t('pts')})` : ''
            case 'prayersLore':
                return roster.points?.prayersLore ? ` (${roster.points?.prayersLore}${Constants.noBreakSpace}${t('pts')})` : ''
            default:
                return ''
        }
    }

    const renderEnhancement = (name, type, data) => {
        if (data.length === 1 && !data[0].points) {
            return <Fact
                label={name}
                value={`${data[0].name}${renderEnhancementPoints(type)}`}
                onClick={handleChooseEnhancement(name, type, data, true)}
            />
        }
        const chosen = roster[type]
        return <Fact
            label={name}
            value={chosen ? `${chosen}${renderEnhancementPoints(type)}` : `Choose ${name}`}
            isEmpty={!chosen}
            onClick={handleChooseEnhancement(name, type, data)}
            onInfo={type !== 'manifestationLore' && chosen ? handleChooseEnhancement(name, type, data, true) : undefined}
        />
    }

    const renderPointsLimitButton = (limit) => <Button
        key={limit}
        className={Styles.limitButton}
        type={Number(roster.pointsLimit) === Number(limit) ? 'primary' : 'secondary'}
        onClick={handleClickPointsLimitButton(limit)}
    >
        {limit} {t('Points')}
    </Button>

    const renderNoteInput = () => <div className={Styles.note}>
        <p className={Styles.noteTitle}>{t('Note')}</p>
        <Textarea
            defaultValue={roster.noteText}
            placeholder={t('Comment about your list')}
            onChange={handleChangeNote}
            minRows={3}
            sx={noteSx}
        />
    </div>

    const renderModalContent = () => <>{pointsLimits.map(renderPointsLimitButton)}</>

    const tacticsChosen = size(roster.tactics) === 2
    const errors = getErrors(roster)
    const warnings = getWarnings(roster)
    const hasErrors = size(errors) > 0

    const regimentsWithErrors = []
    forEach(errors, text => {
        const index = getRegimentIndexFromIssue(text)
        if (index !== null && index !== undefined) {
            regimentsWithErrors.push(index)
        }
    })

    const scrollTo = (element) => {
        element?.scrollIntoView({behavior: 'smooth', block: 'center'})
    }

    const handleFocusRegiment = (index) => () => {
        scrollTo(document.getElementById(`regiment-${index}`))
        setFlashRegiment(index)
        setTimeout(() => setFlashRegiment(null), 1800)
    }

    const getIssueAction = (text) => {
        const regimentIndex = getRegimentIndexFromIssue(text)
        if (regimentIndex !== null && regimentIndex !== undefined) {
            return handleFocusRegiment(regimentIndex)
        }
        switch (text) {
            case 'Choose Battle Formation':
                return handleChooseEnhancement('Battle Formation', 'battleFormation', battleFormations)
            case 'Choose General':
                return size(roster.regiments) ? handleFocusRegiment(0) : null
            case 'Choose Manifestations Lore':
                return handleChooseEnhancement('Manifestation Lore', 'manifestationLore', manifestationsLores)
            case 'Choose Faction Terrain':
                return handleChooseEnhancement('Faction Terrain', 'factionTerrain', factionTerrains)
            case 'Choose Spells Lore':
                return handleChooseEnhancement('Spell Lore', 'spellsLore', spellsLores)
            default:
                if (startsWith(text, 'Choose 3 Great Plan stages')) {
                    return handleChooseGreatPlan
                }
                if (startsWith(text, 'Choose 2 Battle Tactics Cards')) {
                    return handleChooseTactics
                }
                if (startsWith(text, 'You use more than')) {
                    return () => scrollTo(document.getElementById('summary'))
                }
                return null
        }
    }

    const handleChooseGreatPlan = () => {
        navigate('/builderGreatPlanStages', {state: {title: t('Great Plan Stages')}})
    }

    const handleToggleIssues = () => {
        setShowIssues(!showIssues)
    }

    const handleReview = () => {
        setShowIssues(true)
        statusRef.current?.scrollIntoView({behavior: 'smooth', block: 'center'})
    }
    const manifestationsToShow = getManifestationsToShow()
    const hasLores = spellsLores.length > 0 || preyersLores.length > 0 || manifestationsLores.length > 0 || factionTerrains.length > 0

    return <div id='column' className='Chapter'>


        <div id='summary'>
        <SummaryCard alliance={roster.grandAlliance} army={roster.allegiance} onClick={handleClickAllegiance}>
            <Stat label={t('Points')} value={`${roster.points?.all}/${roster.pointsLimit}`} onClick={tournamentEditor.active ? undefined : handleOpenModal} />
            <Stat label={t('Drops')} value={getDropsCount(roster)} />
            <Stat label={t('Wounds')} value={getWoundsCount(roster)} />
        </SummaryCard>
        </div>
        <ListStatus errors={errors} warnings={warnings} expanded={showIssues} onToggle={handleToggleIssues} statusRef={statusRef} getAction={getIssueAction} />
        <Facts>
            {battleFormations.length
                ? <Fact
                    label={t('Battle Formation')}
                    value={roster.battleFormation
                        ? `${roster.battleFormation}${roster.points?.battleFormation ? ` (${roster.points?.battleFormation}${Constants.noBreakSpace}${t('pts')})` : ''}`
                        : t('Choose Battle Formation')
                    }
                    isEmpty={!roster.battleFormation}
                    onClick={handleChooseEnhancement('Battle Formation', 'battleFormation', battleFormations)}
                />
                : null
            }
            <Fact
                label={t('Tactics Cards')}
                value={tacticsChosen ? t('Your Tactics Cards') : t('Choose Tactics Cards')}
                isEmpty={!tacticsChosen}
                onClick={handleChooseTactics}
            />
            {roster.tactics[0] ? <Fact label={t('First Card')} value={roster.tactics[0].name} onClick={handleClickTactics(roster.tactics[0])} /> : null}
            {roster.tactics[1] ? <Fact label={t('Second Card')} value={roster.tactics[1].name} onClick={handleClickTactics(roster.tactics[1])} /> : null}
            {usesGreatPlan(roster) ? <Fact
                label={t('Great Plan Stages')}
                value={greatPlanStageNames(roster.greatPlanStages) || t('Choose 3 stages')}
                isEmpty={!roster.greatPlanStages?.length}
                onClick={handleChooseGreatPlan}
            /> : null}
        </Facts>
        {map(roster.regiments, renderRegiment)}
        {canCreateNewRegiment
            ? <Button className={Styles.addButton} onClick={handleAddRegiment} type='secondary'>{t('Add Regiment')}</Button>
            : null
        }
        {size(roster.auxiliaryUnits)
            ? <Group title={t('Auxiliary Units')}>
                {roster.auxiliaryUnits.map(renderAuxiliaryUnit)}
            </Group>
            : null
        }
        <Button className={Styles.addButton} type='secondary' onClick={handleAddAuxiliaryUnit}>{t('Add Auxiliary Unit')}</Button>
        {roster.regimentOfRenown
            ? <Group title={t('Regiment Of Renown')}>
                {renderRegimentOfRenown()}
                {roster.regimentsOfRenownUnits?.map(renderRegimentOfRenownUnit)}
            </Group>
            : canCreateNewRegiment
                ? <Button className={Styles.addButton} type='secondary' onClick={handleAddRegimentsOfRenown}>{t('Add Regiments Of Renown')}</Button>
                : null
        }
        {hasLores
            ? <Group title={t('Lores')}>
                <Facts>
                    {spellsLores.length > 0 ? renderEnhancement('Spell Lore', 'spellsLore', spellsLores) : null}
                    {preyersLores.length > 0 ? renderEnhancement('Prayer Lore', 'prayersLore', preyersLores) : null}
                    {manifestationsLores.length > 0 ? renderEnhancement('Manifestation Lore', 'manifestationLore', manifestationsLores) : null}
                    {factionTerrains.length > 0 ? renderEnhancement('Faction Terrain', 'factionTerrain', factionTerrains) : null}
                </Facts>
            </Group>
            : null
        }
        {size(manifestationsToShow)
            ? <Group title={t('Manifestations')} subtitle={roster.manifestationLore}>
                {manifestationsToShow.map(renderManifestation)}
            </Group>
            : null
        }
        {renderNoteInput()}
        <div className={SaveStyles.bar}>
            <div className={SaveStyles.info}>
                <span className={`${SaveStyles.points} ${pointError ? SaveStyles.pointsOver : ''}`}>{roster.points?.all}/{roster.pointsLimit} {t('pts')}</span>
                <span className={SaveStyles.hint}>{hasErrors || size(warnings) ? getStatusText(errors, warnings) : t('Ready to save')}</span>
            </div>
            <Button className={SaveStyles.button} type={hasErrors ? 'secondary' : 'primary'} onClick={hasErrors && !tournamentEditor.organizer ? handleReview : handleClickSaveButton}>
                {hasErrors && !tournamentEditor.organizer ? t('Review') : tournamentEditor.active ? 'Submit army list' : t('Save list')}
            </Button>
        </div>
        {saveModal}
        <ToastContainer />
        <Modal visible={open} title={t('Points Limit')} onClose={handleCloseModal} Content={renderModalContent} />
    </div>
}

const noteSx = {
    '--Textarea-focusedThickness': '2px',
    '--Textarea-focusedHighlight': '#b0953f',
    borderRadius: '16px',
    borderColor: '#c9b36a',
    background: '#fff',
    color: '#1d1810',
    fontFamily: 'Minion Pro Regular',
    fontSize: '16px',
    '&:hover': {borderColor: '#b0953f'}
}

export default Builder