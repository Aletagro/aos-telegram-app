import Constants from '../Constants'
import {encodeRosterCode, decodeRosterCode} from './rosterCode'

// Используем кодировку ростеров; префикс отдельно обозначает приложение и тип «игрок».
export const encodePlayerCode = ({tgId, vkId}) => {
    const network = tgId ? 'tg' : 'vk'
    const id = tgId || vkId
    return id ? encodeRosterCode(`${network}:${id}`).replace(/^AOS-/, 'AOS-PLAYER-') : ''
}

export const decodePlayerCode = text => {
    const match = (text || '').trim().match(/^(AOS|40K)[-\s]+PLAYER[-\s]+(.+)$/i)
    if (!match) return null
    const identity = decodeRosterCode(`AOS-${match[2]}`)
    const account = identity?.match(/^(tg|vk):([1-9]\d*)$/)
    if (!account) return null
    return {app: match[1].toUpperCase(), [account[1] === 'tg' ? 'tgId' : 'vkId']: account[2]}
}

export const fetchPlayerByCode = async code => {
    const decoded = decodePlayerCode(code)
    if (!decoded) throw new Error('Paste a valid player code.')
    const params = decoded.tgId ? {tgId: decoded.tgId} : {vkId: decoded.vkId}
    const response = await fetch(`${Constants.domain}/users/user?${new URLSearchParams(params)}`)
    if (!response.ok) throw new Error('Could not load the player. Please try again.')
    const data = await response.json()
    if (!data.exists) throw new Error('This player is not registered in the app.')
    return data.user
}
