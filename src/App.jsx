import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowDownUp, ArrowLeft, ArrowRight, Bell, Bookmark, Check, ChevronDown, ChevronLeft, ChevronRight,
  CircleHelp, CloudSun, Compass, Heart, ImagePlus, LayoutGrid, LocateFixed, LogOut, MapPin, Menu, MessageCircle,
  Plus, RefreshCw, Search, Send, Settings2, Share2, Shirt, SlidersHorizontal, Sparkles, ThumbsDown, ThumbsUp, UserRound, Users, X,
} from 'lucide-react'
import {
  Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { generateStyleRecommendations, OUTFIT_MODEL_FEATURES, STYLE_SCORE_WEIGHTS } from './style-recommendations.js'
import {
  describeWeatherCode, fetchCurrentWeather, getCityFromCoordinates, getWeatherRecommendationLabel, searchCities,
} from './weather.js'

const STORE_KEY = 'closetea-demo-v1'
const categories = ['Tops', 'Knitwear', 'Bottoms', 'Outerwear', 'Dresses', 'Shoes', 'Accessories']
const people = [
  { id: 'zoe', name: 'Zoe Park', handle: '@zoe.styled', initials: 'ZP', bio: 'Collecting quiet moments & good outfits.', tags: ['Minimal', 'Vintage', 'Earth tones'], followers: 284, public: true, wardrobePublic: true },
  { id: 'luca', name: 'Luca Moretti', handle: '@luca.wardrobe', initials: 'LM', bio: 'A little less, a little better.', tags: ['Relaxed tailoring', 'Classic'], followers: 193, public: true, wardrobePublic: true },
  { id: 'naya', name: 'Naya James', handle: '@naya.fits', initials: 'NJ', bio: 'Getting dressed is a love language.', tags: ['Soft layers', 'Colour'], followers: 418, public: true, wardrobePublic: true },
  { id: 'mika', name: 'Mika Tanaka', handle: '@mika.in.layers', initials: 'MT', bio: 'Out the door, in my own time.', tags: ['Modern', 'Pre-loved'], followers: 327, public: true, wardrobePublic: true },
]
const initialPosts = [
  { id: 'p1', author: 'mika', date: '2h', caption: 'Leather jacket weather.', mood: 'Leather jacket weather', itemIds: ['clo-278-13', 'clo-246-21', 'clo-257-33', 'clo-ai-06', 'clo-ai-07', 'clo-ai-09'], likes: 248, comments: 18 },
  { id: 'p2', author: 'luca', date: '4h', caption: 'Wore this on repeat all week.', mood: 'On repeat', itemIds: ['clo-275-23', 'clo-245-13', 'clo-257-23', 'clo-ai-02', 'clo-ai-08', 'clo-ai-07'], likes: 316, comments: 27 },
  { id: 'p3', author: 'naya', date: 'Yesterday', caption: 'The dress does most of the work.', mood: 'The easy dress', itemIds: ['clo-273-32', 'clo-280-33', 'clo-ai-03', 'clo-ai-07', 'clo-ai-09'], likes: 184, comments: 12 },
]
const initialRequests = [
  { id: 'r1', ownerId: 'zoe', title: 'I have a dinner after a long day on campus.', occasion: 'Dinner with friends', likes: [], comments: [], suggestions: [], favorite: false },
]
const initialState = {
  items: [],
  posts: initialPosts,
  liked: [],
  saved: [],
  following: [],
  comments: {},
  messages: {},
  requests: initialRequests,
  looks: [],
  styleFeedback: {},
  catalogImported: false,
  catalogItemIds: [],
  profile: { name: 'Alex Morgan', handle: '@alex.morgan', bio: 'Learning to get dressed for myself.', initials: 'AM', isPublic: true, wardrobePublic: false },
}

function readState(catalog) {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORE_KEY) || 'null')
    const state = parsed ? { ...initialState, ...parsed } : { ...initialState }
    const posts = (Array.isArray(state.posts) ? state.posts : initialPosts).map((post) => {
      const seed = initialPosts.find((entry) => entry.id === post.id)
      return seed ? { ...post, caption: seed.caption, mood: seed.mood, itemIds: post.itemIds?.length ? post.itemIds : seed.itemIds } : post
    })
    const existingItems = Array.isArray(state.items) ? state.items : []
    const productsById = new Map(catalog.map((item) => [item.id, item]))
    const items = existingItems.map((item) => {
      const product = productsById.get(item.id)
      return product ? {
        ...item,
        ...product,
        createdAt: item.createdAt || product.createdAt,
        ownerId: item.ownerId || product.ownerId,
        visibility: item.visibility || product.visibility,
      } : item
    })
    const existingIds = new Set(items.map((item) => item.id))
    const importedIds = new Set(Array.isArray(state.catalogItemIds) ? state.catalogItemIds : [])

    if (parsed?.catalogImported && !Array.isArray(parsed.catalogItemIds)) {
      for (const item of catalog) {
        if (item.sourceCollection === 'core') importedIds.add(item.id)
      }
    }
    for (const item of catalog) {
      if (!existingIds.has(item.id) && !importedIds.has(item.id)) {
        items.push(item)
        existingIds.add(item.id)
      }
      importedIds.add(item.id)
    }
    return { ...state, posts, items, catalogImported: true, catalogItemIds: [...importedIds] }
  } catch (error) {
    console.error('Could not load closetea demo data', error)
    return { ...initialState, items: catalog, catalogImported: true, catalogItemIds: catalog.map((item) => item.id) }
  }
}

function useClosetea(catalog) {
  const [data, setData] = useState(() => readState(catalog))
  const update = (updater) => setData((current) => {
    const next = typeof updater === 'function' ? updater(current) : { ...current, ...updater }
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(next))
    } catch (error) {
      console.error('Could not save closetea demo data', error)
    }
    return next
  })
  return [data, update]
}

function Avatar({ person, size = 'md' }) {
  return <span className={`avatar avatar-${size}`} aria-hidden="true">{person.initials}</span>
}

function Button({ children, variant = 'primary', className = '', ...props }) {
  return <button className={`button button-${variant} ${className}`} {...props}>{children}</button>
}

