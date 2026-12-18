import Constants from '../Constants'

export const main = {
    user: {},
    rosters: [],
    lists: [],
    userReq: false,
    showSaveListModal: false,
    vkId: undefined,
    tgId: undefined
}

export const lists = {
    data: [],
    meta: {},
    filters: {points_limit: 2000},
    isFirstReq: true
}

export const roster = {
    grandAlliance: '',
    allegiance: '',
    regiments: [
        {
            units: [],
            heroId: '',
            points: 0
        }
    ],
    generalRegimentIndex: null,
    auxiliaryUnits: [],
    regimentOfRenown: null,
    regimentsOfRenownUnits: [],
    battleFormation: '',
    withoutBattleFormation: false,
    spellsLore: '',
    prayersLore: '',
    manifestationLore: '',
    manifestationsList: [],
    factionTerrain: '',
    pointsLimit: 2000,
    points: {
        all: 0
    },
    tactics: [],
    greatPlanStages: [],
    otherEnhancements: []
}

export const createSearch = () => ({
    value: '',
    options: {hideLegends: false, hidePotential: false},
    collapsed: {},
    category: '',
    limit: 30
})

export const builderFilters = {
    hidePotentialLegends: false,
    showLegends: false
}

export const calc = {
    units: [{...Constants.newCalcUnit}]
}

export const navigationState = {
    isBuilder: false
}

export const isCollapseUnitsTypes = Constants.defaultIsCollapseUnitsTypes

export const isCollapseRegimentAlliances = Constants.defaultIsCollapseRegimentAlliances

export const isCollapseRosterInfo = Constants.defaultIsCollapseRosterInfo
