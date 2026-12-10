import {t} from '../utilities/i18n'
import React from 'react';
import {useLocation} from 'react-router-dom'
import Constants from '../Constants'
import {replaceAsterisks, sortByName} from '../utilities/utils'
import Ability from '../components/Ability'
import {getGreatPlanGroup, GREAT_PLAN_STAGES} from '../utilities/greatPlan'
import {Group} from '../components/RosterParts'
import HeaderImage from '../components/HeaderImage'

import map from 'lodash/map'
import find from 'lodash/find'

import Styles from './styles/ArmyInfo.module.css'

const ArmyInfo = () => {
    const {allegiance, info, isSpearhead} = useLocation().state
    const armyEnhancement = find(Constants.armyEnhancements, enhancement => enhancement.title === info.title)
    const renderAbility = (ability) => <Ability
        key={ability.id}
        ability={ability}
        abilityKeywordsName={armyEnhancement?.abilityKeywordsName || 'ability_keyword'}
        abilityIdName={armyEnhancement?.abilityIdName || 'abilityId'}
    />

    const renderBlock = (block) => {
        const abilities = sortByName(block.abilities, 'displayOrder')
        return <Group key={block.id} title={block.name} subtitle={block.points ? `${block.points} ${t('pts')}` : undefined}>
            {block.restrictionText ? <p className={Styles.rulesText}>{replaceAsterisks(block.restrictionText)}</p> : null}
            {block.subsectionName ? <h3 className={Styles.subsectionTitle}>{block.subsectionName}</h3> : null}
            {block.subsectionRulesText ? <p className={Styles.rulesText}>{replaceAsterisks(block.subsectionRulesText)}</p> : null}
            {block.id === getGreatPlanGroup()?.id ? map(GREAT_PLAN_STAGES, stage => <p key={stage.id} className={Styles.rulesText}>
                <b>{stage.name}: </b>{replaceAsterisks(stage.rulesText)}
            </p>) : null}
            {map(abilities, renderAbility)}
        </Group>
    }

    return <>
        {isSpearhead
            ? <HeaderImage src={allegiance.backgroundImage} alt={allegiance.name} />
            : allegiance.rosterHeaderImage ? <HeaderImage src={allegiance.rosterHeaderImage} alt={allegiance.name} isWide /> : null
        }
        <div id='column' className='Chapter'>
        {info.restrictionText ? <p id={Styles.note}>{replaceAsterisks(info.restrictionText)}</p> : null}
        {info.image ? <HeaderImage src={info.image} alt={allegiance.name} /> : null}
        {map(info.abilities, info.withoutTitle ? renderAbility : renderBlock)}
        </div>
    </>
}

export default ArmyInfo