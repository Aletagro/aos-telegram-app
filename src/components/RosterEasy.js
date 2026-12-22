import GeneratedBadge from './GeneratedBadge'
import {t} from '../utilities/i18n'
import {greatPlanStageNames} from '../utilities/greatPlan'
import React from 'react'
import Constants from '../Constants'

import map from 'lodash/map'
import size from 'lodash/size'

import Styles from './styles/RosterEasy.module.css'

import {getOtherEnhancementNames} from '../utilities/loadList'

const RosterEasy = ({roster, onClick, original}) => {
    const tactics = JSON.parse(roster.tactics)
    const note = JSON.parse(roster.note)
    const regiments = JSON.parse(roster.regiments)
    const auxiliaryUnits = JSON.parse(roster.auxiliary_units)
    const points = JSON.parse(roster.points)
    const otherEnhancements = getOtherEnhancementNames(roster.allegiance_id ?? roster.allegianceId)

    const renderOtherEnhancements = unit => map(otherEnhancements, name =>
        unit[name] ? <p key={name}>&#8226; {name}: {unit[name]}</p> : null
    )

    const handleClick = () => {
        if (onClick) {
            onClick(roster)
        }
    }

    const renderWeapon = ([key, value]) => value
        ? <p>&#8226; {value} x {key}</p>
        : null

    const renderWeaponOption = ([key, value]) => {
        return map(Object.entries(value), renderWeapon)
    }

    const renderWeaponOptions = (weaponOptions) => map(Object.entries(weaponOptions), renderWeaponOption)

    const status = existing => original && existing ? Styles.existing : undefined
    const badge = existing => original && !existing && <span className={Styles.added}>{t('New')}</span>

    const renderUnit = (unit, index, existing) => <div className={status(existing)} key={`${unit.id}-${index}`}>
        <p><b>{unit.modelCount ? `${unit.modelCount * (unit.isReinforced ? 2 : 1)} x` : ''} {unit.name}</b> ({unit.points || unit.regimentOfRenownPointsCost || 0} {t('points')}){badge(existing)}</p>
        {unit.artefact ? <p>&#8226; {unit.artefact}</p> : null}
        {unit.heroicTrait ? <p>&#8226; {unit.heroicTrait}</p> : null}
        {unit.weaponOptions ? renderWeaponOptions(unit.weaponOptions) : null}
        {unit.marksOfChaos ? <p>{t('• Mark Of Chaos:')} {unit.marksOfChaos}</p> : null}
        {renderOtherEnhancements(unit)}
        {unit.otherWarscrollOption ? <p>&#8226; {unit.otherWarscrollOption}</p> : null}
    </div>

    const renderRegimentsOfRenownUnit = (unit, index) => <div key={index} className={status(original?.regimentOfRenown)}>
        <p>{unit.modelCount ? `${unit.modelCount} x` : ''} {unit.name}</p>
        {unit.artefact ? <p>&#8226; {unit.artefact}</p> : null}
        {unit.heroicTrait ? <p>&#8226; {unit.heroicTrait}</p> : null}
        {renderOtherEnhancements(unit)}
        {unit.otherWarscrollOption ? <p>&#8226; {unit.otherWarscrollOption}</p> : null}
    </div>

    const renderRegiment = (regiment, index) => <div key={index}>
            <p>{t('Regiment')} {index + 1}</p>
            {(roster.generalRegimentIndex ?? roster.general_regiment_index) === index ? <p>{t('General\'s regiment')}</p> : null}
            {map(JSON.parse(regiment)?.units, (unit, i) =>
                renderUnit(unit, i, original?.regiments[index]?.units[i]))}
            <br/>
        </div>

    return <div id={Styles.container} onClick={handleClick}>
        {(roster.lastname || roster.firstname) && <p>{t('Player:')} {roster.lastname} {roster.firstname}</p>}
        {roster.name ? <p>{t('List Name:')} {roster.name}</p> : null}
        <GeneratedBadge roster={{note}}/>
        <p>{t('Grand Alliance:')} {roster.grand_alliance}</p>
        <p>{t('Faction:')} {roster.allegiance}</p>
        <p className={status(original?.battleFormation)}>{t('Battle Formation:')} {roster.battle_formation}{points.battleFormation ? ` (${points.battleFormation} ${t('points')})` : null}{roster.battle_formation && badge(original?.battleFormation)}</p>
        <p>{t('Battle Tactics Cards:')} {map(tactics, (name, i) =>
            <React.Fragment key={i}>{i > 0 && ' and '}{name}{badge(original?.tactics[i])}</React.Fragment>)}</p>
        {note.greatPlanStages?.length ? <p>{t('Great Plan Stages')}: {note.greatPlanStages.map((id, i) =>
            <React.Fragment key={id}>{i > 0 && '; '}{greatPlanStageNames([id])}{badge(original?.greatPlanStages?.includes(id))}</React.Fragment>)}</p> : null}
        <p>{t('Drops:')} {note?.drops}</p>
        {size(auxiliaryUnits) ? <p>{t('Auxiliaries:')} {size(auxiliaryUnits)}</p> : null}
        <br/>
        {roster.spells_lore ? <p className={status(original?.spellsLore)}>{t('Spell Lore:')} {roster.spells_lore}{points.spellsLore ? ` (${points.spellsLore} ${t('points')})` : null}{roster.spells_lore && badge(original?.spellsLore)}</p> : null}
        {roster.prayers_lore ? <p className={status(original?.prayersLore)}>{t('Prayer Lore:')} {roster.prayers_lore}{points.prayersLore ? ` (${points.prayersLore} ${t('points')})` : null}{roster.prayers_lore && badge(original?.prayersLore)}</p> : null}
        {roster.manifestation_lore ? <p className={status(original?.manifestationLore)}>{t('Manifestation Lore:')} {roster.manifestation_lore}{points.manifestations ? ` (${points.manifestations} ${t('points')})` : null}{roster.manifestation_lore && badge(original?.manifestationLore)}</p> : null}
        {roster.faction_terrain ? <p className={status(original?.factionTerrain)}>{t('Faction Terrain:')} {roster.faction_terrain}{points.terrain ? ` (${points.terrain} ${t('points')})` : null}{roster.faction_terrain && badge(original?.factionTerrain)}</p> : null}
        <hr/>
        {map(regiments, renderRegiment)}
        <hr/>
        {size(auxiliaryUnits)
            ? <div>
                <p>{t('Auxiliary Units')}</p>
                {map(auxiliaryUnits, (unit, i) => renderUnit(unit, i, original?.auxiliaryUnits[i]))}
                <hr/>
            </div>
            : null
        }
        {roster.regiment_of_renown
            ? <div>
                <p>{t('Regiment Of Renown')}</p>
                {renderUnit(JSON.parse(roster.regiment_of_renown), 0, original?.regimentOfRenown)}
                {map(JSON.parse(roster.regiments_of_renown_units), renderRegimentsOfRenownUnit)}
                <hr/>
            </div>
            : null
        }
        <p>{t('Wounds:')} {note?.wounds}</p>
        <p>{points?.all}/{roster.points_limit} {t('Pts')}</p>
        {note.noteText ? <p>{t('Note:')} {note?.noteText}</p> : null}
        {(roster.last_changes < Constants.fullDatelastUpdate) ? <p id={Styles.warning}>{t('Warning: List created before last update!')}</p> : null}
    </div>
}

export default RosterEasy