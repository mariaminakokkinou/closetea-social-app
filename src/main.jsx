import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import { parseProductsCsv } from './catalog.js'
import './styles.css'

const root = ReactDOM.createRoot(document.getElementById('root'))

async function startApp() {
  try {
    const response = await fetch('/clothing/products.csv')
    if (!response.ok) throw new Error(`Catalog request failed (${response.status}).`)
    const catalog = parseProductsCsv(await response.text())
    if (!catalog.length) throw new Error('The clothing catalog is empty.')

    root.render(
      <React.StrictMode>
        <BrowserRouter>
          <App catalog={catalog} />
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
