import React, {forwardRef} from 'react'
import map from 'lodash/map'

import {getArmyImage} from '../tournaments/playerArmyImage'
import {layoutShareBadges, getPlaceTitle} from '../tournaments/playerShareText'

import Styles from './styles/PlayerShare.module.css'

// Картинка для шеринга. Рисуется за пределами экрана и снимается через html2canvas,
// поэтому размер фиксированный (360x450, то есть 1080x1350 при scale 3)
const PlayerShareCard = forwardRef(({card, isFinished, tournamentName}, ref) => {
    const image = getArmyImage(card.allegiance)
    const color = {Order: '#c9b36a', Chaos: '#9a4435', Death: '#756096', Destruction: '#718344'}[card.grandAlliance]
    const placeTitle = getPlaceTitle(card.place, isFinished)
    const {shown: badges, extra: badgesExtra} = layoutShareBadges(card.badges.earned)
    const {record} = card

    return <div ref={ref} className={Styles.card} style={color ? {'--accent': color} : undefined}>
        {image ? <img className={Styles.image} src={image} alt='' /> : null}
        <div className={Styles.shade} />

        <div className={Styles.top}>
            <p className={Styles.brand}>{tournamentName}</p>
            {placeTitle ? <span className={Styles.pill}>{placeTitle}</span> : null}
        </div>

        <div className={Styles.bottom}>
            <p className={Styles.name}>{card.fullName}</p>
            {card.teamName ? <p className={Styles.army}>{card.teamName}</p> : null}
            {card.allegiance ? <p className={Styles.army}>{card.allegiance}</p> : null}

            <div className={Styles.stats}>
                {card.place
                    ? <div className={Styles.stat}>
                        <span className={Styles.statValue}>{card.place}</span>
                        <span className={Styles.statLabel}>of {card.total}</span>
                    </div>
                    : null
                }
                <div className={Styles.stat}>
                    <span className={Styles.statValue}>{card.tpSum}</span>
                    <span className={Styles.statLabel}>TP</span>
                </div>
                <div className={Styles.stat}>
                    <span className={Styles.statValue}>{record.wins}-{record.draws}-{record.losses}</span>
                    <span className={Styles.statLabel}>W-D-L</span>
                </div>
            </div>

            {badges.length
                ? <div className={Styles.badges}>
                    {map(badges, (badge) => <span key={badge.id} className={Styles.badge}>{badge.title}</span>)}
                    {badgesExtra ? <span className={Styles.badge}>+{badgesExtra}</span> : null}
                </div>
                : null
            }
        </div>
    </div>
})

export default PlayerShareCard
