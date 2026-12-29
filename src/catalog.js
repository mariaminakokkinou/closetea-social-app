export function parseProductsCsv(csv, collection) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false

  for (let index = 0; index < csv.length; index += 1) {
    const char = csv[index]
    if (quoted) {
      if (char === '"' && csv[index + 1] === '"') {
        field += '"'
        index += 1
      } else if (char === '"') {
        quoted = false
      } else {
        field += char
      }
    } else if (char === '"') {
      quoted = true
    } else if (char === ',') {
      row.push(field)
      field = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && csv[index + 1] === '\n') index += 1
      row.push(field)
      if (row.some((value) => value.length > 0)) rows.push(row)
      row = []
      field = ''
    } else {
      field += char
    }
  }

  if (quoted) throw new Error('The clothing catalog contains an unclosed quoted field.')
  if (field || row.length) {
    row.push(field)
    rows.push(row)
  }

  const [headers, ...records] = rows
  const required = ['id', 'name', 'category', 'color', 'description']
  if (!headers || required.some((header) => !headers.includes(header))) {
    throw new Error('The clothing catalog is missing required columns.')
  }

  const products = records.map((values) => Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ''])))
  const ids = new Set()
  return products.map((product) => {
    if (!product.id || !product.name || !product.category || !product.color || !product.description) {
      throw new Error(`The clothing catalog has an incomplete row for "${product.id || product.name || 'unknown item'}".`)
    }
    if (ids.has(product.id)) throw new Error(`The clothing catalog contains duplicate item ID "${product.id}".`)
    ids.add(product.id)
    return {
      id: product.id,
      name: product.name,
      category: product.category,
      subcategory: product.subcategory,
      color: product.color,
      image: product.image,
      description: product.description,
      gender: product.gender || 'Unisex',
      reviewStatus: product.reviewStatus || 'reviewed',
      sourceCollection: collection,
      ownerId: 'me',
      visibility: 'private',
      createdAt: '',
    }
  })
}
