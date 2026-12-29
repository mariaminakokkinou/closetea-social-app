export const STYLE_SCORE_WEIGHTS = [
  { key: 'occasion', label: 'Occasion', weight: 25 },
  { key: 'aesthetic', label: 'Aesthetic', weight: 20 },
  { key: 'season', label: 'Season', weight: 15 },
  { key: 'weather', label: 'Weather', weight: 15 },
  { key: 'color', label: 'Color harmony', weight: 15 },
  { key: 'structure', label: 'Outfit balance', weight: 10 },
]
export const OUTFIT_MODEL_FEATURES = ['aesthetic', 'occasion', 'color', 'season', 'weather', 'formality', 'item_compatibility']

const occasionSignals = {
  Everyday: {
    positive: ['tee', 't-shirt', 'sweatshirt', 'hoodie', 'jogger', 'jeans', 'relaxed', 'sneaker', 'sweater', 'knit', 'casual'],
    negative: ['stiletto', 'corset', 'gown', 'evening'],
  },
  'Work or study': {
    positive: ['blazer', 'coat', 'jacket', 'trouser', 'straight', 'shirt', 'cardigan', 'knit', 'boot', 'tailored', 'dress'],
    negative: ['corset', 'stiletto', 'mini', 'beach', 'jogger'],
  },
  Dinner: {
    positive: ['dress', 'blazer', 'tailored', 'heel', 'satin', 'lace', 'draped', 'blouse', 'corset', 'pump'],
    negative: ['jogger', 'hoodie', 'sweatshirt', 'sneaker'],
  },
  'A special event': {
    positive: ['dress', 'blazer', 'satin', 'lace', 'heel', 'gold', 'structured', 'corset', 'draped', 'pump'],
    negative: ['jogger', 'hoodie', 'sweatshirt', 'tee'],
  },
  'A day outside': {
    positive: ['coat', 'jacket', 'boot', 'sneaker', 'hoodie', 'jogger', 'knit', 'sweatshirt', 'relaxed', 'jeans'],
    negative: ['stiletto', 'satin', 'corset'],
  },
}

const aestheticSignals = {
  'Minimal & considered': {
    positive: ['minimal', 'clean', 'straight', 'tailored', 'classic', 'crewneck', 'black', 'white', 'ivory', 'grey', 'gray', 'neutral'],
    negative: ['floral', 'fringe', 'graphic', 'embellished'],
  },
  'Relaxed & easy': {
    positive: ['relaxed', 'easy', 'oversized', 'wide leg', 'hoodie', 'jogger', 'tee', 'sweatshirt', 'soft', 'sneaker'],
    negative: ['stiletto', 'corset', 'structured'],
  },
  'Soft & romantic': {
    positive: ['lace', 'drape', 'soft', 'blouse', 'dress', 'satin', 'ivory', 'pink', 'burgundy', 'floral'],
    negative: ['military', 'cargo', 'graphic'],
  },
  'Playful & expressive': {
    positive: ['pink', 'print', 'floral', 'embroidered', 'fringe', 'gold', 'bright', 'pattern', 'contrast', 'colorful'],
    negative: [],
  },
  'Classic & timeless': {
    positive: ['classic', 'straight', 'tailored', 'blazer', 'coat', 'wool', 'shirt', 'black', 'navy', 'knit', 'boot'],
    negative: ['neon', 'graphic'],
  },
}

const seasonSignals = {
  Spring: {
    positive: ['light', 'blouse', 'dress', 'shirt', 'cardigan', 'jacket', 'sneaker'],
    negative: ['heavy', 'wool', 'puffer', 'thick'],
  },
  Summer: {
    positive: ['sleeveless', 'short sleeve', 'dress', 'halter', 'sandals', 'sandal', 'tee', 'light'],
    negative: ['wool', 'coat', 'hoodie', 'sweatshirt', 'knitwear'],
  },
  Autumn: {
    positive: ['coat', 'jacket', 'knit', 'sweater', 'boot', 'long sleeve', 'layer'],
    negative: ['sandals', 'sandal'],
  },
  Winter: {
    positive: ['coat', 'jacket', 'knit', 'sweater', 'boot', 'wool', 'hoodie', 'long sleeve'],
    negative: ['sandals', 'sandal', 'sleeveless', 'halter'],
  },
}

