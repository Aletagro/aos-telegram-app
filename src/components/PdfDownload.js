import React, {useState} from 'react'
import {toast} from 'react-toastify'
import Constants from '../Constants'
import Modal from './Modal'
import {ModalActions, ModalButton} from './ModalActions'
import {canShareFile, shareFile, saveFile} from '../utilities/shareFile'

const PdfDownload = ({buildFile, disabled, id, description, label, className, toastOptions = Constants.toastParams}) => {
    const [building, setBuilding] = useState(false)
    const [ready, setReady] = useState(null)

    const download = async () => {
        setBuilding(true)
        try {
            const {blob, fileName} = await buildFile()
            const file = new File([blob], fileName, {type: 'application/pdf'})
            if (canShareFile(file)) {
                // На телефоне системному сохранению нужен новый клик после подготовки файла.
                setReady({blob, file, fileName})
            } else {
                saveFile(blob, fileName)
            }
        } catch (error) {
            console.error(error)
            toast.error('Could not create the PDF. Please try again.', toastOptions)
        } finally {
            setBuilding(false)
        }
    }

    const share = async () => {
        const status = await shareFile(ready.file, {title: ready.fileName})
        if (status === 'shared') setReady(null)
        if (status !== 'shared' && status !== 'cancelled') {
            toast.error('Could not share the PDF. Please try again or download it.', toastOptions)
        }
    }

    return <>
        <button id={id} className={className} type='button' disabled={building || disabled} aria-label={building ? 'Preparing PDF' : label || 'Download PDF'} title='Download PDF' aria-busy={building} onClick={download}>
            {label ? (building ? 'Preparing PDF…' : label) : <svg width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='#fff' strokeWidth='1.8' strokeLinecap='round' strokeLinejoin='round' aria-hidden='true'>
                <path d='M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5'/>
            </svg>}
        </button>
        {ready ? <Modal visible title='PDF is ready' onClose={() => setReady(null)} Content={() => <>
            <p>{description}</p>
            <ModalActions>
                <ModalButton type='primary' onClick={share}>Save or share</ModalButton>
                <ModalButton onClick={() => saveFile(ready.blob, ready.fileName)}>Download PDF</ModalButton>
            </ModalActions>
        </>}/> : null}
    </>
}

export default PdfDownload
