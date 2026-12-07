import React from 'react'

import {getArmyImage} from '../tournaments/playerArmyImage'

import Styles from './styles/PlayerCard.module.css'

const getPillText = (place, isFinished, grandAlliance) => {
    if (place === 1) return isFinished ? 'Tournament champion' : 'Tournament leader'
    if (place) return `Place ${place}`
    return grandAlliance || ''
}

// Обложка карточки: арт армии, место и имя. Рамка в цвете Гранд Альянса
const PlayerHero = ({card, isFinished}) => {
    const image = getArmyImage(card.allegiance) || card.fallbackImage
    const color = {Order: '#c9b36a', Chaos: '#9a4435', Death: '#756096', Destruction: '#718344'}[card.grandAlliance]
    const pillText = getPillText(card.place, isFinished, card.grandAlliance)

    return <div className={Styles.hero} style={color ? {'--accent': color} : undefined}>
        {image ? <img className={Styles.heroImage} src={image} alt={card.allegiance} /> : null}
        <div className={Styles.heroShade} />
        {pillText ? <span className={Styles.pill}>{pillText}</span> : null}
        <div className={Styles.heroBottom}>
            <p className={Styles.heroName}>{card.fullName}</p>
            {card.teamName ? <p className={Styles.heroArmy}>{card.teamName}</p> : null}
            {card.allegiance ? <p className={Styles.heroArmy}>{card.allegiance}</p> : null}
            <p className={Styles.heroMeta}>
                {[card.grandAlliance, card.city].filter(Boolean).join(' · ')}
            </p>
        </div>
    </div>
}

export default PlayerHero