function App({ catalog, catalogIssues }) {
  const [data, update] = useClosetea(catalog)
  const [mobileNav, setMobileNav] = useState(false)
  const [modal, setModal] = useState(null)
  const location = useLocation()
  const navigate = useNavigate()
  const owner = data.profile
  const navItems = [
    { label: 'Feed', path: '/', icon: LayoutGrid },
    { label: 'My Wardrobe', path: '/wardrobe', icon: Shirt },
    { label: 'Style Studio', path: '/studio', icon: Sparkles },
    { label: 'Discover', path: '/discover', icon: Compass },
    { label: 'Messages', path: '/messages', icon: MessageCircle },
    { label: 'Style Me AI', path: '/style-me', icon: Sparkles },
    { label: 'Profile', path: '/profile', icon: UserRound },
  ]
  const navigateProfile = (id) => navigate(id === 'me' ? '/profile' : `/profile/${id}`)
  const toggle = (key, id) => update((current) => ({
    ...current, [key]: current[key].includes(id) ? current[key].filter((value) => value !== id) : [...current[key], id],
  }))
  const follow = (id) => toggle('following', id)
  const toggleLike = (id) => toggle('liked', id)
  const toggleSave = (id) => toggle('saved', id)

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
      <Link to="/" className="wordmark" onClick={() => setMobileNav(false)}>closetea<span>.</span></Link>
      <div className="side-caption">YOUR SPACE</div>
      <nav className="side-nav">
        {navItems.map(({ label, path, icon: Icon }) => {
          const active = path === '/' ? location.pathname === '/' : path === '/profile' ? location.pathname.startsWith('/profile') : location.pathname.startsWith(path)
          return <Link key={path} to={path} onClick={() => setMobileNav(false)} className={`nav-link ${active ? 'active' : ''}`}><Icon size={18} strokeWidth={1.7} /><span>{label}</span>{label === 'Messages' && <i className="nav-dot" />}</Link>
        })}
      </nav>
      <div className="sidebar-bottom">
        <div className="sidebar-divider" />
        <button className="profile-switch" onClick={() => navigateProfile('me')}><span className="avatar avatar-sm">{owner.initials}</span><span><b>{owner.name}</b><small>{owner.handle}</small></span><ChevronDown size={15} /></button>
        <div className="sidebar-footnote">Made for getting dressed together.</div>
      </div>
    </aside>
    {mobileNav && <button className="mobile-scrim" onClick={() => setMobileNav(false)} aria-label="Close navigation" />}
    <main className="main-shell">
      <header className="topbar">
        <button className="icon-button menu-toggle" onClick={() => setMobileNav(true)} aria-label="Open navigation"><Menu size={20} /></button>
        <div className="topbar-note">{location.pathname === '/' ? 'Your circle, lately.' : 'A little inspiration, just for you.'}</div>
        <div className="topbar-actions">
          <button className="icon-button" onClick={() => navigate('/discover')} aria-label="Search people"><Search size={19} /></button>
          <button className="icon-button notification-button" onClick={() => setModal({ type: 'notice' })} aria-label="Notifications"><Bell size={19} /><i /></button>
          <button className="top-avatar" onClick={() => navigateProfile('me')} aria-label="Open your profile">{owner.initials}</button>
        </div>
      </header>
      <div className="page-container">
        <Routes>
          <Route path="/" element={<Feed catalog={catalog} data={data} onProfile={navigateProfile} onLike={toggleLike} onSave={toggleSave} onFollow={follow} onModal={setModal} />} />
          <Route path="/wardrobe" element={<Wardrobe data={data} update={update} onModal={setModal} catalogIssues={catalogIssues} />} />
          <Route path="/studio" element={<Studio data={data} update={update} onProfile={navigateProfile} />} />
          <Route path="/discover" element={<Discover data={data} onFollow={follow} onProfile={navigateProfile} />} />
          <Route path="/messages" element={<Messages data={data} update={update} />} />
          <Route path="/style-me" element={<StyleMe data={data} update={update} />} />
          <Route path="/profile" element={<Profile data={data} update={update} onModal={setModal} />} />
          <Route path="/profile/:personId" element={<Profile data={data} update={update} onModal={setModal} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </main>
    {modal && <Modal modal={modal} onClose={() => setModal(null)} data={data} update={update} />}
  </div>
}

function PageHeading({ eyebrow, title, subtitle, action }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{action}</div>
}

function Feed({ catalog, data, onProfile, onLike, onSave, onFollow, onModal }) {
  const [tab, setTab] = useState('For you')
  const [shareNotice, setShareNotice] = useState('')
  const posts = useMemo(() => tab === 'Following' ? data.posts.filter((post) => data.following.includes(post.author)) : data.posts, [data.posts, data.following, tab])
  const catalogById = useMemo(() => new Map(catalog.map((item) => [item.id, item])), [catalog])
  const sharePost = async (post, person) => {
    const url = new URL(window.location.href)
    url.hash = `post-${post.id}`
    const shareUrl = url.toString()
    const shareText = `${person.handle}: ${post.caption}`
    if (navigator.share) {
      try {
        await navigator.share({ title: `${person.name}'s look`, text: shareText, url: shareUrl })
        setShareNotice('Shared.')
        return
      } catch (error) {
        if (error.name === 'AbortError') return
      }
    }
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard sharing is unavailable in this browser.')
      await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`)
      setShareNotice('Link copied.')
    } catch {
      onModal({ type: 'share-post', post, person, shareUrl, shareText })
    }
  }
  return <div className="feed-layout">
    <section className="feed-main">
      <div className="feed-toolbar"><div className="tabs feed-tabs">{['For you', 'Following'].map((item) => <button key={item} className={tab === item ? 'selected' : ''} onClick={() => setTab(item)}>{item}</button>)}</div><Button variant="outline" onClick={() => onModal({ type: 'compose' })}><Plus size={15} /> Share a look</Button></div>
      {shareNotice && <p className="feed-share-notice" role="status">{shareNotice}</p>}
      {posts.length ? <div className="post-grid">{posts.map((post) => {
        const person = people.find((entry) => entry.id === post.author) || data.profile
        const postItems = (post.itemIds || []).map((id) => catalogById.get(id)).filter((item) => item?.image && !item.reviewStatus?.startsWith('needs source'))
        const liked = data.liked.includes(post.id)
        const saved = data.saved.includes(post.id)
        const likeCount = post.likes + (liked ? 1 : 0)
        const openProfile = () => onProfile(post.author === 'me' ? 'me' : person.id)
        return <article className="post-card" id={`post-${post.id}`} key={post.id}>
          <div className="post-head"><button className="post-person" onClick={openProfile}><Avatar person={person} /><span><b>{person.handle}</b><small>{post.date}</small></span></button><button className="post-more" onClick={() => onModal({ type: 'post-menu', post })} aria-label="More post options">···</button></div>
          <button className="post-image-button" onClick={() => onModal({ type: 'post-detail', post, person, items: postItems })} aria-label={`View ${person.name}'s outfit`}><OutfitFlatlay items={postItems} /></button>
          <div className="post-actions">
            <button className={liked ? 'action-active' : ''} onClick={() => onLike(post.id)} aria-label={liked ? 'Unlike post' : 'Like post'}><Heart size={21} fill={liked ? 'currentColor' : 'none'} /></button>
            <button onClick={() => onModal({ type: 'comments', post })} aria-label="Open comments"><MessageCircle size={19} /><span>{post.comments + (data.comments[post.id]?.length || 0)}</span></button>
            <button onClick={() => void sharePost(post, person)} aria-label="Share post"><Share2 size={19} /></button>
            <button className={`save-action ${saved ? 'action-active' : ''}`} onClick={() => onSave(post.id)} aria-label={saved ? 'Unsave post' : 'Save post'}><Bookmark size={19} fill={saved ? 'currentColor' : 'none'} /></button>
          </div>
          <div className="post-copy"><b className="post-like-count">{likeCount.toLocaleString()} likes</b><p><button onClick={openProfile}>{person.handle}</button> {post.caption}</p><button className="post-comments-link" onClick={() => onModal({ type: 'comments', post })}>{post.comments + (data.comments[post.id]?.length || 0) ? `View all ${post.comments + (data.comments[post.id]?.length || 0)} comments` : 'Add a comment'}</button></div>
        </article>
      })}</div> : <div className="feed-empty"><p>No looks here yet.</p><Link className="text-link" to="/discover">Find people <ArrowRight size={15} /></Link></div>}
    </section>
    <aside className="feed-aside">
      <div className="aside-card discover-card"><div className="aside-head"><h3>Suggested</h3><Link to="/discover">See all</Link></div>{people.filter((person) => !data.following.includes(person.id)).slice(0, 3).map((person) => <div className="mini-person" key={person.id}><button className="mini-person-main" onClick={() => onProfile(person.id)}><Avatar person={person} size="sm" /><span><b>{person.handle}</b><small>{person.tags[0]}</small></span></button><button className="follow-pill" onClick={() => onFollow(person.id)}>Follow</button></div>)}</div>
    </aside>
  </div>
}

function OutfitFlatlay({ items }) {
  return <div className="outfit-flatlay">{items.length ? items.slice(0, 6).map((item, index) => <img className={`flatlay-item flatlay-position-${index}`} key={`${item.id}-${index}`} src={item.image} alt={item.name} />) : <span className="flatlay-unavailable">Look image unavailable</span>}</div>
}

function EmptyState({ icon: Icon = Sparkles, title, body, action }) {
  return <div className="empty-state"><span className="empty-icon"><Icon size={22} strokeWidth={1.5} /></span><h3>{title}</h3><p>{body}</p>{action}</div>
}

