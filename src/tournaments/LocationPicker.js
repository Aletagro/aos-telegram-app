import React, {useCallback, useEffect, useRef, useState} from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import Modal from '../components/Modal'
import Button from '../components/Button'
import TextField from '../components/TextField'
import {mapApiKey, queryPlaces, placeLocation, locationName} from './geoapify'
import Styles from './LocationPicker.module.css'

const hasPoint = value => Number.isFinite(value.latitude) && Number.isFinite(value.longitude)
const pin = L.divIcon({className: Styles.pin, html: '<span></span>', iconSize: [28, 36], iconAnchor: [14, 34]})

const LocationPicker = ({location, onSave, onClose}) => {
    const [selected, setSelected] = useState({...location, name: location.name || locationName(location)})
    const [query, setQuery] = useState([location.address, location.city, location.country].filter(Boolean).join(', '))
    const [results, setResults] = useState([])
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const [mapContainer, setMapContainer] = useState(null)
    const map = useRef(null)
    const marker = useRef(null)
    const request = useRef(null)
    const generation = useRef(0)
    const initial = useRef(location)
    const active = useRef(true)
    const cancelRequest = () => {
        generation.current += 1
        request.current?.abort()
    }
    const reverse = useCallback(async point => {
        generation.current += 1
        const version = generation.current
        request.current?.abort()
        const controller = new AbortController()
        request.current = controller
        const latitude = Math.max(-85, Math.min(85, point.lat))
        const longitude = ((point.lng + 180) % 360 + 360) % 360 - 180
        setSelected(current => ({...current, latitude, longitude, country: '', city: '', address: ''}))
        setResults([])
        setQuery('')
        setBusy(true)
        setError('')
        try {
            const places = await queryPlaces('reverse', {lat: latitude, lon: longitude, limit: 1}, controller.signal)
            if (!active.current || version !== generation.current) return
            if (places[0]) {
                const address = placeLocation(places[0])
                setSelected(current => ({...current, ...address, latitude, longitude, name: locationName(address)}))
                setQuery(places[0].formatted || locationName(address))
            }
            else setError('No address found here. You can enter the address in the tournament form.')
        } catch (failure) {
            if (active.current && version === generation.current && failure.name !== 'AbortError') setError('Could not find the address. You can enter it in the tournament form.')
        } finally {
            if (active.current && version === generation.current) setBusy(false)
        }
    }, [])
    useEffect(() => {
        active.current = true
        if (!mapApiKey || !mapContainer) return () => {active.current = false}
        const origin = initial.current
        const instance = L.map(mapContainer, {scrollWheelZoom: false, maxBounds: [[-85, -180], [85, 180]], maxBoundsViscosity: 1})
            .setView(hasPoint(origin) ? [origin.latitude, origin.longitude] : [20, 0], hasPoint(origin) ? 16 : 2)
        map.current = instance
        L.tileLayer(`https://maps.geoapify.com/v1/tile/osm-carto/{z}/{x}/{y}.png?apiKey=${encodeURIComponent(mapApiKey)}`, {
            maxZoom: 20, noWrap: true,
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors | Powered by <a href="https://www.geoapify.com/" target="_blank" rel="noopener noreferrer">Geoapify</a>',
        }).on('tileerror', () => {if (active.current) setError('The map could not load. Try again or enter the address manually.')}).addTo(instance)
        instance.on('click', event => reverse(event.latlng))
        const observer = new ResizeObserver(() => instance.invalidateSize())
        observer.observe(mapContainer)
        return () => {
            active.current = false
            generation.current += 1
            request.current?.abort()
            observer.disconnect()
            instance.remove()
            map.current = null
            marker.current = null
        }
    }, [reverse, mapContainer])
    useEffect(() => {
        if (!map.current || !hasPoint(selected)) return
        const point = [selected.latitude, selected.longitude]
        if (!marker.current) marker.current = L.marker(point, {icon: pin, draggable: true})
            .on('dragend', event => reverse(event.target.getLatLng())).addTo(map.current)
        else marker.current.setLatLng(point)
    }, [selected, reverse])
    const search = async () => {
        if (!query.trim() || !mapApiKey) return
        cancelRequest()
        const version = generation.current
        const controller = new AbortController()
        request.current = controller
        setBusy(true)
        setError('')
        setResults([])
        try {
            const places = await queryPlaces('search', {text: query.trim(), limit: 5}, controller.signal)
            if (!active.current || version !== generation.current) return
            setResults(places)
            if (!places.length) setError('No matching locations found. Try a more specific address.')
        } catch (failure) {
            if (active.current && version === generation.current && failure.name !== 'AbortError') setError('Address search is unavailable. Please try again.')
        } finally {if (active.current && version === generation.current) setBusy(false)}
    }
    const choose = place => {
        cancelRequest()
        setBusy(false)
        setError('')
        const address = placeLocation(place)
        setSelected(current => ({...current, ...address, name: locationName(address)}))
        setQuery(place.formatted || '')
        setResults([])
        map.current?.setView([place.lat, place.lon], 16)
    }
    const content = () => <div className={Styles.content}>
        {mapApiKey ? <>
            <form className={Styles.search} onSubmit={event => {event.preventDefault(); search()}}>
                <TextField label='Search address' value={query} onChange={event => {cancelRequest(); setBusy(false); setResults([]); setQuery(event.target.value)}}/>
                <Button size='sm' type='secondary' disabled={busy || !query.trim()} onClick={search}>{busy ? 'Searching…' : 'Search'}</Button>
            </form>
            {results.length ? <div className={Styles.results}>{results.map((place, index) => <button type='button' key={place.place_id || index} onClick={() => choose(place)}>{place.formatted}</button>)}</div> : null}
            <div ref={setMapContainer} className={Styles.map} aria-label='Tournament location map'/>
            <p className={Styles.hint}>Tap the map or drag the pin to choose the exact location.</p>
        </> : <p className={Styles.hint}>The map is currently unavailable. You can enter the address manually.</p>}
        {error ? <p role='alert' className={Styles.error}>{error}</p> : null}
        <div className={Styles.actions}>
            <Button type='secondary' onClick={onClose}>Cancel</Button>
            <Button disabled={busy || (Boolean(mapApiKey) && !hasPoint(selected))} onClick={() => onSave(selected)}>Save location</Button>
        </div>
    </div>
    return <Modal visible onClose={onClose} Content={content}/>
}
export default LocationPicker
