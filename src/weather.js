const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search'
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast'
const REVERSE_GEOCODING_URL = 'https://nominatim.openstreetmap.org/reverse'

const conditions = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Rime fog',
  51: 'Light drizzle',
  53: 'Drizzle',
  55: 'Dense drizzle',
  56: 'Freezing drizzle',
  57: 'Dense freezing drizzle',
  61: 'Light rain',
  63: 'Rain',
  65: 'Heavy rain',
  66: 'Freezing rain',
  67: 'Heavy freezing rain',
  71: 'Light snow',
  73: 'Snow',
  75: 'Heavy snow',
  77: 'Snow grains',
  80: 'Light rain showers',
  81: 'Rain showers',
  82: 'Violent rain showers',
  85: 'Light snow showers',
  86: 'Heavy snow showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm with hail',
  99: 'Thunderstorm with heavy hail',
}

const rainCodes = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99])

async function getJson(url, service) {
  let response
  try {
    response = await fetch(url)
  } catch {
    throw new Error(`${service} could not be reached. Check your connection, try again, or choose weather manually.`)
  }
  if (!response.ok) throw new Error(`${service} is unavailable right now. Try again or choose weather manually.`)
  return response.json()
}

export function describeWeatherCode(code) {
  return conditions[code] || 'Weather conditions unavailable'
}

export function getWeatherRecommendationLabel(weather) {
  if (rainCodes.has(weather.weatherCode) || weather.precipitationMm >= 0.1) return 'Rainy'
  if (weather.windKmh >= 30) return 'Windy'
  if (weather.temperatureC <= 12) return 'Cool'
  if (weather.temperatureC >= 24) return 'Warm'
  return 'Mild'
}

function formatLocation(parts) {
  return [...new Set(parts.filter(Boolean).map((part) => part.trim()))].join(', ')
}

export async function searchCities(query) {
  const url = new URL(GEOCODING_URL)
  url.search = new URLSearchParams({ name: query, count: '5', language: 'en', format: 'json' }).toString()
  const data = await getJson(url, 'City search')
  return (data.results || []).map((city) => ({
    id: city.id,
    name: city.name,
    label: formatLocation([city.name, city.admin1, city.country]),
    latitude: city.latitude,
    longitude: city.longitude,
  }))
}

export async function fetchCurrentWeather(latitude, longitude) {
  const url = new URL(FORECAST_URL)
  url.search = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: 'temperature_2m,precipitation,weather_code,wind_speed_10m',
    timezone: 'auto',
  }).toString()
  const data = await getJson(url, 'Live weather')
  const current = data.current
  if (!current
    || !Number.isFinite(current.temperature_2m)
    || !Number.isFinite(current.precipitation)
    || !Number.isFinite(current.weather_code)
    || !Number.isFinite(current.wind_speed_10m)) {
    throw new Error('Live weather data was incomplete. Try again or choose weather manually.')
  }
  return {
    temperatureC: current.temperature_2m,
    precipitationMm: current.precipitation,
    weatherCode: current.weather_code,
    windKmh: current.wind_speed_10m,
  }
}

export async function getCityFromCoordinates(latitude, longitude) {
  const url = new URL(REVERSE_GEOCODING_URL)
  url.search = new URLSearchParams({
    format: 'jsonv2',
    lat: String(latitude),
    lon: String(longitude),
    zoom: '10',
    addressdetails: '1',
  }).toString()
  const data = await getJson(url, 'City lookup')
  const address = data.address || {}
  const city = address.city || address.town || address.village || address.municipality || address.suburb
  if (!city) return null
  return formatLocation([city, address.state, address.country])
}
