import CompanionButton from '../components/CompanionButton'
import {clearRosterSession} from '../tournaments/rosterSession'
import {t} from '../utilities/i18n'
import React, {useCallback, useEffect, useReducer, useState} from 'react'
import {useNavigate} from 'react-router-dom'
import {main, navigationState, lists} from '../utilities/appState'
import {loadListToRoster} from '../utilities/loadList'
import RosterEasy from '../components/RosterEasy'
import Button from '../components/Button'
import Modal from '../components/Modal'
import Constants from '../Constants'

import map from 'lodash/map'
import find from 'lodash/find'
import size from 'lodash/size'
import keys from 'lodash/keys'
import filter from 'lodash/filter'
import lowerCase from 'lodash/lowerCase'

import Styles from './styles/Lists.module.css'

const dataBase = require('../utilities/db')

const tg = window.Telegram.WebApp

const Lists = () => {
    const navigate = useNavigate()
    const user = tg.initDataUnsafe?.user
    const isOwner = Number(main.tgId) === Constants.myTgId || Number(main.vkId) === Constants.myVkId
    const privateOnly = lists.filters.is_public === false
    const [modalData, setModalData] = useState({visible: false, title: '', text: ''})
    // eslint-disable-next-line
    const [_, forceUpdate] = useReducer((x) => x + 1, 0)

    const handleGetLists = useCallback(async (page = 1, withReset) => {
        const filters = lists.filters
        fetch(`${Constants.domain}/rosters_db/rosters?filters=${JSON.stringify(filters)}&page=${page}`)
            .then(response => response.json())
            .then(data => {
                if (filters !== lists.filters) return
                lists.data = withReset || page === 1 ? data.rosters : [...lists.data, ...data.rosters]
                lists.meta = data.meta
                forceUpdate()
            })
            .catch(error => console.error(error))
    }, [])

    useEffect(() => {
        if (lists.isFirstReq) {
            lists.isFirstReq = false
            handleGetLists()
        }
    }, [handleGetLists])

    const handleClickNextPage = () => {
        handleGetLists(lists.meta?.page + 1)
    }

    const handleNavigateToRoster = (list) => {
        clearRosterSession()
        loadListToRoster(list, !list.tg_id || user?.id !== list.tg_id)
        navigationState.isBuilder = true
        navigate('/builder', {state: {title: list.allegiance, alliganceId: list.allegiance_id}})
    }

    const handleCloseModal = () => {
        setModalData({visible: false, title: '', text: ''})
    }

    const togglePrivate = () => {
        const filters = {...lists.filters}
        if (privateOnly) {
            delete filters.is_public
        } else {
            delete filters.all
            filters.is_public = false
        }
        lists.filters = filters
        lists.data = []
        lists.meta = {}
        forceUpdate()
        handleGetLists()
    }

    const handleClickFilter = (filter) => () => {
        if (filter.id === 'all') {
            lists.filters = {points_limit: 2000}
            handleGetLists(1, true)
        } else {
            setModalData({visible: true, title: filter.label, Content: renderModalFilters(filter)})
        }
    }

    const handleClickModalFilter = (key, value) => () => {
        if (lists.filters[key] === value) {
            const newFilters = {...lists.filters}
            delete newFilters[key]
            if (size(keys(newFilters)) === 1) {
                newFilters.all = true
            }
            if (key === 'allegiance') {
                delete newFilters.battle_formation
            }
            lists.filters = newFilters
        } else {
            const newFilters = {...lists.filters, [key]: value}
            if (key === 'grand_alliance') {
                delete newFilters.allegiance
                delete newFilters.battle_formation
            } else if (key === 'allegiance') {
                delete newFilters.battle_formation
            }
            lists.filters = newFilters
        }
        handleGetLists(1, true)
        handleCloseModal()
    }

    const renderModalFilter = (key) => (value, index) => <p
        key={index}
        className={lists.filters[key] === value ? Styles.selectedModalFilter : Styles.modalFilter}
        onClick={handleClickModalFilter(key, value)}
    >
        {value}
    </p>

    const renderModalFilters = (_filter) => () => {
        let items = _filter.items
        let secondBlockItems = _filter.secondBlockItems
        if (_filter.id === 'allegiance' && lists.filters.grand_alliance) {
            items = Constants[`${lowerCase(lists.filters.grand_alliance)}Faction`]
            secondBlockItems = Constants[`${lowerCase(lists.filters.grand_alliance)}AoRs`]
        } else if (_filter.id === 'battle_formation' && lists.filters.allegiance) {
            const allegianceId = find(dataBase.data.faction_keyword, ['name', lists.filters.allegiance])?.id
            const battleFormations = filter(dataBase.data.battle_formation, ['factionId', allegianceId])
            items = map(battleFormations, 'name')
        }
        return <div id={Styles.modalContainer}>
            {map(items, renderModalFilter(_filter.id))}
            {size(secondBlockItems) > 0
                ? <>
                    <p id={Styles.secondBlockTitle}>{_filter.secondBlockTitle}</p>
                    {map(secondBlockItems, renderModalFilter(_filter.id))}
                </>
                : null
            }
        </div>
    }

    const renderFilter = (item) => {
        if (item.id === 'battle_formation' && !lists.filters.allegiance) {
            return null
        }
        return <button type='button' className={lists.filters[item.id] ? Styles.selectedFilter : Styles.filter} key={item.id} onClick={handleClickFilter(item)}>{item.label}</button>
    }

    const renderFilters = () => <div id={Styles.filters}>
        <div id={Styles.filtersContainer}>
            {map(filtersData, renderFilter)}
            {isOwner && <button
                type='button'
                aria-pressed={privateOnly}
                className={privateOnly ? Styles.selectedFilter : Styles.filter}
                onClick={togglePrivate}
            >Private</button>}
        </div>
    </div>

    const renderList = (list) => {
        return <div className={Styles.rosterCard} key={list.id}>
            <RosterEasy roster={list} onClick={handleNavigateToRoster}/>
            <CompanionButton source={list} iconSize={20} className={Styles.companionIcon}/>
        </div>
    }

    return <>
        {renderFilters()}
        <div id='column' className='Chapter'>
            {size(lists.data) > 0
                ? <>
                    {map(lists.data, renderList)}
                    {lists.meta?.total_pages === lists.meta?.page
                        ? null
                        : <Button className={Styles.nextPage} type='secondary' onClick={handleClickNextPage}>{t('Show Next Page')}</Button>
                    }
                </>
                : <p id={Styles.emptyTitle}>{t('Nobody plays this army yet, you can be the first!')}</p>
            }
        </div>
        <Modal {...modalData} onClose={handleCloseModal} />
    </>
}

export default Lists

const filtersData = [
    {id: 'all', label: t('All')},
    {id: 'grand_alliance', label: t('Grand Alliance'), items: ['Chaos', 'Death', 'Destruction', 'Order']},
    {id: 'allegiance', label: t('Allegiance'), items: [...Constants.chaosFaction, ...Constants.deathFaction, ...Constants.destructionFaction, ...Constants.orderFaction].sort(), secondBlockTitle: 'Armies of Renown', secondBlockItems: [...Constants.chaosAoRs, ...Constants.deathAoRs, ...Constants.destructionAoRs, ...Constants.orderAoRs].sort()},
    {id: 'battle_formation', label: t('Battle Formation')},
    {id: 'points_limit', label: t('Points Limit'), items: ['1000', '1500', '2000', '2500', '3000']}
  ]