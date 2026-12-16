import map from 'lodash/map'
import filter from 'lodash/filter'
import {FORMAT, STATUS, isOrganizer, canViewReglament} from './model'
import {myRegistration} from './registration'
import {defaultSettings} from './settings'

// Пока новые разделы не подключены, их пункты видны, но не ведут на пустые экраны.
export const tournamentMenu = (tournament, userId) => {
    const settings = {...defaultSettings(tournament.format, tournament.teamSize || 4), ...tournament.settings}
    const organizer = isOrganizer(tournament, userId)
    const participant = tournament.participantUserIds.includes(userId)
    const draft = tournament.status === STATUS.DRAFT
    const finished = tournament.status === STATUS.FINISHED
    const cancelled = tournament.status === STATUS.CANCELLED
    const open = !draft && !finished && !cancelled
    const round = Number(tournament.round) || 0
    const playing = open && tournament.isRoundActive
    const standingsPublic = finished || tournament.isPlayersListShow !== false
    const rostersPublic = finished || Boolean(tournament.isRostersShow)
    const paired = tournament.format !== FORMAT.SOLO
    const state = {tournamentId: tournament.id}
    const ownRegistration = myRegistration(tournament, userId)
    const ownPlayer = ownRegistration.player
    const playerId = ownPlayer?.id
    const rosterState = {...state, playerId}

    const sections = [
        {title: 'Now', items: [
            {show: participant && (playing || Boolean(tournament.rounds?.[round])), title: 'Your game', hint: `Round ${round}`, primary: true, to: tournament.rounds?.[round] ? 'tournaments/round' : undefined, state: {...state, focusEntryId: ownRegistration.entry?.id}},
            {show: participant && playing, title: 'Call a judge', danger: true},
            {show: participant && open && settings.sportsmanship && round === Number(settings.rounds), title: 'Sportsmanship voting'},
            {show: participant && open && settings.painting && tournament.isPaintVotingOpen, title: 'Painting voting'}
        ]},
        {title: 'Organizer', items: [
            {show: draft && tournament.creatorId === userId, title: 'Edit draft', to: 'tournaments/create/1', state: {...state, title: 'Create Tournament'}},
            {show: organizer && !draft, title: 'Organizer dashboard', to: 'tournaments/organizer', state}
        ]},
        {title: paired ? 'Your team and army' : 'Your army', items: [
            {show: participant && !draft && paired, title: tournament.format === FORMAT.TEAM ? 'Your team' : 'Your pair', to: 'tournaments/registration', state},
            {show: participant && !draft && Boolean(ownPlayer), title: 'Your player card', to: 'tournaments/player', state: rosterState},
            {show: participant && !draft, title: 'Your army list', to: 'tournaments/roster', state: rosterState},
            {show: !draft && settings.photoValidation && (organizer || (participant && open)), title: 'Army photo validation', to: 'tournaments/photo-validation', state},
            {show: !draft && settings.challenges && !round && !cancelled && !finished, title: 'First-round challenges', to: 'tournaments/challenges', state},
            {show: participant && open && settings.painting, title: 'Enter painting competition'}
        ]},
        {title: 'Tournament', items: [
            {show: !draft && !cancelled && round > 0, title: 'Rounds', hint: `${round} / ${settings.rounds}`, to: tournament.rounds?.[1] ? 'tournaments/round' : undefined, state},
            {show: !draft && (organizer || standingsPublic), title: round || finished ? 'Standings' : 'Players', to: 'tournaments/participants', state, hidden: !standingsPublic},
            {show: !draft && Boolean(round || finished) && tournament.format === FORMAT.TEAM && (organizer || standingsPublic), title: 'Individual standings', hidden: !standingsPublic},
            {show: !draft && Boolean(round || finished) && (organizer || standingsPublic), title: finished ? 'Winners' : 'Tournament leaders', hidden: !standingsPublic || (!round && !finished)},
            {show: !draft && (organizer || rostersPublic), title: 'Tournament statistics', hidden: !rostersPublic},
            {show: !draft && (organizer || rostersPublic), title: 'Army lists', to: 'tournaments/rosters', state, hidden: !rostersPublic},
            {show: canViewReglament(tournament, userId), title: 'Reglament', hidden: !finished && tournament.isTournamentRulesShow === false, to: 'tournaments/reglament', state}
        ]}
    ]
    return filter(map(sections, section => ({...section, items: filter(section.items, 'show')})), section => section.items.length)
}

export const tournamentStatusLabel = tournament => {
    if (tournament.status === STATUS.DRAFT) return 'Draft'
    if (tournament.status === STATUS.FINISHED) return 'Tournament finished'
    if (tournament.status === STATUS.CANCELLED) return 'Tournament cancelled'
    if (tournament.round === 1 && tournament.rounds?.[1] && !tournament.rounds[1].startedAt) return 'Round 1 · Pairings published'
    if (tournament.round) return `Round ${tournament.round} · ${tournament.isRoundActive ? 'In progress' : 'Break'}`
    return tournament.isRegOpen === false ? 'Registration closed' : 'Registration open'
}