const weatherSignals = {
  Cool: {
    positive: ['coat', 'jacket', 'knit', 'sweater', 'hoodie', 'boot', 'long sleeve'],
    negative: ['sandals', 'sandal', 'sleeveless', 'halter'],
  },
  Mild: { positive: [], negative: [] },
  Warm: {
    positive: ['sleeveless', 'short sleeve', 'dress', 'halter', 'sandal', 'tee', 'light'],
    negative: ['wool', 'coat', 'hoodie', 'sweatshirt', 'knitwear'],
  },
  Rainy: {
    positive: ['coat', 'jacket', 'boot'],
    negative: ['sandals', 'sandal', 'stiletto'],
  },
  Windy: {
    positive: ['coat', 'jacket', 'knit', 'sweater', 'hoodie', 'boot', 'long sleeve'],
    negative: ['sandals', 'sandal', 'sleeveless', 'halter'],
  },
}

const neutralColors = ['black', 'white', 'ivory', 'cream', 'grey', 'gray', 'beige', 'taupe', 'charcoal', 'navy']
const earthColors = ['brown', 'camel', 'tan', 'olive', 'khaki', 'rust', 'ochre']
const colorGroups = [
  neutralColors,
  earthColors,
  ['red', 'burgundy', 'pink', 'orange', 'yellow', 'gold'],
  ['blue', 'navy', 'teal', 'green', 'olive', 'purple'],
  ['silver', 'grey', 'gray', 'charcoal'],
]

const clamp = (value, minimum = 0, maximum = 100) => Math.max(minimum, Math.min(maximum, value))
const normalize = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').replace(/\s+/g, ' ').trim()
const itemText = (item) => normalize([item.name, item.category, item.subcategory, item.color, item.description].filter(Boolean).join(' '))
const isCategory = (item, category) => item.category?.toLowerCase() === category.toLowerCase()
const colorPreferences = (value) => String(value || '').split(/[,;]+/).map(normalize).filter(Boolean)

function signalScore(items, signals) {
  if (!items.length) return 0
  const scores = items.map((item) => {
    const text = itemText(item)
    const positive = signals.positive.filter((signal) => text.includes(signal)).length
    const negative = signals.negative.filter((signal) => text.includes(signal)).length
    return clamp(66 + Math.min(3, positive) * 10 - Math.min(3, negative) * 12, 30, 100)
  })
  return Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length)
}

function colorParts(item) {
  return normalize(item.color).split(/[ /-]+/).filter(Boolean)
}

function sharesColorGroup(first, second) {
  return colorGroups.some((group) => first.some((color) => group.includes(color)) && second.some((color) => group.includes(color)))
}

function scoreColor(items, preferredColors) {
  if (!items.length) return 0
  if (preferredColors.length) {
    const scores = items.map((item) => {
      const colors = colorParts(item)
      if (preferredColors.some((preference) => colors.some((color) => color.includes(preference) || preference.includes(color)))) return 100
      if (preferredColors.some((preference) => sharesColorGroup(colors, [preference]))) return 62
      return 24
    })
    return Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length)
  }

  const colors = items.map(colorParts).filter((parts) => parts.length)
  if (colors.length < 2) return 78
  let compatiblePairs = 0
  let pairCount = 0
  colors.forEach((first, index) => colors.slice(index + 1).forEach((second) => {
    pairCount += 1
    if (first.some((color) => second.includes(color)) || first.some((color) => neutralColors.includes(color)) || second.some((color) => neutralColors.includes(color)) || sharesColorGroup(first, second)) {
      compatiblePairs += 1
    }
  }))
  return Math.round(58 + (compatiblePairs / pairCount) * 42)
}

function scoreWeather(items, weather) {
  const score = weather.liveWeather
    ? scoreLiveWeather(items, weather.liveWeather)
    : signalScore(items, weatherSignals[weather.weather] || weatherSignals.Mild)
  const needsLayer = ['Cool', 'Rainy', 'Windy'].includes(weather.weather)
  const hasLayer = items.some((item) => isCategory(item, 'Outerwear'))
  return clamp(score - (needsLayer && !hasLayer ? 8 : 0))
}

