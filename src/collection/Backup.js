import React, {useRef, useState} from 'react'
import {sortBy} from 'lodash'
import {canShareFile, shareFile, saveFile} from '../utilities/shareFile'
import {t} from '../utilities/i18n'
import Modal from '../components/Modal'
import Button from '../components/Button'
import {parseCollection, serialize, total} from './storage'
import styles from './Collection.module.css'

function csvCell(value) {
    return '"' + value.replace(/^(\s*[=+@-])/, "'$1").replace(/"/g, '""') + '"'
}

export function spreadsheet(rows, catalog) {
    const entries = Object.entries(rows).map(([key, row]) => {
        const ids = catalog.byName[key]?.armies || []
        const armies = catalog.sections.filter(section => ids.includes(section.id)).map(section => section.name)
        return {army: armies.join(' / '), row}
    })
    const lines = sortBy(entries, [entry => !entry.army, 'army', 'row.name']).map(({army, row}) =>
        [csvCell(army || 'Other'), csvCell(row.name), row.owned, row.assembled, row.painted, row.wishlist].join(','))
    return '\uFEFF' + ['Army,Model,Owned,Assembled,Painted,Wishlist', ...lines].join('\r\n')
}

async function shareOrSave(file) {
    const result = await shareFile(file)
    if (!['shared', 'cancelled'].includes(result)) saveFile(file, file.name)
}

export default function Backup({rows, catalog, close, restore}) {
    const csv = React.useMemo(() => rows && new File([spreadsheet(rows, catalog)], 'AoS-Collection.csv', {type: 'text/csv'}), [rows, catalog])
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
            {csv && <>
                <h4>CSV (Excel)</h4>
                <div className={styles.actions}>
                    <Button type="secondary" onClick={() => saveFile(csv, csv.name)}>{t('Download')}</Button>
                    {canShareFile(csv) && <Button onClick={() => shareOrSave(csv)}>{t('Share')}</Button>}
                </div>
            </>}
            <h4>JSON</h4>
            {rows && <Button type="secondary" onClick={() => shareOrSave(new File([serialize(rows)], 'AoS-Collection.json', {type: 'application/json'}))}>{t('Save backup')}</Button>}
            <input hidden ref={fileRef} type="file" accept=".json,application/json" onChange={read}/>
            <Button type="soft" onClick={() => fileRef.current.click()}>{t('Restore backup')}</Button>
            {invalid && <p role="alert">{t('Invalid backup')}</p>}
            {pending && <>
                <span>{t('Owned')} · {total(pending, 'owned')} — {t('Wishlist')} · {total(pending, 'wishlist')}</span>
                <Button type="danger" onClick={() => restore(pending)}>{t('Replace collection')}</Button>
            </>}
        </div>
    }/>
}
