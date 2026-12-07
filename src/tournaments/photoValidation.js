import {isOrganizer, STATUS} from './model'
import {ownsRoster, canSubmitRoster, rosterSettings} from './rosterPolicy'

export const PHOTO_LIMIT = 3
export const canViewValidationPhotos = (tournament, player, userId) => Boolean(rosterSettings(tournament).photoValidation &&
    (isOrganizer(tournament, userId) || ownsRoster(tournament, player, userId)))
export const canUploadValidationPhotos = (tournament, player, userId) => canViewValidationPhotos(tournament, player, userId) &&
    canSubmitRoster(tournament, player, userId)
export const canReviewValidationPhotos = (tournament, userId) => Boolean(rosterSettings(tournament).photoValidation &&
    tournament.status !== STATUS.DRAFT && isOrganizer(tournament, userId))
export const photoValidationStatus = player => player.paint_checked ? 'Accepted' : player.validation_photo_path?.length ? 'Awaiting review' : 'No photos'
