import countries from '../utilities/countries'

// Публичный ключ браузерного проекта. Ограничения доменов настраиваются у Geoapify.
export const mapApiKey = process.env.REACT_APP_GEOAPIFY_API_KEY || ''
export const queryPlaces = async (path, parameters, signal) => {
    const params = new URLSearchParams({...parameters, format: 'json', lang: 'en', apiKey: mapApiKey})
    const response = await fetch(`https://api.geoapify.com/v1/geocode/${path}?${params}`, {signal})
    if (!response.ok) throw new Error('Location service unavailable')
    const data = await response.json()
    return data.results || []
}
export const placeLocation = place => {
    let country = place.country || ''
    if (place.country_code) {
        const english = new Intl.DisplayNames(['en'], {type: 'region'}).of(place.country_code.toUpperCase())
        country = countries.find(item => item === country || item === english) || country
    }
    return {
        country, city: place.city || place.town || place.village || place.municipality || place.county || '',
        address: place.address_line1 || place.formatted || '', latitude: place.lat, longitude: place.lon,
    }
}

export const locationName = location => [location.city, location.address].filter(Boolean).join(', ')
