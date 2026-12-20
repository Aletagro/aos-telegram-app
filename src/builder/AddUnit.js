import {unitOptions, unitBundle} from './unitOptions'
import {t} from '../utilities/i18n'
import React, {useState} from 'react';
import {useLocation, useNavigate} from 'react-router-dom'
import {roster, builderFilters} from '../utilities/appState'
import UnitRow from './UnitRow'
import ToggleRow from '../components/ToggleRow'
import Accordion from '../components/Accordion'

import useCollection from '../collection/useCollection'
import {availability, requirements, rosterNeeds} from '../collection/inventory'

import Styles from './styles/AddUnit.module.css'

const AddUnit = () => {
    window.scrollTo(0, 0)
    const navigate = useNavigate()
    const {catalog, rows} = useCollection()
    const [collectionOnly, setCollectionOnly] = useState(builderFilters.collectionOnly)
    const [hidePotentialLegends, setHidePotentialLegends] = useState(builderFilters.hidePotentialLegends)
    const [showLegends, setShowLegends] = useState(builderFilters.showLegends)
    const {alliganceId, heroId, regimentId, isAuxiliary, isRegimentsOfRenown} = useLocation().state
    const options = {alliganceId, heroId, isAuxiliary, isRegimentsOfRenown, showLegends, hidePotentialLegends,
        members: roster.regiments[regimentId]?.units}
    const {units: choices, hasPotentialLegends} = unitOptions(options)
    const unitsToAdd = unit => unitBundle(unit, options)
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
    const units = heroId || isAuxiliary
        ? choices.map(group => ({...group, units: collectionUnits(group.units)})).filter(group => group.units.length)
        : collectionUnits(choices)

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