function Wardrobe({ data, update, onModal, catalogIssues }) {
  const [category, setCategory] = useState('All pieces')
  const [gender, setGender] = useState('All styles')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('Recently added')
  const filtered = data.items.filter((item) => {
    const matchesCategory = category === 'All pieces' || item.category === category
    const matchesGender = gender === 'All styles' || item.gender === gender
    const searchable = [item.name, item.category, item.subcategory, item.color, item.gender, item.description].filter(Boolean).join(' ').toLowerCase()
    return matchesCategory && matchesGender && searchable.includes(query.toLowerCase())
  }).sort((a, b) => sort === 'Name A–Z' ? a.name.localeCompare(b.name) : (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0))
  return <section>
    <PageHeading eyebrow="YOUR PERSONAL ARCHIVE" title="My Wardrobe" subtitle="A thoughtful home for the pieces you love." action={<Button onClick={() => onModal({ type: 'add-item' })}><Plus size={16} /> Add item</Button>} />
    {catalogIssues.length > 0 && <div className="catalog-review-note" role="status"><b>{catalogIssues.length} source images unavailable</b><span>Those CSV rows are flagged for review and excluded until their original image files are supplied.</span></div>}
    <div className="wardrobe-toolbar"><label className="search-field"><Search size={17} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, color or style" /></label><label className="sort-select"><Users size={15} /><select aria-label="Filter by gender" value={gender} onChange={(e) => setGender(e.target.value)}><option>All styles</option><option>Women</option><option>Men</option><option>Unisex</option></select></label><label className="sort-select"><ArrowDownUp size={15} /><select aria-label="Sort wardrobe" value={sort} onChange={(e) => setSort(e.target.value)}><option>Recently added</option><option>Name A–Z</option></select></label><button className="filter-button" onClick={() => onModal({ type: 'wardrobe-help' })}><SlidersHorizontal size={16} /><span>Filters</span></button></div>
    <div className="category-scroller"><button className={category === 'All pieces' ? 'active' : ''} onClick={() => setCategory('All pieces')}>All pieces <span>{data.items.length}</span></button>{categories.map((item) => <button key={item} className={category === item ? 'active' : ''} onClick={() => setCategory(item)}>{item}<span>{data.items.filter((piece) => piece.category === item).length}</span></button>)}</div>
    {filtered.length ? <div className="wardrobe-grid">{filtered.map((item) => <button className="wardrobe-item" key={item.id} onClick={() => onModal({ type: 'item-detail', item })}><div className="item-visual">{item.image ? <img src={item.image} alt={item.name} /> : <Shirt size={35} strokeWidth={1} />}<span>{item.category}</span>{item.reviewStatus?.startsWith('needs source') && <span className="review-badge">Source image needed</span>}</div><strong>{item.name}</strong><small>{item.color || item.brand || 'No color added'} · {item.gender || 'Unisex'}</small></button>)}</div> : <EmptyState icon={Shirt} title={query || gender !== 'All styles' ? 'No pieces found' : category === 'All pieces' ? 'Your wardrobe starts here' : `No ${category.toLowerCase()} yet`} body={query || gender !== 'All styles' ? 'Try another search or filter to see more pieces.' : category === 'All pieces' ? 'Add a piece whenever you are ready.' : `No imported pieces in ${category.toLowerCase()} yet. Add an item when you find one.`} action={!query && <Button variant="outline" onClick={() => onModal({ type: 'add-item' })}><Plus size={16} /> Add item</Button>} />}
    <div className="wardrobe-foot"><span>{filtered.length} {filtered.length === 1 ? 'piece' : 'pieces'} in view</span><span>Your wardrobe is private by default.</span></div>
  </section>
}

function Studio({ data, update, onProfile }) {
  const [tab, setTab] = useState('Create a Look')
  const [selectedOwner, setSelectedOwner] = useState('me')
  const [selectedItems, setSelectedItems] = useState([])
  const [suggestionFor, setSuggestionFor] = useState(null)
  const [lookTitle, setLookTitle] = useState('')
  const [occasion, setOccasion] = useState('')
  const [requestText, setRequestText] = useState('')
  const [requestOccasion, setRequestOccasion] = useState('')
  const accessible = selectedOwner === 'me'
    ? data.items.filter((item) => !item.ownerId || item.ownerId === 'me')
    : data.items.filter((item) => item.ownerId === selectedOwner && item.visibility === 'public')
  const submitRequest = (e) => {
    e.preventDefault()
    if (!requestText.trim() || !requestOccasion) return
    update((current) => ({ ...current, requests: [{ id: crypto.randomUUID(), ownerId: 'me', title: requestText.trim(), occasion: requestOccasion, createdAt: new Date().toISOString(), likes: [], comments: [], suggestions: [], favorite: false }, ...current.requests] }))
    setRequestText('')
    setRequestOccasion('')
  }
  const saveLook = () => {
    if (!lookTitle.trim()) return
    const look = { id: crypto.randomUUID(), title: lookTitle.trim(), occasion, ownerId: selectedOwner, itemIds: selectedItems, requestId: suggestionFor, createdAt: new Date().toISOString() }
    update((current) => ({
      ...current,
      looks: [look, ...current.looks],
      requests: suggestionFor ? current.requests.map((request) => request.id === suggestionFor ? { ...request, suggestions: [...(request.suggestions || []), { title: look.title, authorId: 'me' }] } : request) : current.requests,
    }))
    setLookTitle('')
    setOccasion('')
    setSelectedItems([])
    setSuggestionFor(null)
  }
  return <section>
    <PageHeading eyebrow="MAKE IT YOURS" title="Style Studio" subtitle="Create something for yourself, or ask your people for a second opinion." />
    <div className="tabs studio-tabs">{['Create a Look', 'Style Requests'].map((item) => <button key={item} onClick={() => setTab(item)} className={tab === item ? 'selected' : ''}>{item}{item === 'Style Requests' && data.requests.length > 0 && <span className="tab-count">{data.requests.length}</span>}</button>)}</div>
    {tab === 'Create a Look' ? <div className="studio-layout">
      <div className="studio-builder-card"><div className="section-title-row"><div><span className="eyebrow">THE OUTFIT BUILDER</span><h2>Start with a feeling.</h2></div><span className="step-label">01 <i /> 02 <i /> 03</span></div>
        <label className="field-label">Build from</label><select className="form-control" value={selectedOwner} onChange={(e) => { setSelectedOwner(e.target.value); setSelectedItems([]) }}><option value="me">My wardrobe</option><optgroup label="Public wardrobes">{people.filter((person) => person.wardrobePublic).map((person) => <option value={person.id} key={person.id}>{person.name} · public wardrobe</option>)}</optgroup></select>
        <div className="builder-canvas"><div className="canvas-orbit"><Sparkles size={20} strokeWidth={1.3} /></div><span className="eyebrow">YOUR LOOK, YOUR WAY</span><h3>{lookTitle || 'A blank canvas'}</h3><p>{accessible.length ? `${selectedItems.length} of ${accessible.length} pieces selected.` : selectedOwner === 'me' ? 'Add pieces to your wardrobe to start styling them here.' : 'This public wardrobe has no pieces to style just yet.'}</p><div className="canvas-items">{selectedItems.length ? accessible.filter((item) => selectedItems.includes(item.id)).slice(0, 5).map((item) => <span key={item.id} title={item.name}>{item.image ? <img src={item.image} alt="" /> : <Shirt size={17} />}</span>) : <><span><Shirt size={18} /></span><span><Shirt size={18} /></span><span><Plus size={17} /></span></>}</div>{!accessible.length && <Link className="text-link" to={selectedOwner === 'me' ? '/wardrobe' : '/discover'}>{selectedOwner === 'me' ? 'Add wardrobe pieces' : 'Explore people'} <ArrowRight size={15} /></Link>}</div>
        {accessible.length > 0 && <div className="builder-piece-list"><span className="field-label">Choose pieces</span>{accessible.map((item) => <button type="button" key={item.id} className={`builder-piece ${selectedItems.includes(item.id) ? 'piece-selected' : ''}`} onClick={() => setSelectedItems((current) => current.includes(item.id) ? current.filter((id) => id !== item.id) : [...current, item.id])}><span className="piece-check">{selectedItems.includes(item.id) && <Check size={12} />}</span>{item.name}<small>{item.category}</small></button>)}</div>}
        <div className="form-two"><label><span className="field-label">Look name</span><input className="form-control" value={lookTitle} onChange={(e) => setLookTitle(e.target.value)} placeholder="e.g. A slow Sunday" /></label><label><span className="field-label">Occasion <span className="optional">Optional</span></span><select className="form-control" value={occasion} onChange={(e) => setOccasion(e.target.value)}><option value="">Choose an occasion</option>{['Everyday', 'Work', 'Dinner', 'Weekend', 'A special moment'].map((item) => <option key={item}>{item}</option>)}</select></label></div>
        <Button onClick={saveLook} disabled={!lookTitle.trim()}><Bookmark size={15} /> {suggestionFor ? 'Submit look suggestion' : 'Save look draft'}</Button>
      </div>
      <div className="studio-side"><div className="studio-tip"><Sparkles size={18} /><span className="eyebrow">GOOD TO KNOW</span><h3>Make it personal.</h3><p>Choose pieces from your closet, or browse the public wardrobes of friends you follow. Your look drafts stay yours until you share them.</p></div><div className="saved-looks"><h3>Your look drafts <span>{data.looks.length}</span></h3>{data.looks.length ? data.looks.map((look) => <div className="draft-row" key={look.id}><span className="draft-icon"><Bookmark size={15} /></span><span><b>{look.title}</b><small>{look.occasion || 'No occasion'} · {look.source === 'style-me' ? 'Saved outfit' : 'Draft'}</small></span><ChevronRight size={16} /></div>) : <p>No drafts yet. Your first idea can start here.</p>}</div></div>
    </div> : <div className="requests-layout">
      <form className="request-form" onSubmit={submitRequest}><div className="request-form-head"><span className="eyebrow">ASK YOUR PEOPLE</span><h2>What are you getting dressed for?</h2><p>Share a moment and let your friends help you find a look.</p></div><label><span className="field-label">The occasion</span><select className="form-control" required value={requestOccasion} onChange={(e) => setRequestOccasion(e.target.value)}><option value="">Select an occasion</option>{['Dinner with friends', 'A day at university', 'An interview', 'A weekend away', 'Something else'].map((item) => <option key={item}>{item}</option>)}</select></label><label><span className="field-label">A little more detail</span><textarea className="form-control textarea" maxLength={220} value={requestText} onChange={(e) => setRequestText(e.target.value)} placeholder="What are you hoping to feel like? Any details your friends should know?" required /></label><div className="request-form-footer"><span>Only wardrobes you’re allowed to see can be used.</span><Button type="submit"><Send size={15} /> Share request</Button></div></form>
      <div className="request-feed"><div className="request-feed-heading"><span className="eyebrow">FROM YOUR CIRCLE</span><span>{data.requests.length} requests</span></div>{data.requests.length ? data.requests.map((request) => { const requester = people.find((person) => person.id === request.ownerId); return <RequestCard key={request.id} request={request} requester={request.ownerId === 'me' ? data.profile : requester} data={data} update={update} onSuggest={() => { setSuggestionFor(request.id); setLookTitle(`A look for ${request.occasion.toLowerCase()}`); setSelectedOwner(request.ownerId === 'me' ? 'me' : requester?.id || 'me'); setSelectedItems([]); setTab('Create a Look') }} /> }) : <EmptyState icon={MessageCircle} title="No requests just yet" body="Create the first one and invite your circle into the conversation." />}</div>
    </div>}
  </section>
}

