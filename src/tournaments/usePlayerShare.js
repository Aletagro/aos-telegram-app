import React, {useRef, useState} from 'react'
import {toast} from 'react-toastify'
import Constants from '../Constants'
import Modal from '../components/Modal'
import {ModalActions, ModalButton} from '../components/ModalActions'
import {canShareFile, shareFile, saveFile} from '../utilities/shareFile'
import {buildShareText, buildShareFileName} from './playerShareText'

// Создание картинки — по механике турнирного приложения. Для системного
// шеринга после долгой подготовки нужен отдельный клик, как при скачивании PDF.
export const usePlayerShare = (card, finished, tournamentName) => {
    const shareRef = useRef(null)
    const [building, setBuilding] = useState(false)
    const [ready, setReady] = useState(null)
    const toastOptions = {...Constants.toastParams, containerId: 'tournament-rosters'}
    const prepare = async () => {
        if (!shareRef.current || building) return
        setBuilding(true)
        try {
            const {default: html2canvas} = await import('html2canvas')
            const canvas = await html2canvas(shareRef.current, {useCORS: true, backgroundColor: '#000', scale: 3})
            const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
            if (!blob) throw new Error('Could not create player card.')
            const fileName = buildShareFileName(card)
            const file = new File([blob], fileName, {type: 'image/png'})
            if (canShareFile(file)) setReady({file, blob, fileName})
            else saveFile(blob, fileName)
        } catch (err) {toast.error('Could not create the player card. Please try again.', toastOptions)}
        finally {setBuilding(false)}
    }
    const share = async () => {
        const status = await shareFile(ready.file, {title: tournamentName, text: buildShareText(card, finished, tournamentName)})
        if (status === 'shared') setReady(null)
        else if (status !== 'cancelled') toast.error('Could not share the card. You can download it instead.', toastOptions)
    }
    const readyModal = ready ? <Modal visible title='Player card is ready' onClose={() => setReady(null)} Content={() => <ModalActions>
        <ModalButton type='primary' onClick={share}>Save or share</ModalButton>
        <ModalButton onClick={() => saveFile(ready.blob, ready.fileName)}>Download image</ModalButton>
    </ModalActions>}/> : null
    return {shareRef, prepare, building, readyModal}
}
