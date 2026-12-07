import find from 'lodash/find'
const database = require('../utilities/db')
export const getArmyImage = allegiance => find(database.data.faction_keyword, {name: allegiance})?.moreInfoImage || ''