function RequestCard({ request, requester, data, update, onSuggest }) {
  const [comment, setComment] = useState('')
  const liked = (request.likes || []).includes('me')
  const canDelete = request.ownerId === 'me'
  const submitComment = (event) => {
    event.preventDefault()
    if (!comment.trim()) return
    update((current) => ({ ...current, requests: current.requests.map((entry) => entry.id === request.id ? { ...entry, comments: [...(entry.comments || []), comment.trim()] } : entry) }))
    setComment('')
  }
  return <article className="request-card">
    <div className="request-card-top"><span className="request-tag">{request.occasion}</span>{canDelete && <button className="icon-button small" onClick={() => update((current) => ({ ...current, requests: current.requests.filter((entry) => entry.id !== request.id) }))} title="Remove request"><X size={15} /></button>}</div>
    <h3>{request.title}</h3><p>Shared by {requester?.name || 'a friend'} · {request.ownerId === 'me' ? 'just now' : 'today'}</p>
    <div className="request-actions">
      <button onClick={() => update((current) => ({ ...current, requests: current.requests.map((entry) => entry.id === request.id ? { ...entry, likes: liked ? (entry.likes || []).filter((id) => id !== 'me') : [...(entry.likes || []), 'me'] } : entry) }))} className={liked ? 'action-active' : ''}><Heart size={16} fill={liked ? 'currentColor' : 'none'} /> {(request.likes || []).length} likes</button>
      <button onClick={() => update((current) => ({ ...current, requests: current.requests.map((entry) => entry.id === request.id ? { ...entry, favorite: !entry.favorite } : entry) }))} className={request.favorite ? 'action-active' : ''}><Bookmark size={15} fill={request.favorite ? 'currentColor' : 'none'} /> {request.favorite ? 'Favorited' : 'Favorite'}</button>
      <Button variant="outline" onClick={onSuggest}>Suggest a look</Button>
    </div>
    {(request.comments || []).map((entry, index) => <div className="request-comment" key={`${request.id}-${index}`}><b>{data.profile.handle}</b> {entry}</div>)}
    {(request.suggestions || []).map((suggestion, index) => <div className="request-comment suggestion-note" key={`${request.id}-suggestion-${index}`}><Sparkles size={13} /> Look suggestion: <b>{suggestion.title}</b></div>)}
    <form className="request-comment-form" onSubmit={submitComment}><input value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Leave a kind comment…" aria-label="Comment on request" /><button type="submit" disabled={!comment.trim()} aria-label="Post request comment"><Send size={14} /></button></form>
  </article>
}

function Discover({ data, onFollow, onProfile }) {
  const [query, setQuery] = useState('')
  const filtered = people.filter((person) => `${person.name} ${person.handle} ${person.tags.join(' ')}`.toLowerCase().includes(query.toLowerCase()))
  return <section><PageHeading eyebrow="FIND YOUR PEOPLE" title="Discover" subtitle="Good style is personal. Find the people who get yours." /><label className="search-field discover-search"><Search size={17} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search names or aesthetics" /></label><div className="tag-row">{['All people', 'Minimal', 'Vintage', 'Earth tones', 'Relaxed tailoring'].map((tag, index) => <button key={tag} className={index === 0 ? 'tag-active' : ''} onClick={() => setQuery(index ? tag : '')}>{tag}</button>)}</div><div className="people-grid">{filtered.map((person) => <article className="person-card" key={person.id}><button className="person-profile-open" onClick={() => onProfile(person.id)}><Avatar person={person} size="lg" /><span className="person-name">{person.name}</span><span className="person-handle">{person.handle}</span></button><p>{person.bio}</p><div className="tag-row card-tags">{person.tags.map((tag) => <span key={tag}>{tag}</span>)}</div><div className="person-card-bottom"><span>{person.followers} followers</span><button className={`follow-pill ${data.following.includes(person.id) ? 'is-following' : ''}`} onClick={() => onFollow(person.id)}>{data.following.includes(person.id) ? <><Check size={13} /> Following</> : 'Follow'}</button></div></article>)}</div>{!filtered.length && <EmptyState icon={Search} title="No one by that name" body="Try searching another name or aesthetic." />}</section>
}

