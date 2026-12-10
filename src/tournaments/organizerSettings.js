import filter from 'lodash/filter'
import some from 'lodash/some'
import uniqBy from 'lodash/uniqBy'
import {STATUS} from './model'

export const organizerControls = tournament => {
    const beforeRound = !Number(tournament.round)
    const editable = [STATUS.REGISTRATION, STATUS.RUNNING].includes(tournament.status)
    return [
        {field: 'isRegOpen', label: 'Registration open', hint: beforeRound ? 'Players can register for the tournament.' : 'Registration is closed after round 1 begins.',
            group: 'registration', checked: editable && beforeRound && tournament.isRegOpen !== false, disabled: !editable || !beforeRound},
        {field: 'rostersBeingAccepted', label: 'Accept army lists', hint: 'Players and captains can submit or update army lists.',
            group: 'registration', checked: Boolean(tournament.rostersBeingAccepted), disabled: !editable},
        ...(tournament.settings?.challenges ? [{field: 'isChallengesOpen', label: 'Challenges open', hint: beforeRound ? 'Players and captains can send and respond to first-round challenges.' : 'Challenges are closed after round 1 begins.',
            group: 'registration', checked: editable && beforeRound && tournament.isChallengesOpen !== false, disabled: !editable || !beforeRound}] : []),
        {field: 'isPlayersListShow', label: 'Players visible to everyone', hint: 'Organizers can always view the player list.',
            group: 'visibility', checked: tournament.status === STATUS.FINISHED || tournament.isPlayersListShow !== false, disabled: !editable},
        {field: 'isRostersShow', label: 'Army lists visible to everyone', hint: 'Players and captains can always view their own army lists.',
            group: 'visibility', checked: tournament.status === STATUS.FINISHED || Boolean(tournament.isRostersShow), disabled: !editable},
        {field: 'isTournamentRulesShow', label: 'Reglament visible to everyone', hint: 'Organizers can always view and download the reglament.',
            group: 'visibility', checked: tournament.status === STATUS.FINISHED || tournament.isTournamentRulesShow !== false, disabled: !editable}
    ]
}

// Общие объявления получают участники с аккаунтами, включая запасных и список ожидания.
export const announcementRecipients = tournament => uniqBy(filter(tournament.players, player =>
    player.userId && player.active !== false && some(tournament.entries, entry =>
        entry.active !== false && entry.playerIds.includes(player.id))), 'userId')
