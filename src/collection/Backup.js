import React, {useRef, useState} from 'react'
import {sortBy} from 'lodash'
import {shareFile, saveFile} from '../utilities/shareFile'
import {t} from '../utilities/i18n'
import Modal from '../components/Modal'
import Button from '../components/Button'
import {parseCollection, serialize, total} from './storage'
import styles from './Collection.module.css'

export function spreadsheet(rows) {
    const lines = sortBy(Object.values(rows), 'name').map(row => {
        const name = row.name.replace(/^([\s]*[=+@-])/, "'$1").replace(/"/g, '""')
        return ['"' + name + '"', row.owned, row.assembled, row.painted, row.wishlist].join(',')
    })
    return '\uFEFF' + ['Model,Owned,Assembled,Painted,Wishlist', ...lines].join('\r\n')
}

async function download(content, extension, type) {
    const file = new File([content], 'AoS-Collection.' + extension, {type})
    const result = await shareFile(file)
    if (!['shared', 'cancelled'].includes(result)) saveFile(file, file.name)
}

export default function Backup({rows, catalog, close, restore}) {
    const fileRef = useRef(null)
    const [pending, setPending] = useState(null)
    const [invalid, setInvalid] = useState(false)
    const read = async event => {
        const file = event.target.files[0]
        if (!file) return
        event.target.value = ''
        setPending(null)
        try {
            setPending(parseCollection(await file.text(), catalog))
            setInvalid(false)
        } catch {
            setInvalid(true)
        }
    }
    return <Modal visible title={t('Export & backup')} onClose={close} Content={() =>
        <div className={styles.backup}>
            <span className={styles.local}>{t('Saved on this device')}</span>
            {rows && <>
                <Button type="secondary" onClick={() => download(spreadsheet(rows), 'csv', 'text/csv')}>Excel · CSV</Button>
                <Button onClick={() => download(serialize(rows), 'json', 'application/json')}>JSON</Button>
            </>}
            <input hidden ref={fileRef} type="file" accept=".json,application/json" onChange={read}/>
            <Button type="soft" onClick={() => fileRef.current.click()}>{t('Restore backup')} · JSON</Button>
            {invalid && <p role="alert">{t('Invalid backup')}</p>}
            {pending && <>
                <span>{t('Owned')} · {total(pending, 'owned')} — {t('Wishlist')} · {total(pending, 'wishlist')}</span>
                <Button type="danger" onClick={() => restore(pending)}>{t('Replace collection')}</Button>
            </>}
        </div>
    }/>
}
