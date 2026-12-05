import {t} from '../utilities/i18n'
import React from 'react'
import Button from './Button'
import {main} from '../utilities/appState'
import {getSupportUntil, isSupporter, hasTournamentSubscription, formatSupportDate, openSupportPage} from '../utilities/support'

import Styles from './styles/SupportCard.module.css'

// Карточка поддержки проекта. Для подписчика показывает благодарность и срок, для остальных - что даёт поддержка
const SupportCard = ({tournament = false}) => {
    const supporter = isSupporter(main.user)

    if (tournament) {
        if (hasTournamentSubscription(main.user)) return null
        return <div className={`${Styles.card} ${Styles.tournament}`}>
            <p className={Styles.title}>Tournament subscription</p>
            <p className={Styles.text}>Host larger events and team tournaments with a subscription from €10 per month.</p>
            <p className={Styles.text}>Free hosting includes up to 20 players or 10 pairs, with one active tournament at a time.</p>
            <Button className={Styles.button} onClick={openSupportPage}>Subscribe from €10</Button>
        </div>
    }

    if (supporter) {
        return <div className={`${Styles.card} ${Styles.thanks}`}>
            <p className={Styles.title}>{t('Thank you for your support!')}</p>
            <p className={Styles.text}>{t('No limit on saved lists until')} {formatSupportDate(getSupportUntil(main.user))}.</p>
            <Button className={Styles.button} type='secondary' onClick={openSupportPage}>{t('Support again')}</Button>
        </div>
    }

    return <div className={Styles.card}>
        <p className={Styles.title}>{t('Support the project')}</p>
        <p className={Styles.text}>{t('The app is free and runs on donations. Any donation from 1 EUR removes the limit on saved lists for a month.')}</p>
        <Button className={Styles.button} onClick={openSupportPage}>{t('Support the app')}</Button>
    </div>
}

export default SupportCard
