import {t} from '../utilities/i18n'
import React, {useEffect, useCallback, useReducer, useRef} from 'react'
import {useNavigate} from 'react-router-dom'
import {syncCollection} from '../collection/sync'
import {main} from '../utilities/appState'
import SupportCard from '../components/SupportCard'
import LanguageSelect from '../components/LanguageSelect'
import Tile from '../components/Tile'
import HeaderImage from '../components/HeaderImage'
import malekith from '../images/malekith.png'
import Constants from '../Constants'
import {canLinkAccounts} from '../utilities/linkAccounts'

import Styles from './styles/Main.module.css'

const tg = window.Telegram?.WebApp
const href = window.location?.href
const urlParams = new URLSearchParams(href.split('?')[1])
main.tgId = tg?.initDataUnsafe?.user?.id
main.vkId = urlParams.get('vk_user_id')
// Для локальных тестов: id из .env.development.local (в git не попадает) подставляется только при npm start.
// В боевую сборку (npm run build / deploy) этот блок не попадает, поэтому запушить его по ошибке нельзя
if (process.env.NODE_ENV === 'development') {
    if (process.env.REACT_APP_DEV_TG_ID) main.tgId = Number(process.env.REACT_APP_DEV_TG_ID)
    if (process.env.REACT_APP_DEV_VK_ID) main.vkId = process.env.REACT_APP_DEV_VK_ID
}

const SECRET_TAPS = 7
const SECRET_TAP_GAP_MS = 1500

const companionUrl = 'https://t.me/WH40kCommunity_bot?startapp'

const Main = () => {
    const navigate = useNavigate()
    const taps = useRef({count: 0, last: 0})
    const [, forceUpdate] = useReducer((x) => x + 1, 0)

    const fetchUser = useCallback(async () => {
        const urlQuery = main.tgId ? `tgId=${main.tgId}` : `vkId=${main.vkId}`

        try {
            const response = await fetch(`${Constants.domain}/users/user?${urlQuery}`)
            if (!response.ok) {
                throw new Error('Could not load user')
            }

            const data = await response.json()

            if (data?.exists) {
                main.user = data.user
            } else if (main.tgId) {
                const telegramUser = tg?.initDataUnsafe?.user
                const registration = await fetch(`${Constants.domain}/users/reg`, {
                    method: 'POST',
                    headers: {'Content-Type': 'application/json'},
                    body: JSON.stringify({
                        tgId: main.tgId,
                        firstname: telegramUser?.first_name || '',
                        lastname: telegramUser?.last_name || '',
                        country: '',
                        city: ''
                    })
                })
                const result = await registration.json()
                main.user = result.user_info
            }
            syncCollection(main.user)
            forceUpdate()
        } catch (error) {
            console.error(error)
        }
    }, [])

    useEffect(() => {
        if (!main.userReq) {
            main.userReq = true
            fetchUser()
        }
        // После оплаты в Tribute человек возвращается в приложение: обновляем данные, чтобы лимит снялся сразу
        const handleVisibility = () => {
            if (document.visibilityState === 'visible' && main.userReq) {
                fetchUser()
            }
        }
        document.addEventListener('visibilitychange', handleVisibility)
        return () => document.removeEventListener('visibilitychange', handleVisibility)
    }, [fetchUser])

    const handleBannerTap = useCallback(() => {
        const now = Date.now()
        taps.current.count = now - taps.current.last > SECRET_TAP_GAP_MS ? 1 : taps.current.count + 1
        taps.current.last = now
        if (taps.current.count >= SECRET_TAPS) {
            taps.current.count = 0
            navigate('/developer')
        }
    }, [navigate])

    return <>
        <div className={Styles.hero} onClick={handleBannerTap}>
            <HeaderImage src={malekith} alt='main' />
            <div className={Styles.heroShade} />
        </div>
        <div className={Styles.menu}>
            <div className={Styles.grid}>
                <Tile compact title={t('Rules')} text='Armies, warscrolls, core rules' navigateTo='mainRules' />
                <Tile compact title={t('Community Lists')} text='Lists from other players' navigateTo='lists' />
                <Tile compact title={t('Damage Calculator')} text='Averages for any attack' navigateTo='calculator' />
                <Tile compact title={t('Spearhead')} text='Quick-play armies' navigateTo='spearhead' />
                {main.user?.id ? (
                    <Tile compact title={t('Profile')} text='User information' navigateTo='profile'/>
                ) : null}
            </div>
            <SupportCard />
            {(main?.tgId === Constants.myTgId) || (Number(main?.vkId) === Constants.myVkId) ? <div className={Styles.dev}><Tile compact title={t('Developer Menu')} navigateTo='developer' /></div> : null}
            {canLinkAccounts() ? <div className={Styles.dev}><Tile compact title={t('Link Accounts')} text='Telegram and VK in one account' navigateTo='linkAccounts' /></div> : null}
            <LanguageSelect />
            {main.tgId && !main.vkId && (
                <button
                    type='button'
                    className={Styles.companion}
                    onClick={() => window.Telegram.WebApp.openTelegramLink(companionUrl)}
                >
                    <strong>Warhammer 40,000</strong>
                    <span>{t('Explore the 41st Millennium')}</span>
                    <b>{t('Open app')} <span aria-hidden='true'>→</span></b>
                </button>
            )}
            <p className={Styles.footer}>{t('For feedback -')} <b>{t('@RukosuevKrasavchik')}</b></p>
            <p className={Styles.footer}>{t('The database was last updated on')} {Constants.lastUpdate}</p>
        </div>
    </>
}

export default Main