const conversations = [
  { id: 'zoe', person: people[0], preview: 'That sounds lovely — send me the details!' },
  { id: 'luca', person: people[1], preview: 'The weekend away was just what I needed.' },
  { id: 'naya', person: people[2], preview: 'I’ll have a look after class ✨' },
  { id: 'closet-club', person: { name: 'Sunday circle', initials: 'SC' }, preview: 'A little group chat for your circle.', group: true },
]
function Messages({ data, update }) {
  const [active, setActive] = useState('zoe')
  const [text, setText] = useState('')
  const current = conversations.find((conversation) => conversation.id === active)
  const messages = data.messages[active] || [
    { from: active, text: active === 'zoe' ? 'Hey! How did the studio idea go?' : active === 'closet-club' ? 'Zoe: Anyone want to share a style request for this weekend?' : 'Hey, how have you been?', time: '10:24' },
    { from: 'me', text: 'I’ve been thinking about what to wear this weekend. Any ideas?', time: '10:28' },
    { from: active, text: active === 'zoe' ? 'That sounds lovely — send me the details!' : 'Always happy to talk through a look.', time: '10:30' },
  ]
  const sendMessage = (e) => {
    e.preventDefault()
    if (!text.trim()) return
    const time = new Intl.DateTimeFormat([], { hour: '2-digit', minute: '2-digit' }).format(new Date())
    update((state) => ({ ...state, messages: { ...state.messages, [active]: [...messages, { from: 'me', text: text.trim(), time }] } }))
    setText('')
  }
  return <section><PageHeading eyebrow="YOUR CONVERSATIONS" title="Messages" subtitle="A little place to keep in touch." /><div className="messages-shell"><aside className="conversation-list"><div className="conversation-list-title"><h3>Conversations</h3></div>{conversations.map((conversation) => <button className={`conversation-row ${active === conversation.id ? 'conversation-active' : ''}`} key={conversation.id} onClick={() => setActive(conversation.id)}><Avatar person={conversation.person} /><span><b>{conversation.person.name}</b><small>{data.messages[conversation.id]?.at(-1)?.text || conversation.preview}</small></span><i className="online-dot" /></button>)}</aside><div className="chat-panel"><div className="chat-head"><Avatar person={current.person} /><span><b>{current.person.name}</b><small>{current.group ? 'Group conversation · local demo' : 'Demo conversation · local to this browser'}</small></span></div><div className="chat-body"><div className="chat-date">TODAY</div>{messages.map((message, index) => <div className={`message-row ${message.from === 'me' ? 'message-mine' : ''}`} key={`${active}-${index}`}><div className="message-bubble">{message.text}<small>{message.time}</small></div></div>)}</div><form className="chat-compose" onSubmit={sendMessage}><input value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a message…" aria-label="Message" /><button type="submit" aria-label="Send message" disabled={!text.trim()}><Send size={17} /></button></form><div className="chat-disclaimer">Messages are a local demo and are not delivered to other users.</div></div></div></section>
}

