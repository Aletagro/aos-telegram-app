import Constants from '../Constants'
import {main} from '../utilities/appState'
import {collectionData, collectionSnapshot, parseCollection, storageKey, storeCollection} from './storage'
import {armyPoints, getCatalog} from './catalog'

const db = require('../utilities/db')
let session

function pointsFor(data) {
    const catalog = getCatalog(db.data)
    return armyPoints(catalog.models, parseCollection(data, catalog))
}

function packCollection(raw) {
    const data = collectionData(raw)
    const {version, updatedAt, models} = data
    return {version, updatedAt, totalPoints: pointsFor(data), models: models.map(({id, name, owned, assembled, painted, wishlist}) => ({
        id, name, o: owned || undefined, a: assembled || undefined,
        p: painted || undefined, w: wishlist || undefined
    }))}
}

function unpackCollection(raw) {
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw
    // Ранее отправленные записи с полными ключами уже в локальном формате.
    const models = data.models.map(item => 'owned' in item ? item : {
        id: item.id, name: item.name, owned: item.o ?? 0, assembled: item.a ?? 0,
        painted: item.p ?? 0, wishlist: item.w ?? 0
    })
    return collectionData({...data, models})
}

async function upload(current, raw, keepalive) {
    try {
        const value = JSON.stringify(packCollection(raw))
        const params = new URLSearchParams({id: current.id})
        const body = JSON.stringify({collections: value})
        const response = await fetch(`${Constants.domain}/users/collections?${params}`, {
            method: 'PUT',
            headers: {'Content-Type': 'application/json'},
            body,
            // Для больших коллекций обычный PUT: у keepalive лимит 64 КиБ.
            keepalive: keepalive && new Blob([body]).size <= 64 * 1024
        })
        // Повтор той же коллекции при сворачивании не исправит ошибку валидации.
        if (response.status === 422) current.rejected = raw
        if (!response.ok) throw new Error(`Collection sync failed: ${response.status}`)
        current.saved = raw
        if (main.user?.id === current.id) main.user.collections_aos = value
    } catch (error) {
        console.warn('Collection kept locally', error)
    }
}

function compareCollections(local, remote) {
    if (!local) return remote ? -1 : 0
    if (!remote) return 1
    return local.version - remote.version || Date.parse(local.updatedAt) - Date.parse(remote.updatedAt)
}

export function syncCollection(user) {
    if (!user?.id || user.collections_aos === undefined) return
    const key = storageKey()
    // Профиль обновляется и при возврате в приложение. Сверяем коллекции только при входе.
    if (session?.key === key && session.id === user.id) return
    const raw = collectionSnapshot()
    if (raw === undefined) return
    try {
        const remote = user.collections_aos === null ? null : unpackCollection(user.collections_aos)
        let local
        try {
            local = raw === null ? null : collectionData(raw)
        } catch (error) {
            if (!remote) throw error
            // Only a validated server copy can recover unreadable local data.
            local = null
        }
        const difference = compareCollections(local, remote)
        if (difference < 0) storeCollection(JSON.stringify(remote))
        // Refresh old estimates after a points update without changing the collection revision.
        const uploadNeeded = difference > 0 || (remote && remote.totalPoints !== pointsFor(remote))
        session = {id: user.id, key, saved: uploadNeeded ? null : collectionSnapshot()}
        if (uploadNeeded) return saveChanges(false)
    } catch (error) {
        console.warn('Collection sync skipped', error)
    }
}

export function flushCollection() {
    return saveChanges(true)
}

async function saveChanges(keepalive) {
    const current = session
    if (!current || current.key !== storageKey() || current.id !== main.user?.id) return
    // При закрытии могут сработать оба события. Ждём уже начатую запись.
    const raw = collectionSnapshot()
    if (!raw || raw === current.saved || raw === current.rejected) return
    if (current.pending) {
        if (current.pending.raw === raw) return current.pending.request
        await current.pending.request
        if (session === current) return saveChanges(keepalive)
        return
    }
    const request = upload(current, raw, keepalive).finally(() => {current.pending = null})
    current.pending = {raw, request}
    return request
}

export function watchCollectionExit() {
    const hide = () => {
        if (document.visibilityState === 'hidden') flushCollection()
    }
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('pagehide', flushCollection)
    return () => {
        document.removeEventListener('visibilitychange', hide)
        window.removeEventListener('pagehide', flushCollection)
    }
}
