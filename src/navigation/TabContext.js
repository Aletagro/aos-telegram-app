import {createContext, useContext} from 'react'
import {createSearch, isCollapseUnitsTypes, isCollapseRegimentAlliances} from '../utilities/appState'

// Справочные экраны могут быть открыты сразу в нескольких табах.
// Поиск и раскрытые секции хранятся отдельно для каждого таба, а ростер остаётся общим.
export const createTabUiState = () => ({
    search: createSearch(),
    hidePotentialLegends: false,
    isCollapseUnitsTypes: {...isCollapseUnitsTypes},
    isCollapseRegimentAlliances: {...isCollapseRegimentAlliances},
})
export const TabContext = createContext({active: true, root: '/', tab: 'main', ui: createTabUiState()})
export const useTab = () => useContext(TabContext)