function StyleMe({ data, update }) {
  const [occasion, setOccasion] = useState('')
  const [aesthetic, setAesthetic] = useState('')
  const [season, setSeason] = useState('')
  const [manualWeather, setManualWeather] = useState('')
  const [colors, setColors] = useState('')
  const [weatherReport, setWeatherReport] = useState(null)
  const [weatherLoading, setWeatherLoading] = useState(false)
  const [weatherError, setWeatherError] = useState('')
  const [cityQuery, setCityQuery] = useState('')
  const [cityResults, setCityResults] = useState([])
  const [trainedModel, setTrainedModel] = useState(null)
  const [modelStatus, setModelStatus] = useState('loading')
  const [modelError, setModelError] = useState('')
  const [generated, setGenerated] = useState(null)
  const [generatedBriefKey, setGeneratedBriefKey] = useState('')
  const [resultBrief, setResultBrief] = useState(null)
  const [seenKeys, setSeenKeys] = useState([])
  useEffect(() => {
    let active = true
    fetch('/ml/outfit-model.json')
      .then((response) => {
        if (!response.ok) throw new Error(`Trained model file returned HTTP ${response.status}.`)
        return response.json()
      })
      .then((model) => {
        const validModel = model.schema_version === 1
          && model.model_type === 'scikit-learn LogisticRegression'
          && model.synthetic_data === true
          && JSON.stringify(model.features) === JSON.stringify(OUTFIT_MODEL_FEATURES)
          && Number.isFinite(model.intercept)
          && ['scaler_mean', 'scaler_scale', 'coefficients'].every((key) => Array.isArray(model[key]) && model[key].length === OUTFIT_MODEL_FEATURES.length && model[key].every(Number.isFinite))
          && model.scaler_scale.every((scale) => scale > 0)
        if (!validModel) throw new Error('The trained model artifact has an unsupported schema.')
        if (!active) return
        setTrainedModel(model)
        setModelStatus('ready')
      })
      .catch((error) => {
        if (!active) return
        setModelError(error.message || 'The trained model could not be loaded.')
        setModelStatus('fallback')
      })
    return () => { active = false }
  }, [])
  const activeWeather = manualWeather || (weatherReport ? getWeatherRecommendationLabel(weatherReport) : '')
  const liveWeather = weatherReport && !manualWeather
    ? {
      temperatureC: weatherReport.temperatureC,
      precipitationMm: weatherReport.precipitationMm,
      weatherCode: weatherReport.weatherCode,
      windKmh: weatherReport.windKmh,
    }
    : null
  const brief = { occasion, aesthetic, season, weather: activeWeather, liveWeather, colors: colors.trim() }
  const briefKey = JSON.stringify(brief)
  const loadWeather = async (latitude, longitude, locationLabel = '') => {
    setWeatherLoading(true)
    setWeatherError('')
    setWeatherReport(null)
    setCityResults([])
    try {
      const current = await fetchCurrentWeather(latitude, longitude)
      let resolvedLocation = locationLabel
      if (!resolvedLocation) {
        try {
          resolvedLocation = await getCityFromCoordinates(latitude, longitude)
        } catch {
          resolvedLocation = null
        }
      }
      setWeatherReport({
        ...current,
        locationLabel: resolvedLocation || 'City unavailable · current location',
        condition: describeWeatherCode(current.weatherCode),
      })
      setManualWeather('')
    } catch (error) {
      setWeatherError(error.message)
    } finally {
      setWeatherLoading(false)
    }
  }
  const requestCurrentLocation = () => {
    setWeatherError('')
    setCityResults([])
    if (!navigator.geolocation) {
      setWeatherError('Location is not available in this browser. Search for a city or choose weather manually.')
      return
    }
    setWeatherLoading(true)
    setWeatherReport(null)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { void loadWeather(coords.latitude, coords.longitude) },
      (error) => {
        const message = error.code === 1
          ? 'Location permission was denied. Search for a city or choose weather manually.'
          : error.code === 3
            ? 'Location lookup timed out. Try again, search for a city, or choose weather manually.'
            : 'Your location could not be determined. Search for a city or choose weather manually.'
        setWeatherError(message)
        setWeatherLoading(false)
      },
      { enableHighAccuracy: false, maximumAge: 600000, timeout: 12000 },
    )
  }
  const searchCity = async () => {
    if (!cityQuery.trim()) {
      setWeatherError('Enter a city name to search.')
      return
    }
    setWeatherLoading(true)
    setWeatherError('')
    setWeatherReport(null)
    setCityResults([])
    try {
      const matches = await searchCities(cityQuery.trim())
      if (!matches.length) {
        setWeatherError('No matching city found. Try a fuller name or choose weather manually.')
      } else {
        setCityResults(matches)
      }
    } catch (error) {
      setWeatherError(error.message)
    } finally {
      setWeatherLoading(false)
    }
  }
  const submitBrief = (event) => {
    event.preventDefault()
    const sameBrief = generatedBriefKey === briefKey
    const dislikedKeys = Object.entries(data.styleFeedback || {}).filter(([, feedback]) => feedback === 'not-for-me').map(([key]) => key)
    const excludedKeys = [...(sameBrief ? seenKeys : []), ...dislikedKeys]
    const result = generateStyleRecommendations(data.items, brief, { excludedKeys, trainedModel })
    setGenerated(result)
    setGeneratedBriefKey(briefKey)
    setResultBrief(brief)
    setSeenKeys(sameBrief ? [...seenKeys, ...result.outfits.map((outfit) => outfit.key)] : result.outfits.map((outfit) => outfit.key))
  }
  const saveOutfit = (outfit) => update((current) => {
    const existing = current.looks.find((look) => look.recommendationKey === outfit.key)
    const savedBrief = { ...(resultBrief || brief) }
    delete savedBrief.liveWeather
    return {
      ...current,
      looks: existing
        ? current.looks.filter((look) => look.recommendationKey !== outfit.key)
        : [{
          id: crypto.randomUUID(),
          title: `${savedBrief.occasion} · ${outfit.items[0].name}`,
          occasion: savedBrief.occasion,
          ownerId: 'me',
          source: 'style-me',
          recommendationKey: outfit.key,
          itemIds: outfit.items.map((item) => item.id),
          score: outfit.score,
          modelScore: outfit.modelScore,
          factors: outfit.factors,
          explanation: outfit.explanation,
          brief: savedBrief,
          createdAt: new Date().toISOString(),
        }, ...current.looks],
    }
  })
  const saveFeedback = (outfit, feedback) => update((current) => {
    const styleFeedback = { ...current.styleFeedback }
    if (styleFeedback[outfit.key] === feedback) delete styleFeedback[outfit.key]
    else styleFeedback[outfit.key] = feedback
    return { ...current, styleFeedback }
  })
  const canGenerate = Boolean(occasion && aesthetic && season && activeWeather)
  const noRecommendations = generated && generated.outfits.length === 0
  const hasMissingCategories = noRecommendations && generated.missingCategories.length > 0
  const missingBase = generated?.missingCategories.filter((category) => category !== 'shoes') || []
  const missingNeeds = []
  if (missingBase.length === 2) missingNeeds.push('a top and bottom (or a dress)')
  else if (missingBase.some((category) => category.startsWith('tops'))) missingNeeds.push('a top (or a dress)')
  else if (missingBase.length) missingNeeds.push('a bottom (or a dress)')
  if (generated?.missingCategories.includes('shoes')) missingNeeds.push('shoes')
  return <section>
    <PageHeading eyebrow="A LITTLE HELP, WHEN YOU NEED IT" title="Style Me" subtitle="A thoughtful outfit from pieces already in your wardrobe." />
    <div className="ai-layout">
      <form className="ai-form-card" onSubmit={submitBrief}>
        <div className="ai-title"><span className="ai-icon"><Sparkles size={19} /></span><div><span className="eyebrow">YOUR STYLE BRIEF</span><h2>Set the scene.</h2></div></div>
        <div className="weather-panel" aria-live="polite">
          <div className="weather-panel-heading"><CloudSun size={17} /><span><b>Weather nearby</b><small>Live conditions for your outfit</small></span></div>
          {weatherLoading && <p className="weather-status" role="status">Checking weather…</p>}
          {weatherReport && <div className="weather-current">
            <div><b>{weatherReport.locationLabel}</b><span>{weatherReport.condition}</span></div>
            <strong>{Math.round(weatherReport.temperatureC)}°C</strong>
            <small>{weatherReport.precipitationMm.toFixed(1)} mm precipitation · {Math.round(weatherReport.windKmh)} km/h wind</small>
          </div>}
          {!weatherReport && !weatherLoading && <p className="weather-status">Use your location or search a city. No live conditions are shown until fetched.</p>}
          {weatherError && <p className="weather-error" role="alert">{weatherError}</p>}
          <div className="weather-actions">
            <Button type="button" variant="outline" disabled={weatherLoading} onClick={requestCurrentLocation}><LocateFixed size={14} /> Use my location</Button>
            <div className="weather-city-search">
              <input aria-label="Search for a city" className="form-control" value={cityQuery} onChange={(event) => setCityQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); void searchCity() } }} placeholder="Search city" disabled={weatherLoading} />
              <Button type="button" variant="outline" disabled={weatherLoading} onClick={() => void searchCity()} aria-label="Search city"><Search size={14} /> Search</Button>
            </div>
          </div>
          {cityResults.length > 0 && <div className="weather-city-results" aria-label="Matching cities">{cityResults.map((city) => <button key={city.id} type="button" disabled={weatherLoading} onClick={() => void loadWeather(city.latitude, city.longitude, city.label)}><MapPin size={13} />{city.label}</button>)}</div>}
          <label className="weather-manual"><span className="field-label">Manual weather selection <span className="optional">Fallback or override</span></span><select aria-label="Manual weather selection" className="form-control" value={manualWeather} onChange={(event) => setManualWeather(event.target.value)} disabled={weatherLoading}><option value="">{weatherReport ? 'Use live conditions' : 'Choose manually or fetch live'}</option>{['Cool', 'Mild', 'Warm', 'Rainy', 'Windy'].map((entry) => <option key={entry}>{entry}</option>)}</select></label>
          <small className="weather-attribution">Forecast and city search: Open-Meteo · reverse city lookup: OpenStreetMap. Location is not saved.</small>
          <small className="field-hint">{manualWeather ? 'Your manual condition is being used.' : weatherReport ? 'Live temperature and precipitation affect the weather score; your season selection is scored separately.' : 'If live weather is unavailable, choose a condition manually.'}</small>
        </div>
        <label><span className="field-label">What’s the occasion?</span><select aria-label="Occasion" required className="form-control" value={occasion} onChange={(event) => setOccasion(event.target.value)}><option value="">Choose an occasion</option>{['Everyday', 'Work or study', 'Dinner', 'A special event', 'A day outside'].map((entry) => <option key={entry}>{entry}</option>)}</select></label>
        <label><span className="field-label">What feels like you?</span><select aria-label="Aesthetic" required className="form-control" value={aesthetic} onChange={(event) => setAesthetic(event.target.value)}><option value="">Choose an aesthetic</option>{['Minimal & considered', 'Relaxed & easy', 'Soft & romantic', 'Playful & expressive', 'Classic & timeless'].map((entry) => <option key={entry}>{entry}</option>)}</select></label>
        <label><span className="field-label">Which season?</span><select aria-label="Season" required className="form-control" value={season} onChange={(event) => setSeason(event.target.value)}><option value="">Choose a season</option>{['Spring', 'Summer', 'Autumn', 'Winter'].map((entry) => <option key={entry}>{entry}</option>)}</select></label>
        <label><span className="field-label">Colors to wear <span className="optional">Optional</span></span><input aria-label="Preferred colors" className="form-control" value={colors} onChange={(event) => setColors(event.target.value)} placeholder="e.g. black, cream, olive" /><small className="field-hint">Separate colors with commas; recommendations use closet color labels.</small></label>
        {modelStatus === 'loading' && <small className="field-hint" role="status">Loading the bundled synthetic outfit model…</small>}
        {modelStatus === 'fallback' && <small className="field-hint" role="status">The trained model is unavailable; rule-based ranking will be used.</small>}
        <Button type="submit" disabled={!canGenerate || modelStatus === 'loading'}><Sparkles size={16} /> {generated ? 'Regenerate outfits' : 'Find my outfits'}</Button>
      </form>
      <div className={`ai-result ${generated ? 'ai-result-populated' : ''}`}>
        {!generated && <div className="ai-prompt"><span className="prompt-sparkle">✳</span><span className="eyebrow">A THOUGHTFUL START</span><h2>Getting dressed<br />should feel like you.</h2><p>Choose an occasion, aesthetic, season, weather, and optional colors. Style Me will combine only photographed pieces from your wardrobe.</p><div className="brief-chips">{occasion && <span>{occasion}</span>}{aesthetic && <span>{aesthetic}</span>}{season && <span>{season}</span>}{activeWeather && <span>{weatherReport && !manualWeather ? `${weatherReport.condition} · ${Math.round(weatherReport.temperatureC)}°C` : activeWeather}</span>}</div></div>}
        {generated && generated.outfits.length > 0 && <div className="style-results">
          <div className="style-results-heading"><div><span className="eyebrow">FROM YOUR WARDROBE</span><h2>{generated.outfits.length} complete {generated.outfits.length === 1 ? 'look' : 'looks'}</h2></div><Button type="button" variant="outline" className="style-regenerate" onClick={submitBrief}><RefreshCw size={14} /> Regenerate</Button></div>
          <p className="style-score-note">{trainedModel ? 'Synthetic-data LogisticRegression ranking · simulated preference prediction, not personal behavior.' : modelStatus === 'loading' ? 'Trained model loading · rule-based compatibility fallback is active.' : `Trained model unavailable · rule-based compatibility fallback is active.${modelError ? ` ${modelError}` : ''}`} Rule-based score weights: {STYLE_SCORE_WEIGHTS.map((factor) => `${factor.label} ${factor.weight}%`).join(' · ')}</p>
          {generated.outfits.map((outfit, index) => <RecommendationCard key={outfit.key} outfit={outfit} number={index + 1} data={data} onSave={saveOutfit} onFeedback={saveFeedback} />)}
          {generated.outfits.length < 3 && <p className="style-availability-note">Only {generated.outfits.length} new distinct looks are available for this brief. Change a preference or add more photographed pieces to see more.</p>}
        </div>}
        {hasMissingCategories && <EmptyState icon={Shirt} title="A few categories are missing" body={`Add ${missingNeeds.join(' plus ')} with photos to build a complete look. Style Me only uses real pieces already in your wardrobe.`} action={<Link className="text-link" to="/wardrobe">Visit My Wardrobe <ArrowRight size={15} /></Link>} />}
        {noRecommendations && !hasMissingCategories && <EmptyState icon={Shirt} title="No new looks for this brief" body="There are no more distinct combinations to show. Change your occasion, colors, or other preferences to explore a different set." />}
      </div>
    </div>
    <p className="ai-footnote"><Sparkles size={14} /> Recommendations are local, metadata-based scores—not trained ML or a claim of personal fit. Feedback and saved looks stay in this browser.</p>
  </section>
}

