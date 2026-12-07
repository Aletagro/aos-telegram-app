import React, {useRef, useState} from 'react'
import imageCompression from 'browser-image-compression'
import take from 'lodash/take'
import PhotoGallery from './PhotoGallery'
import Styles from './styles/PhotoUploader.module.css'

// Сжатие и последовательная загрузка — как в турнирном приложении.
// Передача файла отделена от интерфейса, чтобы подключить новый API.
const PhotoUploader = ({photos = [], onUpload, onDelete, maxFiles = 3, disabled = false}) => {
    const input = useRef(null)
    const [busy, setBusy] = useState(false)
    const [status, setStatus] = useState('')
    const [error, setError] = useState('')
    const upload = async event => {
        const files = take(Array.from(event.target.files), maxFiles - photos.length)
        event.target.value = ''
        if (!files.length) return
        setBusy(true)
        setError('')
        try {
            // Последовательность важна: каждый ответ содержит весь обновлённый список фотографий.
            for (let index = 0; index < files.length; index++) {
                setStatus(`Preparing photo ${index + 1} / ${files.length}…`)
                // TODO: при подключении реального API поднять maxSizeMB до 3 МБ.
                const file = await imageCompression(files[index], {maxSizeMB: 0.35, maxWidthOrHeight: 1200, useWebWorker: true, fileType: 'image/jpeg'})
                setStatus(`Uploading photo ${index + 1} / ${files.length}…`)
                await onUpload(file)
            }
        } catch (err) {
            setError(err.message || 'Could not upload the photos. Please try again.')
        } finally {
            setBusy(false)
            setStatus('')
        }
    }
    const remove = async index => {
        setBusy(true)
        setError('')
        try {await onDelete(index)} catch (err) {setError(err.message)} finally {setBusy(false)}
    }
    return <div className={Styles.wrapper}>
        <PhotoGallery photos={photos} onDelete={!disabled ? remove : undefined} busy={busy}
            onAdd={!disabled && photos.length < maxFiles ? () => input.current.click() : undefined}/>
        <input hidden type='file' accept='image/*' multiple ref={input} onChange={upload} disabled={disabled || busy}/>
        {!disabled && !photos.length ? <button className={Styles.upload} type='button' disabled={busy} onClick={() => input.current.click()}>
            <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.6' strokeLinecap='round' strokeLinejoin='round' aria-hidden='true'><rect x='3' y='3' width='18' height='18' rx='3'/><circle cx='8' cy='8' r='1.5'/><path d='m3 17 5-5 4 4 4-5 5 6'/></svg>
            <strong>{photos.length ? 'Add army photos' : 'Upload army photos'}</strong>
            <span>Camera or gallery · up to {maxFiles} photos</span>
        </button> : null}
        {busy ? <p role='status' className={Styles.hint}>{status || 'Saving…'}</p> : null}
        {error ? <p role='alert' className={Styles.error}>{error}</p> : null}
    </div>
}
export default PhotoUploader
