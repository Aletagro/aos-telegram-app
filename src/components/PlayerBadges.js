import React, {useState, useCallback} from 'react'
import Modal from './Modal'
import BadgeIcon from './BadgeIcon'

import map from 'lodash/map'

import Styles from './styles/PlayerCard.module.css'

// badges = {earned, locked, total} из calcPlayerCard
const PlayerBadges = ({badges}) => {
    const [showLocked, setShowLocked] = useState(false)
    const [modalData, setModalData] = useState({visible: false, title: '', text: ''})
    const {earned, locked, total} = badges

    const handleClickBadge = useCallback((badge) => () => {
        setModalData({visible: true, title: badge.caption, text: badge.how})
    }, [])

    const handleCloseModal = useCallback(() => {
        setModalData({visible: false, title: '', text: ''})
    }, [])

    const toggle = locked.length ? <button type='button' className={earned.length ? Styles.moreButton : Styles.badgeToggle}
        aria-expanded={showLocked} onClick={() => setShowLocked(value => !value)}>{showLocked ? 'Hide' : 'Show all'}</button> : null

    return <div className={!earned.length ? Styles.emptyBadges : undefined}>
        <div className={Styles.sectionHead}>
            <p className={Styles.sectionTitle}>Achievements</p>
            {earned.length ? <span className={Styles.sectionCount}>{earned.length} of {total}</span> : toggle}
        </div>
        {earned.length ? <div className={Styles.badges}>
            {map(earned, badge => <div key={badge.id} onClick={handleClickBadge(badge)} className={`${Styles.badge} ${badge.kind === 'fun' ? Styles.badgeFun : ''}`}>
                <span className={Styles.badgeIcon}><BadgeIcon name={badge.icon}/></span>
                <p className={Styles.badgeTitle}>{badge.title}</p>
                <p className={Styles.badgeCaption}>{badge.caption}</p>
            </div>)}
        </div> : null}
        {earned.length ? toggle : null}
        {showLocked ? <div className={Styles.lockedList}>
            {map(locked, badge => <div key={badge.id} className={Styles.locked}>
                <span className={Styles.lockedIcon}><BadgeIcon name={badge.icon} size={20}/></span>
                <div>
                    <p className={Styles.lockedTitle}>{badge.title}</p>
                    <p className={Styles.lockedHow}>{badge.how}</p>
                    {badge.note ? <p className={Styles.lockedNote}>{badge.note}</p> : null}
                </div>
            </div>)}
        </div> : null}
        <Modal {...modalData} onClose={handleCloseModal}/>
    </div>
}

export default PlayerBadges
