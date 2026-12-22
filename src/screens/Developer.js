import {sendPersonalMessage, sendBroadcast} from '../utilities/messages'
import React, {useState} from 'react'
import {ToastContainer, toast} from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'
import Button from '../components/Button'
import Modal from '../components/Modal'
import {ModalActions, ModalButton} from '../components/ModalActions'
import {main} from '../utilities/appState'
import Tile from '../components/Tile'
import Constants from '../Constants'

import size from 'lodash/size'

import Styles from './styles/Developer.module.css'

const tg = window.Telegram?.WebApp
const href = window.location?.href
const urlParams = new URLSearchParams(href.split('?')[1])
const vkId = urlParams.get('vk_user_id')

const DEFAULT_USER_ID = '5'
// Лимит одного сообщения в Telegram
const MESSAGE_LIMIT = 4096

const Developer = () => {
    const isOwner = main.tgId === Constants.myTgId || Number(main.vkId) === Constants.myVkId
    const [userId, setUserId] = useState(DEFAULT_USER_ID)
    const [message, setMessage] = useState('')
    const [isSending, setIsSending] = useState(false)
    const [isConfirmVisible, setIsConfirmVisible] = useState(false)

    const isEmpty = !message.trim()
    const isTooLong = size(message) > MESSAGE_LIMIT

    const send = async everyone => {
        if (!isOwner || isSending || isEmpty || isTooLong) return
        setIsConfirmVisible(false)
        setIsSending(true)
        const error = everyone ? await sendBroadcast(message) : await sendPersonalMessage(userId, message)
        setIsSending(false)
        if (error) toast.error(error, Constants.toastParams)
        else toast.success('Sent', Constants.toastParams)
    }

    const handleCloseConfirm = () => setIsConfirmVisible(false)

    const renderConfirmContent = () => <>
        <p className={Styles.preview}>{message}</p>
        <ModalActions>
            <ModalButton onClick={handleCloseConfirm}>Cancel</ModalButton>
            <ModalButton type='danger' onClick={() => send(true)}>Send to everyone</ModalButton>
        </ModalActions>
    </>

    return <div id='column' className='Chapter'>
        {isOwner ? <>
        <h4 className={Styles.title}>Messages</h4>
        <label className={Styles.label}>
            User id (from our database)
            <input className={Styles.input} inputMode='numeric' value={userId} onChange={(e) => setUserId(e.target.value.replace(/\D/g, ''))} />
        </label>
        <label className={Styles.label}>
            Message
            <textarea className={Styles.textarea} rows={10} value={message} onChange={(e) => setMessage(e.target.value)} />
        </label>
        <p className={`${Styles.counter} ${isTooLong ? Styles.counterOver : ''}`}>{size(message)} / {MESSAGE_LIMIT}</p>
        <div className={Styles.actions}>
            <Button className={Styles.action} disabled={isEmpty || isTooLong || !userId || isSending} onClick={() => send(false)}>Send to user</Button>
            <Button className={Styles.action} type='danger' disabled={isEmpty || isTooLong || isSending} onClick={() => setIsConfirmVisible(true)}>Send to everyone</Button>
        </div>
        </> : null}
        <details className={Styles.debug} open={!isOwner}>
            <summary>Debug info</summary>
            <p>initData: {tg?.initData}</p>
            <p>initDataUnsafe: {JSON.stringify(tg?.initDataUnsafe)}</p>
            <p>platform: {tg?.platform}</p>
            <p>version: {tg?.version}</p>
            <p>viewportHeight: {tg?.viewportHeight}</p>
            <p>location: {JSON.stringify(window?.location)}</p>
            <p>vkHref: {JSON.stringify(window?.location?.href)}</p>
            <p>vkId: {vkId}</p>
            <p>main vkId: {main.vkId}</p>
        </details>
        {isOwner ? <div className={Styles.dev}><Tile compact title='Link Accounts' text='Telegram and VK in one account' navigateTo='linkAccounts' /></div> : null}
        <Modal
            visible={isConfirmVisible}
            title='Send to all users?'
            Content={renderConfirmContent}
            onClose={handleCloseConfirm}
        />
        <ToastContainer />
    </div>
}

export default Developer