function RecommendationCard({ outfit, number, data, onSave, onFeedback }) {
  const saved = data.looks.some((look) => look.recommendationKey === outfit.key)
  const feedback = data.styleFeedback?.[outfit.key]
  const displayedScore = outfit.modelScore ?? outfit.score
  return <article className="style-outfit-card">
    <div className="style-outfit-heading"><div><span className="eyebrow">LOOK {String(number).padStart(2, '0')}</span><h3>{displayedScore}<small>/100</small></h3></div><span className="style-score-label">{outfit.modelScore == null ? 'Rule compatibility' : 'Synthetic predicted preference'}</span></div>
    <div className="style-outfit-items">{outfit.items.map((item) => <div className="style-outfit-item" key={item.id}><div className="style-item-image"><img src={item.image} alt={item.name} /><span>{item.category}</span></div><b>{item.name}</b><small>{item.color || item.subcategory}</small></div>)}</div>
    <ul className="style-reasons">{outfit.explanation.map((reason) => <li key={reason}>{reason}</li>)}</ul>
    <details className="style-score-breakdown"><summary>See rule-based weighted breakdown</summary><ul>{outfit.factors.map((factor) => <li key={factor.key}><span>{factor.label} <small>{factor.score}/100 × {factor.weight}%</small></span><b>{factor.points}/{factor.weight}</b></li>)}</ul></details>
    <div className="style-outfit-actions"><Button type="button" variant="outline" onClick={() => onSave(outfit)}><Bookmark size={14} fill={saved ? 'currentColor' : 'none'} /> {saved ? 'Saved' : 'Save outfit'}</Button><div className="style-feedback" aria-label="Outfit feedback"><button type="button" aria-label="Looks like me" title="Looks like me" className={feedback === 'looks-like-me' ? 'feedback-selected' : ''} onClick={() => onFeedback(outfit, 'looks-like-me')}><ThumbsUp size={15} /></button><button type="button" aria-label="Not for me" title="Not for me" className={feedback === 'not-for-me' ? 'feedback-selected' : ''} onClick={() => onFeedback(outfit, 'not-for-me')}><ThumbsDown size={15} /></button></div></div>
  </article>
}

function Profile({ data, update, onModal }) {
  const location = useLocation()
  const personId = location.pathname.split('/')[2]
  const ownProfile = !personId || personId === 'me'
  const person = ownProfile ? data.profile : people.find((entry) => entry.id === personId)
  const [tab, setTab] = useState('Posts')
  if (!person) return <EmptyState title="Profile not found" body="This profile may have moved." />
  const ownPosts = ownProfile ? data.posts.filter((post) => post.author === 'me') : data.posts.filter((post) => post.author === personId)
  const savedPosts = ownProfile ? data.posts.filter((post) => data.saved.includes(post.id)) : []
  const posts = tab === 'Saved' ? savedPosts : ownPosts
  const followed = data.following.includes(personId)
  return <section><div className="profile-cover"><div className="cover-wordmark">closetea</div><span>THE CLOSET SOCIAL CLUB</span></div><div className="profile-main"><div className="profile-identity"><div className="profile-avatar">{person.initials}</div><div className="profile-identity-content"><div className="profile-title-row"><div><h1>{person.name}</h1><span>{person.handle}</span></div>{ownProfile ? <Button variant="outline" onClick={() => onModal({ type: 'edit-profile' })}><Settings2 size={15} /> Edit profile</Button> : <Button variant={followed ? 'outline' : 'primary'} onClick={() => update((current) => ({ ...current, following: followed ? current.following.filter((id) => id !== personId) : [...current.following, personId] }))}>{followed ? <><Check size={15} /> Following</> : 'Follow'}</Button>}</div><p>{person.bio}</p><div className="profile-stats"><span><b>{ownPosts.length}</b> posts</span><span><b>{person.followers == null ? '—' : person.followers + (followed ? 1 : 0)}</b> followers</span><span><b>{ownProfile ? data.following.length : '—'}</b> following</span></div><div className="tag-row card-tags">{(person.tags || ['Personal style']).map((tag) => <span key={tag}>{tag}</span>)}</div></div></div>
      {ownProfile && <div className="visibility-note"><span className={`visibility-indicator ${person.isPublic ? '' : 'private'}`} /><span>Profile <b>{person.isPublic ? 'public' : 'private'}</b></span><button onClick={() => update((current) => ({ ...current, profile: { ...current.profile, isPublic: !current.profile.isPublic } }))}>Make {person.isPublic ? 'private' : 'public'}</button><span className={`visibility-indicator ${person.wardrobePublic ? '' : 'private'}`} /><span>Wardrobe <b>{person.wardrobePublic ? 'public' : 'private'}</b></span><button onClick={() => update((current) => ({ ...current, profile: { ...current.profile, wardrobePublic: !current.profile.wardrobePublic } }))}>Make {person.wardrobePublic ? 'private' : 'public'}</button></div>}
      {ownProfile && <ProfileInsights data={data} />}
      <div className="tabs profile-tabs">{(ownProfile ? ['Posts', 'Saved'] : ['Posts']).map((item) => <button className={tab === item ? 'selected' : ''} key={item} onClick={() => setTab(item)}>{item}{item === 'Saved' && <span className="tab-count">{savedPosts.length}</span>}</button>)}</div>
      {posts.length ? <div className="profile-post-grid">{posts.map((post) => <article className="profile-post-tile" key={post.id}><span>{post.mood}</span><small>{post.likes} appreciations</small></article>)}</div> : <EmptyState icon={tab === 'Saved' ? Bookmark : LayoutGrid} title={tab === 'Saved' ? 'Your saved moments live here' : 'No posts just yet'} body={tab === 'Saved' ? 'Save a moment from the feed to come back to it later.' : ownProfile ? 'When you share a moment, it will find a home on your profile.' : 'There are no shared moments here yet.'} action={ownProfile && tab === 'Posts' && <Link className="text-link" to="/">Find a little inspiration <ArrowRight size={15} /></Link>} />}
    </div></section>
}

function ProfileInsights({ data }) {
  const activity = [
    { day: 'M', value: data.posts.filter((post) => post.author === 'me').length },
    { day: 'T', value: 0 }, { day: 'W', value: 0 }, { day: 'T', value: 0 }, { day: 'F', value: 0 }, { day: 'S', value: 0 }, { day: 'S', value: 0 },
  ]
  return <div className="insights-card"><div><span className="eyebrow">YOUR INSIGHTS</span><h3>A little look at your closet</h3><p>Based on your activity in this demo.</p></div><div className="insight-metric"><b>{data.items.length}</b><span>pieces in wardrobe</span></div><div className="insight-metric"><b>{data.saved.length}</b><span>moments saved</span></div><div className="insight-chart"><span>Posts this week</span><div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><BarChart data={activity} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}><CartesianGrid vertical={false} stroke="#eee9e2" /><XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: '#9a9289', fontSize: 10 }} /><YAxis hide allowDecimals={false} /><Tooltip cursor={{ fill: '#f3efea' }} /><Bar dataKey="value" fill="#a6ad9c" radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer></div></div></div>
}