function scoreLiveWeather(items, liveWeather) {
  const temperatureSignal = liveWeather.temperatureC <= 12
    ? weatherSignals.Cool
    : liveWeather.temperatureC >= 24 ? weatherSignals.Warm : weatherSignals.Mild
  const temperatureFit = signalScore(items, temperatureSignal)
  const isRaining = liveWeather.precipitationMm >= 0.1
    || [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(liveWeather.weatherCode)
  const isWindy = liveWeather.windKmh >= 30
  if (isRaining) return Math.round(temperatureFit * 0.7 + signalScore(items, weatherSignals.Rainy) * 0.3)
  if (isWindy) return Math.round(temperatureFit * 0.7 + signalScore(items, weatherSignals.Windy) * 0.3)
  return temperatureFit
}

function scoreStructure(items) {
  const completePairing = items.some((item) => isCategory(item, 'Shoes'))
  if (!completePairing) return 0
  if (items.some((item) => isCategory(item, 'Dresses'))) return 96
  return items.some((item) => isCategory(item, 'Bottoms')) && items.some((item) => ['Tops', 'Knitwear'].includes(item.category))
    ? 100
    : 0
}

const formalityTargets = {
  Everyday: 0.28,
  'Work or study': 0.68,
  Dinner: 0.80,
  'A special event': 0.94,
  'A day outside': 0.25,
}
const formalTerms = ['tailored', 'blazer', 'dress', 'satin', 'lace', 'heel', 'pump', 'formal', 'silk', 'wool']
const casualTerms = ['hoodie', 'jogger', 'sweatshirt', 'tee', 'sneaker', 'casual', 'denim', 'jeans', 'relaxed']

function modelColorCompatibility(items, preference) {
  const preferredColors = String(preference || '').split(/[,;]+/).map(normalize).filter(Boolean)
  if (!preferredColors.length) return scoreColor(items, []) / 100
  const scores = items.map((item) => {
    const colors = colorParts(item)
    if (preferredColors.some((entry) => entry.split(/\s+/).some((term) => colors.some((color) => color.includes(term) || term.includes(color))))) return 1
    if (preferredColors.some((entry) => sharesColorGroup(colors, entry.split(/\s+/)))) return 0.62
    return 0.24
  })
  return scores.length ? scores.reduce((sum, score) => sum + score, 0) / scores.length : 0
}

function modelFormality(items, occasion) {
  const itemScores = items.map((item) => {
    const text = normalize([item.name, item.category, item.subcategory, item.description].filter(Boolean).join(' '))
    const positive = formalTerms.filter((term) => text.includes(term)).length
    const negative = casualTerms.filter((term) => text.includes(term)).length
    const dressAdjustment = isCategory(item, 'Dresses') ? 0.08 : 0
    return clamp(0.52 + Math.min(3, positive) * 0.08 - Math.min(3, negative) * 0.09 + dressAdjustment, 0.05, 0.98)
  })
  const average = itemScores.reduce((sum, score) => sum + score, 0) / itemScores.length
  return clamp(1 - Math.abs(average - (formalityTargets[occasion] ?? formalityTargets.Everyday)) / 0.8, 0, 1)
}

function modelItemCompatibility(items) {
  const hasShoes = items.some((item) => isCategory(item, 'Shoes'))
  const hasTop = items.some((item) => ['Tops', 'Knitwear'].includes(item.category))
  const hasBottom = items.some((item) => isCategory(item, 'Bottoms'))
  const hasDress = items.some((item) => isCategory(item, 'Dresses'))
  const structure = hasTop && hasBottom && hasShoes ? 1 : hasDress && hasShoes ? 0.92 : 0.45
  return 0.65 * structure + 0.35 * scoreColor(items, []) / 100
}

export function getOutfitModelFeatures(items, brief) {
  return [
    signalScore(items, aestheticSignals[brief.aesthetic] || aestheticSignals['Minimal & considered']) / 100,
    signalScore(items, occasionSignals[brief.occasion] || occasionSignals.Everyday) / 100,
    modelColorCompatibility(items, brief.colors),
    signalScore(items, seasonSignals[brief.season] || seasonSignals.Spring) / 100,
    signalScore(items, weatherSignals[brief.weather] || weatherSignals.Mild) / 100,
    modelFormality(items, brief.occasion),
    modelItemCompatibility(items),
  ]
}

export function predictOutfitPreference(items, brief, model) {
  if (!model || model.schema_version !== 1 || model.features?.join('|') !== OUTFIT_MODEL_FEATURES.join('|')) return null
  const features = getOutfitModelFeatures(items, brief)
  if ([model.scaler_mean, model.scaler_scale, model.coefficients].some((values) => !Array.isArray(values) || values.length !== features.length)) return null
  let decision = model.intercept
  for (let index = 0; index < features.length; index += 1) {
    const scale = model.scaler_scale[index]
    if (![scale, model.scaler_mean[index], model.coefficients[index]].every(Number.isFinite) || scale <= 0) return null
    decision += ((features[index] - model.scaler_mean[index]) / scale) * model.coefficients[index]
  }
  if (!Number.isFinite(decision)) return null
  return 1 / (1 + Math.exp(-decision))
}

function scoreOutfit(items, brief) {
  const preferredColors = colorPreferences(brief.colors)
  const rawScores = {
    occasion: signalScore(items, occasionSignals[brief.occasion] || occasionSignals.Everyday),
    aesthetic: signalScore(items, aestheticSignals[brief.aesthetic] || aestheticSignals['Minimal & considered']),
    season: signalScore(items, seasonSignals[brief.season] || seasonSignals.Spring),
    weather: scoreWeather(items, brief),
    color: scoreColor(items, preferredColors),
    structure: scoreStructure(items),
  }
  const factors = STYLE_SCORE_WEIGHTS.map(({ key, label, weight }) => ({
    key,
    label,
    weight,
    score: rawScores[key],
    points: Math.round(rawScores[key] * weight / 100),
  }))
  return { score: factors.reduce((sum, factor) => sum + factor.points, 0), factors }
}

function rankPool(items, limit, brief) {
  const preferredColors = colorPreferences(brief.colors)
  return items
    .map((item) => ({
      item,
      score: signalScore([item], aestheticSignals[brief.aesthetic] || aestheticSignals['Minimal & considered'])
        + signalScore([item], seasonSignals[brief.season] || seasonSignals.Spring)
        + scoreWeather([item], brief)
        + scoreColor([item], preferredColors),
    }))
    .sort((first, second) => second.score - first.score || first.item.name.localeCompare(second.item.name) || first.item.id.localeCompare(second.item.id))
    .slice(0, limit)
    .map(({ item }) => item)
}

function explainOutfit(items, brief, score) {
  const dress = items.find((item) => isCategory(item, 'Dresses'))
  const top = items.find((item) => ['Tops', 'Knitwear'].includes(item.category))
  const bottom = items.find((item) => isCategory(item, 'Bottoms'))
  const shoes = items.find((item) => isCategory(item, 'Shoes'))
  const outerwear = items.find((item) => isCategory(item, 'Outerwear'))
  const colors = [...new Set(items.map((item) => item.color).filter(Boolean))]
  const preferences = colorPreferences(brief.colors)
  const weatherDescription = brief.liveWeather
    ? `${brief.liveWeather.temperatureC}°C and ${brief.liveWeather.precipitationMm} mm current precipitation`
    : `${brief.weather.toLowerCase()} weather`
  const matchedPreferences = preferences.filter((preference) => items.some((item) => colorParts(item).some((color) => color.includes(preference) || preference.includes(color))))
  const colorReason = preferences.length
    ? matchedPreferences.length
      ? `Includes your preferred ${matchedPreferences.join(' and ')} tones.`
      : `Your exact color preference was not available; this look uses ${colors.join(', ') || 'the closest available palette'}.`
    : `The ${colors.join(', ') || 'selected'} palette scored for color harmony.`

  return [
    dress
      ? `A one-piece ${dress.name} is balanced with ${shoes?.name || 'shoes'}.`
      : `${top?.name || 'A top'} and ${bottom?.name || 'a bottom'} make a complete base with ${shoes?.name || 'shoes'}.`,
    colorReason,
    outerwear
      ? `${outerwear.name} adds a layer for ${weatherDescription}.`
      : `No extra layer was added for ${weatherDescription}.`,
    `${brief.season} season, ${brief.occasion}, and ${brief.aesthetic} fit are included in the score.`,
  ]
}

function isTooSimilar(candidate, selected) {
  const coreCategories = new Set(['tops', 'knitwear', 'bottoms', 'dresses', 'shoes'])
  const candidateIds = new Set(candidate.items.filter((item) => coreCategories.has(item.category?.toLowerCase())).map((item) => item.id))
  return selected.some((look) => {
    const coreItems = look.items.filter((item) => coreCategories.has(item.category?.toLowerCase()))
    const shared = coreItems.filter((item) => candidateIds.has(item.id)).length
    return shared >= Math.max(2, Math.min(coreItems.length, candidateIds.size) - 1)
  })
}

export function generateStyleRecommendations(wardrobe, brief, { excludedKeys = [], trainedModel = null } = {}) {
  const ownedItems = wardrobe.filter((item) => (!item.ownerId || item.ownerId === 'me') && item.image && !item.reviewStatus?.startsWith('needs source'))
  const tops = ownedItems.filter((item) => ['Tops', 'Knitwear'].includes(item.category))
  const bottoms = ownedItems.filter((item) => isCategory(item, 'Bottoms'))
  const dresses = ownedItems.filter((item) => isCategory(item, 'Dresses'))
  const shoes = ownedItems.filter((item) => isCategory(item, 'Shoes'))
  const outerwear = ownedItems.filter((item) => isCategory(item, 'Outerwear'))
  const accessories = ownedItems.filter((item) => isCategory(item, 'Accessories'))
  const missingCategories = []
  if (!tops.length && !dresses.length) missingCategories.push('tops or dresses')
  if (!bottoms.length && !dresses.length) missingCategories.push('bottoms or dresses')
  if (!shoes.length) missingCategories.push('shoes')
  if (missingCategories.length) return { outfits: [], missingCategories, possibleCount: 0 }

  const topPool = rankPool(tops, 14, brief)
  const bottomPool = rankPool(bottoms, 9, brief)
  const dressPool = rankPool(dresses, 12, brief)
  const shoePool = rankPool(shoes, 6, brief)
  const outerwearPool = [null, ...rankPool(outerwear, 8, brief)]
  const accessoryPool = [null, ...rankPool(accessories, 4, brief)]
  const candidates = new Map()

  const addBaseLook = (baseItems) => {
    for (const layer of outerwearPool) {
      for (const accessory of accessoryPool) {
        const items = [...baseItems, layer, accessory].filter(Boolean)
        const key = items.map((item) => item.id).sort().join('|')
        if (candidates.has(key)) continue
        const score = scoreOutfit(items, brief)
        const modelProbability = predictOutfitPreference(items, brief, trainedModel)
        candidates.set(key, {
          key,
          items,
          score: score.score,
          modelProbability,
          modelScore: modelProbability == null ? null : Math.round(modelProbability * 100),
          factors: score.factors,
          explanation: explainOutfit(items, brief, score),
        })
      }
    }
  }

  for (const top of topPool) {
    for (const bottom of bottomPool) {
      for (const shoe of shoePool) addBaseLook([top, bottom, shoe])
    }
  }
  for (const dress of dressPool) {
    for (const shoe of shoePool) addBaseLook([dress, shoe])
  }

  const excluded = new Set(excludedKeys)
  const ranked = [...candidates.values()]
    .filter((candidate) => !excluded.has(candidate.key))
    .sort((first, second) => {
      const firstScore = first.modelProbability ?? first.score / 100
      const secondScore = second.modelProbability ?? second.score / 100
      return secondScore - firstScore || second.score - first.score || first.key.localeCompare(second.key)
    })
  const selected = []
  for (const candidate of ranked) {
    if (!isTooSimilar(candidate, selected)) selected.push(candidate)
    if (selected.length === 3) break
  }
  for (const candidate of ranked) {
    if (selected.length === 3) break
    if (!selected.some((look) => look.key === candidate.key)) selected.push(candidate)
  }

  return {
    outfits: selected,
    missingCategories: [],
    possibleCount: candidates.size,
  }
}
