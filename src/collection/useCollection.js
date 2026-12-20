import {useMemo, useSyncExternalStore} from 'react'
import {createCatalog} from './catalog'
import {collectionSnapshot, parseCollection, subscribeCollection} from './storage'

const db = require('../utilities/db')

export default function useCollection() {
    const catalog = useMemo(() => createCatalog(db.data), [])
    const raw = useSyncExternalStore(subscribeCollection, collectionSnapshot)
    const rows = useMemo(() => {
        try {
            return raw === null ? {} : parseCollection(raw, catalog)
        } catch {
            return null
        }
    }, [catalog, raw])
    return {catalog, rows}
}
