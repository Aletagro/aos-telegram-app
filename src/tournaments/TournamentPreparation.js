import React, {useEffect, useMemo, useState} from 'react'
import {useNavigate} from 'react-router-dom'
import map from 'lodash/map'
import filter from 'lodash/filter'
import find from 'lodash/find'
import {useTab} from '../navigation/TabContext'
import Button from '../components/Button'
import Section from '../components/Section'
import Modal from '../components/Modal'
import {ModalActions, ModalButton} from '../components/ModalActions'
import {MOCK_USER_ID} from './mockData'
import {FORMAT, isOrganizer} from './model'
import {getTournament, approveTournamentPreparation} from './repository'
import {participantName} from './participantUtils'
import {canPrepareTournament, tournamentPreparation} from './preparation'
import Styles from './TournamentPreparation.module.css'

const TournamentPreparation = ({tournament: initial}) => {
    const [tournament, setTournament] = useState(initial)
    const [pendingKey, setPendingKey] = useState(null)
    const [error, setError] = useState('')
    const {active} = useTab()
    const navigate = useNavigate()
    useEffect(() => {
        if (active && initial) setTournament(getTournament(initial.id))
    }, [active, initial])
    const report = useMemo(() => tournament && isOrganizer(tournament, MOCK_USER_ID) && canPrepareTournament(tournament)
        ? tournamentPreparation(tournament) : null, [tournament])
    if (!tournament || !isOrganizer(tournament, MOCK_USER_ID)) return <div className='Chapter'>Only organizers can review tournament preparation.</div>
    if (!canPrepareTournament(tournament)) return <div className='Chapter'>Preparation is only available before the first round starts.</div>
    const solo = tournament.format === FORMAT.SOLO
    const entryName = entry => solo
        ? participantName(find(tournament.players, player => entry.playerIds.includes(player.id)))
        : entry.name
    const openIssue = issue => {
        const entry = find(tournament.entries, {id: issue.entryId})
        const player = find(tournament.players, {id: issue.playerId})
        navigate(`/tournaments/${issue.screen}`, {state: {
            title: player ? participantName(player) : entry ? entryName(entry) : issue.screen === 'challenges' ? 'First-round challenges' : issue.screen === 'organizer' ? 'Organizer dashboard' : 'Players',
            tournamentId: tournament.id, entryId: issue.entryId, playerId: issue.playerId
        }})
    }
    const proceed = () => {
        setError('')
        if (report.approved) {
            navigate('/tournaments/pairings', {state: {title: 'Round 1 pairings', tournamentId: tournament.id}})
        } else setPendingKey(report.reviewKey)
    }
    const confirm = () => {
        try {
            setTournament(approveTournamentPreparation(tournament.id, pendingKey))
            setPendingKey(null)
            setError('')
        } catch (err) {
            setTournament(getTournament(tournament.id))
            setPendingKey(null)
            setError(err.message)
        }
    }
    const renderIssues = issues => <div className={Styles.issues}>
        {map(issues, (issue, index) => {
            const player = find(tournament.players, {id: issue.playerId})
            return <button key={`${issue.code}-${issue.playerId || ''}-${index}`} type='button' className={Styles.issue} onClick={() => openIssue(issue)}>
                <span className={`${Styles.mark} ${issue.severity === 'error' ? Styles.errorMark : Styles.warningMark}`} aria-label={issue.severity}>!</span>
                <span className={Styles.issueBody}>
                    {!solo && player ? <strong>{participantName(player)}</strong> : null}
                    <span>{issue.message}</span>
                </span>
                <span className={Styles.chevron} aria-hidden='true'/>
            </button>
        })}
    </div>
    const globalIssues = filter(report.issues, issue => !issue.entryId)
    const title = report.approved ? report.issues.length ? 'Approved with issues' : 'Preparation approved'
        : report.issues.length ? 'Preparation needs review' : 'Ready for the first round'
    return <div id='column' className={`Chapter ${Styles.page}`}>
        <div className={`${Styles.summary} ${report.issues.length ? Styles.attention : Styles.success}`} role='status'>
            <h2>{title}</h2>
            <p>{report.entries.length} entrants · {report.players.length} players checked</p>
            {report.issues.length ? <p>{report.errors.length} errors · {report.warnings.length} warnings</p> : <p>No issues found.</p>}
        </div>
        <p className={Styles.hint}>{report.approved
            ? 'The organizer has approved preparation. Any remaining issues are listed below.'
            : 'Review the issues below. You can approve preparation even if some issues remain.'}</p>
        {error ? <p className={Styles.error} role='alert'>{error}</p> : null}
        {globalIssues.length ? <Section title='Tournament'>{renderIssues(globalIssues)}</Section> : null}
        {map(report.entries, entry => {
            const issues = filter(report.issues, {entryId: entry.id})
            return issues.length ? <Section key={entry.id} title={entryName(entry)}>{renderIssues(issues)}</Section> : null
        })}
        <div className={Styles.bottomBar}>
            <span className={Styles.bottomHint}>{report.approved ? 'Preparation approved' : `${report.issues.length} issues to review`}</span>
            <Button className={Styles.finish} onClick={proceed}>{report.approved ? 'Prepare pairings' : 'Finish preparation'}</Button>
        </div>
        {pendingKey ? <Modal visible title={report.issues.length ? 'Approve preparation with issues?' : 'Finish preparation?'} onClose={() => setPendingKey(null)} Content={() => <>
            <p>Registration, army list submissions and first-round challenges will close.</p>
            {report.issues.length ? <p>{report.errors.length} errors and {report.warnings.length} warnings were found. By confirming, you allow the tournament to proceed despite any remaining issues.</p> : null}
            <p>This prepares the tournament for pairings. The first round will not start yet.</p>
            <ModalActions><ModalButton onClick={() => setPendingKey(null)}>Keep preparing</ModalButton><ModalButton type='primary' onClick={confirm}>{report.issues.length ? 'Approve with issues' : 'Confirm'}</ModalButton></ModalActions>
        </>}/> : null}
    </div>
}

export default TournamentPreparation