function Modal({ modal, onClose, data, update }) {
  const [name, setName] = useState('')
  const [category, setCategory] = useState(categories[0])
  const [brand, setBrand] = useState('')
  const [image, setImage] = useState('')
  const [caption, setCaption] = useState('')
  const [postCategory, setPostCategory] = useState('Tops')
  const [postItemIds, setPostItemIds] = useState([])
  const [copyStatus, setCopyStatus] = useState('')
  const [profileName, setProfileName] = useState(data.profile.name)
  const [bio, setBio] = useState(data.profile.bio)
  const [comment, setComment] = useState('')
  const post = modal.post
  const saveItem = (e) => {
    e.preventDefault()
    if (!name.trim()) return
    update((current) => ({ ...current, items: [{ id: crypto.randomUUID(), ownerId: 'me', visibility: 'private', name: name.trim(), category, brand: brand.trim(), gender: 'Unisex', image, createdAt: new Date().toISOString() }, ...current.items] }))
    onClose()
  }
  const sharePost = (e) => {
    e.preventDefault()
    if (!caption.trim() || !postItemIds.length) return
    update((current) => ({ ...current, posts: [{ id: crypto.randomUUID(), author: 'me', date: 'Just now', caption: caption.trim(), mood: caption.trim().slice(0, 42), itemIds: postItemIds, likes: 0, comments: 0 }, ...current.posts] }))
    onClose()
  }
  const copyShareLink = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard is unavailable.')
      await navigator.clipboard.writeText(`${modal.shareText}\n${modal.shareUrl}`)
      setCopyStatus('Copied.')
    } catch {
      setCopyStatus('Select the link above to copy it.')
    }
  }
  const addComment = (e) => {
    e.preventDefault()
    if (!comment.trim()) return
    update((current) => ({ ...current, comments: { ...current.comments, [post.id]: [...(current.comments[post.id] || []), comment.trim()] } }))
    setComment('')
  }
  const availablePostItems = data.items.filter((item) => item.image && !item.reviewStatus?.startsWith('needs source'))
  const visiblePostItems = availablePostItems.filter((item) => item.category === postCategory)
  const togglePostItem = (id) => setPostItemIds((current) => current.includes(id)
    ? current.filter((entry) => entry !== id)
    : current.length < 6 ? [...current, id] : current)
  let title = modal.type === 'add-item' ? 'Add a piece' : modal.type === 'compose' ? 'Share a look' : modal.type === 'comments' ? 'Comments' : modal.type === 'edit-profile' ? 'Your profile' : modal.type === 'item-detail' ? modal.item.name : modal.type === 'post-detail' ? 'The look' : modal.type === 'share-post' ? 'Share post' : modal.type === 'notice' ? 'Notifications' : 'A little note'
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><div className={`modal-card ${modal.type === 'compose' ? 'modal-card-compose' : ''}`}><div className="modal-heading"><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close"><X size={19} /></button></div>
    {modal.type === 'add-item' && <form className="modal-form" onSubmit={saveItem}><div className="upload-box"><input type="file" accept="image/*" onChange={(event) => { const file = event.target.files?.[0]; if (!file) return; const reader = new FileReader(); reader.onload = () => setImage(String(reader.result)); reader.readAsDataURL(file) }} /><span>{image ? <img src={image} alt="Selected item preview" /> : <><ImagePlus size={23} /><b>Add a photo</b><small>Optional · saved only in this browser</small></>}</span></div><label><span className="field-label">Piece name</span><input className="form-control" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Give your piece a name" /></label><label><span className="field-label">Category</span><select className="form-control" value={category} onChange={(e) => setCategory(e.target.value)}>{categories.map((entry) => <option key={entry}>{entry}</option>)}</select></label><label><span className="field-label">Brand <span className="optional">Optional</span></span><input className="form-control" value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Add a brand" /></label><Button type="submit"><Plus size={15} /> Add to wardrobe</Button></form>}
    {modal.type === 'item-detail' && <div className="item-detail">{modal.item.image && <img src={modal.item.image} alt={modal.item.name} />}<span className="eyebrow">{modal.item.category} · {modal.item.gender || 'Unisex'}</span><p className="item-color">{modal.item.color || 'No color added'}</p><p className="item-description">{modal.item.description || modal.item.brand || 'No description added'}</p>{modal.item.reviewStatus?.startsWith('needs source') && <p className="image-review-warning" role="note">This crop is incomplete. Its original screenshot was unavailable, so no missing garment detail has been recreated.</p>}<Button variant="outline" onClick={() => { update((current) => ({ ...current, items: current.items.filter((entry) => entry.id !== modal.item.id) })); onClose() }}>Remove from wardrobe</Button></div>}
    {modal.type === 'compose' && <form className="modal-form look-compose" onSubmit={sharePost}>
      <label><span className="field-label">Caption</span><textarea className="form-control textarea" maxLength={180} required value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Say something about the look…" /></label>
      <div className="look-piece-picker"><div className="field-label">Pieces in this look <span className="optional">{postItemIds.length}/6</span></div>
        <div className="look-piece-tabs">{categories.map((entry) => <button type="button" key={entry} className={postCategory === entry ? 'selected' : ''} onClick={() => setPostCategory(entry)}>{entry}</button>)}</div>
        {visiblePostItems.length ? <div className="look-piece-options">{visiblePostItems.map((item) => <button type="button" key={item.id} className={postItemIds.includes(item.id) ? 'look-piece-selected' : ''} aria-pressed={postItemIds.includes(item.id)} onClick={() => togglePostItem(item.id)}><img src={item.image} alt="" /><span>{item.name}</span>{postItemIds.includes(item.id) && <Check size={14} />}</button>)}</div> : <p className="modal-intro">No photographed {postCategory.toLowerCase()} in your wardrobe.</p>}
      </div>
      {postItemIds.length > 0 && <div className="look-piece-summary">{postItemIds.map((id) => { const item = data.items.find((entry) => entry.id === id); return item && <span key={id}>{item.name}</span> })}</div>}
      {!availablePostItems.length && <p className="modal-intro">Add a photographed piece to your wardrobe before sharing a look.</p>}
      <Button type="submit" disabled={!caption.trim() || !postItemIds.length}><Share2 size={15} /> Share look</Button>
    </form>}
    {modal.type === 'comments' && <><div className="comments-list">{(data.comments[post.id] || []).length ? data.comments[post.id].map((entry, index) => <div className="comment-row" key={index}><span className="comment-avatar">{data.profile.initials}</span><p><b>{data.profile.handle}</b>{entry}</p></div>) : <p className="no-comments">No comments yet.</p>}</div><form className="comment-form" onSubmit={addComment}><input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Add a comment…" /><button type="submit" disabled={!comment.trim()} aria-label="Post comment"><Send size={16} /></button></form></>}
    {modal.type === 'post-detail' && <div className="post-detail"><OutfitFlatlay items={modal.items || []} /><p><b>{modal.person.handle}</b> {post.caption}</p></div>}
    {modal.type === 'share-post' && <div className="share-post-content"><p>{modal.shareText}</p><input aria-label="Post link" className="form-control" readOnly value={modal.shareUrl} onFocus={(event) => event.currentTarget.select()} /><Button variant="outline" onClick={() => void copyShareLink()}><Share2 size={14} /> Copy post link</Button>{copyStatus && <small role="status">{copyStatus}</small>}</div>}
    {modal.type === 'edit-profile' && <form className="modal-form" onSubmit={(e) => { e.preventDefault(); update((current) => ({ ...current, profile: { ...current.profile, name: profileName.trim() || current.profile.name, bio: bio.trim() } })); onClose() }}><label><span className="field-label">Display name</span><input className="form-control" value={profileName} onChange={(e) => setProfileName(e.target.value)} /></label><label><span className="field-label">Bio</span><textarea className="form-control textarea" maxLength={140} value={bio} onChange={(e) => setBio(e.target.value)} /></label><Button type="submit">Save changes</Button></form>}
    {modal.type === 'notice' && <div className="notice-body"><span className="empty-icon"><Bell size={20} /></span><p>You’re all caught up. New notes from your circle will show here.</p><Button variant="outline" onClick={onClose}>Lovely</Button></div>}
    {modal.type === 'wardrobe-help' && <div className="notice-body"><span className="empty-icon"><SlidersHorizontal size={20} /></span><p>Choose a category above to filter your closet, or search by piece name. Your wardrobe is private by default.</p><Button variant="outline" onClick={onClose}>Got it</Button></div>}
    {modal.type === 'post-menu' && <div className="notice-body"><p>Save this look?</p><Button variant="outline" onClick={() => { update((current) => ({ ...current, saved: current.saved.includes(post.id) ? current.saved : [...current.saved, post.id] })); onClose() }}><Bookmark size={15} /> Save post</Button></div>}
  </div></div>
}

export default App
