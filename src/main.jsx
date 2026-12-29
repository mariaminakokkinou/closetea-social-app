import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import { parseProductsCsv } from './catalog.js'
import './styles.css'
import './feed.css'

const root = ReactDOM.createRoot(document.getElementById('root'))

async function startApp() {
  try {
    const [coreResponse, secondResponse] = await Promise.all([
      fetch('/clothing/products.csv'),
      fetch('/clothing/products2.csv'),
    ])
    if (!coreResponse.ok) throw new Error(`Primary catalog request failed (${coreResponse.status}).`)
    if (!secondResponse.ok) throw new Error(`Second catalog request failed (${secondResponse.status}).`)
    const [coreProducts, secondProducts] = await Promise.all([
      coreResponse.text().then((csv) => parseProductsCsv(csv, 'core')),
      secondResponse.text().then((csv) => parseProductsCsv(csv, 'second')),
    ])
    const allProducts = [...coreProducts, ...secondProducts]
    const ids = new Set()
    for (const product of allProducts) {
      if (ids.has(product.id)) throw new Error(`Catalogs contain duplicate product ID "${product.id}".`)
      ids.add(product.id)
    }
    const catalog = allProducts.filter((product) => product.image)
    const catalogIssues = allProducts.filter((product) => !product.image)
    if (!catalog.length) throw new Error('The clothing catalog is empty.')

    root.render(
      <React.StrictMode>
        <BrowserRouter>
          <App catalog={catalog} catalogIssues={catalogIssues} />
        </BrowserRouter>
      </React.StrictMode>,
    )
  } catch (error) {
    console.error('Could not load the clothing catalog.', error)
    root.render(
      <main className="catalog-error">
        <h1>We couldn’t open the closet.</h1>
        <p>The clothing catalog didn’t load. Check your connection and try again.</p>
        <button onClick={() => window.location.reload()}>Try again</button>
      </main>,
    )
  }
}

startApp()
