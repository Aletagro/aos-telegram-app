import React, {useState} from 'react'
import {useNavigate} from 'react-router-dom'
import imageCompression from 'browser-image-compression'
import {toast} from 'react-toastify'
import find from 'lodash/find'
import filter from 'lodash/filter'
import map from 'lodash/map'
import Constants from '../Constants'
import {main} from '../utilities/appState'
import Button from '../components/Button'
import PhotoUploader from '../components/PhotoUploader'
import {Group} from '../components/RosterParts'
import {MOCK_USER_ID} from './mockData'
import {FORMAT} from './model'
import {rosterDeadlinePassed} from './rosterPolicy'
import {PHOTO_LIMIT, canViewValidationPhotos, canUploadValidationPhotos, canReviewValidationPhotos, photoValidationStatus} from './photoValidation'
import {addValidationPhoto, deleteValidationPhoto, reviewValidationPhotos} from './repository'
import Styles from './TournamentPhotos.module.css'

const playerName = player => player.userId === MOCK_USER_ID && main.user.firstname
    ? `${main.user.firstname} ${main.user.lastname || ''}`.trim()
    : `${player.name} ${player.surname}`.trim()

export const TournamentPhotoList = ({tournament}) => {
    const navigate = useNavigate()
    const [status, setStatus] = useState('All')
    if (!tournament) return <div id='column' className='Chapter'>Tournament not found</div>
    const players = filter(tournament.players, player => canViewValidationPhotos(tournament, player, MOCK_USER_ID))
    const shown = filter(players, player => status === 'All' || photoValidationStatus(player) === status)
    const renderPlayers = members => <div className={Styles.table}>
        {map(members, player => <button type='button' className={Styles.row} key={player.id} onClick={() => navigate('/tournaments/army-photos', {
            state: {title: playerName(player), tournamentId: tournament.id, playerId: player.id}
        })}>
            <span><strong>{playerName(player)}</strong>{player.city ? <span className={Styles.hint}>{player.city}</span> : null}</span>
            <span className={player.paint_checked ? Styles.accepted : Styles.status}>{photoValidationStatus(player)}<span className={Styles.hint}>{player.validation_photo_path?.length || 0} / {PHOTO_LIMIT} photos</span></span>
        </button>)}
    </div>
    return <div id='column' className='Chapter'>
        <div className={Styles.filters}>
            {map(['All', 'Awaiting review', 'Accepted', 'No photos'], value => <Button key={value} size='sm' type={status === value ? 'primary' : 'secondary'} onClick={() => setStatus(value)}>{value}</Button>)}
        </div>
        {tournament.format === FORMAT.SOLO ? shown.length ? renderPlayers(shown) : null : map(tournament.entries, entry => {
            const members = filter(shown, player => entry.playerIds.includes(player.id))
            return members.length ? <section key={entry.id} className={Styles.team}>
                <h3>{entry.name}</h3>{renderPlayers(members)}
            </section> : null
        })}
        {!shown.length ? <p className={Styles.hint}>No players match this filter.</p> : null}
    </div>
}

export const TournamentPlayerPhotos = ({tournament: initial, playerId, embedded = false, onChange}) => {
    const [tournament, setTournament] = useState(initial)
    const [error, setError] = useState('')
    const player = find(tournament?.players, {id: playerId})
    if (!player || !canViewValidationPhotos(tournament, player, MOCK_USER_ID)) return <div id={embedded ? undefined : 'column'} className={embedded ? undefined : 'Chapter'}>Army photos are not available.</div>
    const editable = canUploadValidationPhotos(tournament, player, MOCK_USER_ID)
    const reviewer = canReviewValidationPhotos(tournament, MOCK_USER_ID)
    const photos = player.validation_photo_path || []
    const update = next => {setTournament(next); onChange?.(next)}
    const upload = async file => {
        const photo = await imageCompression.getDataUrlFromFile(file)
        update(addValidationPhoto(tournament.id, player.id, photo))
    }
    const remove = index => update(deleteValidationPhoto(tournament.id, player.id, index))
    const review = () => {
        setError('')
        try {
            update(reviewValidationPhotos(tournament.id, player.id, !player.paint_checked))
            toast.success(player.paint_checked ? 'Photo acceptance cancelled' : 'Army photos accepted', {...Constants.toastParams, containerId: 'tournament-rosters'})
        } catch (err) {setError(err.message)}
    }
    return <div id={embedded ? undefined : 'column'} className={embedded ? undefined : 'Chapter'}>
        <Group title='Army photo validation' className={Styles.photoGroup}>
            <div className={Styles.content}>
            <p className={player.paint_checked ? Styles.accepted : Styles.status}>{photoValidationStatus(player)}</p>
            <p className={Styles.description}>Upload up to 3 clear photos showing the models, painting and any conversions in your army.</p>
            {editable && rosterDeadlinePassed(tournament) ? <p className={Styles.notice}>The army list deadline has passed. Photo submission is still open.</p> : null}
            {!editable ? <p className={Styles.hint}>Photo submission is closed.</p> : null}
            {!photos.length && !editable ? <p className={Styles.hint}>No army photos have been submitted.</p> : null}
            <PhotoUploader photos={photos} onUpload={upload} onDelete={remove} maxFiles={PHOTO_LIMIT} disabled={!editable}/>
            {reviewer && photos.length ? <Button className={Styles.review} type={player.paint_checked ? 'secondary' : 'primary'} onClick={review}>
                {player.paint_checked ? 'Cancel acceptance' : 'Accept army photos'}
            </Button> : null}
            {error ? <p className={Styles.error} role='alert'>{error}</p> : null}
            </div>
        </Group>
    </div>
}
