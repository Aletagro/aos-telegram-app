import {main} from '../utilities/appState'
import Constants from '../Constants'
import {hasTournamentSubscription} from '../utilities/support'
import {getMyTournaments} from './repository'
import {MOCK_USER_ID, mockTournaments} from './mockData'

// До публичного запуска раздел доступен только владельцу по Telegram- или VK-ID.
export const canPreviewTournaments = () =>
    Number(main.tgId) === Constants.myTgId || Number(main.vkId) === Constants.myVkId

// Считаем собственные активные турниры, включая черновики; участие и помощь другим не занимают слот.
export const canCreateTournament = () => hasTournamentSubscription(main.user) ||
    !getMyTournaments().some(item => item.creatorId === MOCK_USER_ID && !mockTournaments.some(demo => demo.id === item.id))
