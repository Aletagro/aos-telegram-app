import GeneratedBadge from './GeneratedBadge'
import React from 'react'
import find from 'lodash/find'
import Styles from '../builder/styles/UserLists.module.css'

const dataBase = require('../utilities/db')

// Общая карточка сохранённого ростера для личных списков и подачи на турнир.
const SavedRosterCard = ({list, onClick, children}) => {
    const army = find(dataBase.data.faction_keyword, ['id', list.allegiance_id])
    return <div id={Styles.listContainer}>
        {children}
        <button type='button' id={Styles.button} onClick={onClick}>
            <img src={army?.moreInfoImage} alt={army?.name} id={Styles.image}/>
            <div id={Styles.textContainer}>
                <p id={Styles.text}>{list.name}</p>
                <p id={Styles.armyText}>{army?.name}</p>
                <GeneratedBadge roster={list}/>
            </div>
        </button>
    </div>
}

export default SavedRosterCard
