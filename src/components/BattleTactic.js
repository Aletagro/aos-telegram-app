import {t} from '../utilities/i18n'
import React from 'react'
import {ToastContainer, toast} from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'
import Constants from '../Constants'
import {replaceAsterisks, toTelegramSafe} from '../utilities/utils'

import upperFirst from 'lodash/upperFirst'

import Styles from './styles/BattleTactic.module.css'

const BattleTactic = ({tactic, footer}) => {
    const borderColor = Constants.tacticsTypes[tactic.battleTacticType]

    const handlleClick = () => {
        const tacticText = `${upperFirst(tactic.battleTacticType)}: ${tactic.name}\nTactics: ${tactic.rulesText}`
        navigator.clipboard.writeText(toTelegramSafe(tacticText))
        toast.success(t('Ability Copied'), Constants.toastParams)
    }

    return <>
        <div id={Styles.battleTactic} style={{borderColor}}>
            <button className={Styles.body} onClick={handlleClick}>
                <div id={Styles.header} style={{backgroundColor: borderColor}}>
                    <b id={Styles.headerText}>{upperFirst(tactic.battleTacticType)}</b>
                    <div id={Styles.valueContainer}>
                        <p id={Styles.value}>{tactic.victoryPoints}</p>
                    </div>
                </div>
                <div id={Styles.container}>
                    <h4 id={Styles.name}>{tactic.name}</h4>
                    <p id={Styles.text}>{replaceAsterisks(tactic.rulesText)}</p>
                </div>
            </button>
            {footer}
        </div>
        <ToastContainer />
    </>
}

export default BattleTactic