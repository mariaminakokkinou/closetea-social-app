import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowDownUp, ArrowLeft, ArrowRight, Bell, Bookmark, Check, ChevronDown, ChevronLeft, ChevronRight,
  CircleHelp, CloudSun, Compass, Heart, ImagePlus, LayoutGrid, LocateFixed, LogOut, MapPin, Menu, MessageCircle,
  LockKeyhole, Plus, RefreshCw, Search, Send, Settings2, Share2, Shirt, SlidersHorizontal, Smile, Sparkles, ThumbsDown, ThumbsUp, UserPlus, UserRound, Users, X,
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
const getPeople = (demoData) => [...people, ...(demoData?.profiles || [])]
const getLikeCount = (post) => Array.isArray(post.likes) ? post.likes.length : post.likes || 0
const getCommentCount = (post, localComments = []) => (Array.isArray(post.comments) ? post.comments.length : post.comments || 0) + localComments.length
const NEW_ITEM_DURATION = 7 * 24 * 60 * 60 * 1000
const getItemUploadTime = (item) => Date.parse(item.uploadDate || item.createdAt || '')
const isNewItem = (item, now = Date.now()) => {
  const uploadedAt = getItemUploadTime(item)
  return Number.isFinite(uploadedAt) && now >= uploadedAt && now < uploadedAt + NEW_ITEM_DURATION
}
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
  events: [],
  messages: {},
  conversations: [],
  messagingSeeded: false,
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

function useNewItemClock(items) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const nextBoundary = items
      .flatMap((item) => {
        const uploadedAt = getItemUploadTime(item)
        return Number.isFinite(uploadedAt) ? [uploadedAt, uploadedAt + NEW_ITEM_DURATION] : []
      })
      .filter((timestamp) => timestamp > now)
      .sort((first, second) => first - second)[0]
    if (!nextBoundary) return undefined
    const timer = window.setTimeout(
      () => setNow(Date.now()),
      Math.min(nextBoundary - now, 2147483647),
    )
    return () => window.clearTimeout(timer)
  }, [items, now])
  return now
}

function createEvent(type, actorId, targetId, details = {}) {
  return {
    id: crypto.randomUUID(),
    type,
    actorId,
    targetId,
    createdAt: new Date().toISOString(),
    ...details,
  }
}

function Avatar({ person, size = 'md' }) {
  return <span className={`avatar avatar-${size} ${person.group ? 'avatar-group' : ''}`} aria-hidden="true">{person.avatar ? <img src={person.avatar} alt="" /> : person.initials}</span>
}

function Button({ children, variant = 'primary', className = '', ...props }) {
  return <button className={`button button-${variant} ${className}`} {...props}>{children}</button>
}

function App({ catalog, catalogIssues, demoData }) {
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
  const trackToggle = (key, id, eventType, targetId, postId) => update((current) => {
    const active = current[key].includes(id)
    const events = current.events || []
    const nextEvents = active
      ? events.filter((event) => !(event.type === eventType && event.actorId === 'me' && event.targetId === targetId && (!postId || event.postId === postId)))
      : [...events, createEvent(eventType, 'me', targetId, postId ? { postId } : {})]
    return {
      ...current,
      [key]: active ? current[key].filter((value) => value !== id) : [...current[key], id],
      events: nextEvents,
    }
  })
  const follow = (id) => trackToggle('following', id, 'follow', id)
  const toggleLike = (id) => {
    const post = demoData?.posts.find((entry) => entry.id === id) || data.posts.find((entry) => entry.id === id)
    trackToggle('liked', id, 'like', post?.author || 'me', id)
  }
  const toggleSave = (id) => {
    const post = demoData?.posts.find((entry) => entry.id === id) || data.posts.find((entry) => entry.id === id)
    trackToggle('saved', id, 'save', post?.author || 'me', id)
  }
  const recordEvent = (type, targetId, details = {}) => update((current) => ({
    ...current,
    events: [...(current.events || []), createEvent(type, 'me', targetId, details)],
  }))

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
          <Route path="/" element={<Feed catalog={catalog} data={data} demoData={demoData} onProfile={navigateProfile} onLike={toggleLike} onSave={toggleSave} onFollow={follow} onModal={setModal} />} />
          <Route path="/wardrobe" element={<Wardrobe data={data} update={update} onModal={setModal} catalogIssues={catalogIssues} />} />
          <Route path="/studio" element={<Studio data={data} update={update} demoData={demoData} onProfile={navigateProfile} />} />
          <Route path="/discover" element={<Discover data={data} demoData={demoData} onFollow={follow} onProfile={navigateProfile} />} />
          <Route path="/messages" element={<Messages data={data} update={update} demoData={demoData} onProfile={navigateProfile} onModal={setModal} />} />
          <Route path="/style-me" element={<StyleMe data={data} update={update} />} />
          <Route path="/profile" element={<Profile data={data} update={update} catalog={catalog} demoData={demoData} onModal={setModal} onFollow={follow} onEvent={recordEvent} />} />
          <Route path="/profile/:personId" element={<Profile data={data} update={update} catalog={catalog} demoData={demoData} onModal={setModal} onFollow={follow} onEvent={recordEvent} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </main>
    {modal && <Modal modal={modal} onClose={() => setModal(null)} data={data} update={update} demoData={demoData} />}
  </div>
}

function PageHeading({ eyebrow, title, subtitle, action }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{action}</div>
}

function Feed({ catalog, data, demoData, onProfile, onLike, onSave, onFollow, onModal }) {
  const [tab, setTab] = useState('For you')
  const [shareNotice, setShareNotice] = useState('')
  const [visibleCount, setVisibleCount] = useState(24)
  const allPeople = useMemo(() => getPeople(demoData), [demoData])
  const peopleById = useMemo(() => new Map(allPeople.map((person) => [person.id, person])), [allPeople])
  const demoItems = demoData?.items || []
  const posts = useMemo(() => {
    const visibleDemoPosts = (demoData?.posts || [])
      .filter((post) => post.visibility === 'public' && peopleById.get(post.author)?.isPublic)
      .sort((first, second) => Date.parse(second.createdAt) - Date.parse(first.createdAt))
    const combined = [...data.posts, ...visibleDemoPosts]
    return tab === 'Following' ? combined.filter((post) => data.following.includes(post.author)) : combined
  }, [data.posts, data.following, demoData, peopleById, tab])
  const catalogById = useMemo(() => new Map([...catalog, ...demoItems].map((item) => [item.id, item])), [catalog, demoItems])
  const visiblePosts = posts.slice(0, visibleCount)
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
      {posts.length ? <><div className="post-grid">{visiblePosts.map((post) => {
        const person = peopleById.get(post.author) || data.profile
        const postItems = (post.itemIds || []).map((id) => catalogById.get(id)).filter((item) => item?.image && !item.reviewStatus?.startsWith('needs source'))
        const liked = data.liked.includes(post.id)
        const saved = data.saved.includes(post.id)
        const likeCount = getLikeCount(post) + (liked ? 1 : 0)
        const commentCount = getCommentCount(post, data.comments[post.id] || [])
        const openProfile = () => onProfile(post.author === 'me' ? 'me' : person.id)
        return <article className="post-card" id={`post-${post.id}`} key={post.id}>
          <div className="post-head"><button className="post-person" onClick={openProfile}><Avatar person={person} /><span><b>{person.handle}</b><small>{post.date}</small></span></button><button className="post-more" onClick={() => onModal({ type: 'post-menu', post })} aria-label="More post options">···</button></div>
          <button className="post-image-button" onClick={() => onModal({ type: 'post-detail', post, person, items: postItems })} aria-label={`View ${person.name}'s outfit`}><OutfitFlatlay items={postItems} /></button>
          {post.sponsored && <span className="sponsored-label">Brand collaboration · {post.brandName}</span>}
          <div className="post-actions">
            <button className={liked ? 'action-active' : ''} onClick={() => onLike(post.id)} aria-label={liked ? 'Unlike post' : 'Like post'}><Heart size={21} fill={liked ? 'currentColor' : 'none'} /></button>
            <button onClick={() => onModal({ type: 'comments', post })} aria-label="Open comments"><MessageCircle size={19} /><span>{commentCount}</span></button>
            <button onClick={() => void sharePost(post, person)} aria-label="Share post"><Share2 size={19} /></button>
            <button className={`save-action ${saved ? 'action-active' : ''}`} onClick={() => onSave(post.id)} aria-label={saved ? 'Unsave post' : 'Save post'}><Bookmark size={19} fill={saved ? 'currentColor' : 'none'} /></button>
          </div>
          <div className="post-copy"><b className="post-like-count">{likeCount.toLocaleString()} likes</b><p><button onClick={openProfile}>{person.handle}</button> {post.caption}</p><button className="post-comments-link" onClick={() => onModal({ type: 'comments', post })}>{commentCount ? `View all ${commentCount} comments` : 'Add a comment'}</button></div>
        </article>
      })}</div>{visibleCount < posts.length && <Button variant="outline" className="feed-load-more" onClick={() => setVisibleCount((count) => count + 24)}>Load more looks</Button>}</> : <div className="feed-empty"><p>No looks here yet.</p><Link className="text-link" to="/discover">Find people <ArrowRight size={15} /></Link></div>}
    </section>
    <aside className="feed-aside">
      <div className="aside-card discover-card"><div className="aside-head"><h3>Suggested</h3><Link to="/discover">See all</Link></div>{allPeople.filter((person) => (!person.isSynthetic || person.isPublic) && !data.following.includes(person.id)).slice(0, 3).map((person) => <div className="mini-person" key={person.id}><button className="mini-person-main" onClick={() => onProfile(person.id)}><Avatar person={person} size="sm" /><span><b>{person.handle}</b><small>{person.tags[0]}</small></span></button><button className="follow-pill" onClick={() => onFollow(person.id)}>Follow</button></div>)}</div>
    </aside>
  </div>
}

function OutfitFlatlay({ items }) {
  return <div className="outfit-flatlay">{items.length ? items.slice(0, 6).map((item, index) => <img loading="lazy" className={`flatlay-item flatlay-position-${index}`} key={`${item.id}-${index}`} src={item.image} alt={item.name} />) : <span className="flatlay-unavailable">Look image unavailable</span>}</div>
}

function EmptyState({ icon: Icon = Sparkles, title, body, action }) {
  return <div className="empty-state"><span className="empty-icon"><Icon size={22} strokeWidth={1.5} /></span><h3>{title}</h3><p>{body}</p>{action}</div>
}

function Wardrobe({ data, update, onModal, catalogIssues }) {
  const [category, setCategory] = useState('All pieces')
  const [gender, setGender] = useState('All styles')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('Recently added')
  const newItemNow = useNewItemClock(data.items)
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
    {filtered.length ? <div className="wardrobe-grid">{filtered.map((item) => <button className="wardrobe-item" key={item.id} onClick={() => onModal({ type: 'item-detail', item })}><div className="item-visual">{item.image ? <img loading="lazy" src={item.image} alt={item.name} /> : <Shirt size={35} strokeWidth={1} />}<span>{item.category}</span>{isNewItem(item, newItemNow) && <span className="new-item-badge">NEW</span>}{item.reviewStatus?.startsWith('needs source') && <span className="review-badge">Source image needed</span>}</div><strong>{item.name}</strong><small>{item.color || item.brand || 'No color added'} · {item.gender || 'Unisex'}</small></button>)}</div> : <EmptyState icon={Shirt} title={query || gender !== 'All styles' ? 'No pieces found' : category === 'All pieces' ? 'Your wardrobe starts here' : `No ${category.toLowerCase()} yet`} body={query || gender !== 'All styles' ? 'Try another search or filter to see more pieces.' : category === 'All pieces' ? 'Add a piece whenever you are ready.' : `No imported pieces in ${category.toLowerCase()} yet. Add an item when you find one.`} action={!query && <Button variant="outline" onClick={() => onModal({ type: 'add-item' })}><Plus size={16} /> Add item</Button>} />}
    <div className="wardrobe-foot"><span>{filtered.length} {filtered.length === 1 ? 'piece' : 'pieces'} in view</span><span>Your wardrobe is private by default.</span></div>
  </section>
}

function Studio({ data, update, demoData, onProfile }) {
  const [tab, setTab] = useState('Create a Look')
  const [selectedOwner, setSelectedOwner] = useState('me')
  const [selectedItems, setSelectedItems] = useState([])
  const [suggestionFor, setSuggestionFor] = useState(null)
  const [lookTitle, setLookTitle] = useState('')
  const [occasion, setOccasion] = useState('')
  const [requestText, setRequestText] = useState('')
  const [requestOccasion, setRequestOccasion] = useState('')
  const allPeople = getPeople(demoData)
  const accessible = selectedOwner === 'me'
    ? data.items.filter((item) => !item.ownerId || item.ownerId === 'me')
    : (demoData?.items || []).filter((item) => item.ownerId === selectedOwner && item.visibility === 'public')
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
        <label className="field-label">Build from</label><select className="form-control" value={selectedOwner} onChange={(e) => { setSelectedOwner(e.target.value); setSelectedItems([]) }}><option value="me">My wardrobe</option><optgroup label="Public wardrobes">{allPeople.filter((person) => person.wardrobePublic && (!person.isSynthetic || person.isPublic)).map((person) => <option value={person.id} key={person.id}>{person.name} · public wardrobe</option>)}</optgroup></select>
        <div className="builder-canvas"><div className="canvas-orbit"><Sparkles size={20} strokeWidth={1.3} /></div><span className="eyebrow">YOUR LOOK, YOUR WAY</span><h3>{lookTitle || 'A blank canvas'}</h3><p>{accessible.length ? `${selectedItems.length} of ${accessible.length} pieces selected.` : selectedOwner === 'me' ? 'Add pieces to your wardrobe to start styling them here.' : 'This public wardrobe has no pieces to style just yet.'}</p><div className="canvas-items">{selectedItems.length ? accessible.filter((item) => selectedItems.includes(item.id)).slice(0, 5).map((item) => <span key={item.id} title={item.name}>{item.image ? <img src={item.image} alt="" /> : <Shirt size={17} />}</span>) : <><span><Shirt size={18} /></span><span><Shirt size={18} /></span><span><Plus size={17} /></span></>}</div>{!accessible.length && <Link className="text-link" to={selectedOwner === 'me' ? '/wardrobe' : '/discover'}>{selectedOwner === 'me' ? 'Add wardrobe pieces' : 'Explore people'} <ArrowRight size={15} /></Link>}</div>
        {accessible.length > 0 && <div className="builder-piece-list"><span className="field-label">Choose pieces</span>{accessible.map((item) => <button type="button" key={item.id} className={`builder-piece ${selectedItems.includes(item.id) ? 'piece-selected' : ''}`} onClick={() => setSelectedItems((current) => current.includes(item.id) ? current.filter((id) => id !== item.id) : [...current, item.id])}><span className="piece-check">{selectedItems.includes(item.id) && <Check size={12} />}</span>{item.name}<small>{item.category}</small></button>)}</div>}
        <div className="form-two"><label><span className="field-label">Look name</span><input className="form-control" value={lookTitle} onChange={(e) => setLookTitle(e.target.value)} placeholder="e.g. A slow Sunday" /></label><label><span className="field-label">Occasion <span className="optional">Optional</span></span><select className="form-control" value={occasion} onChange={(e) => setOccasion(e.target.value)}><option value="">Choose an occasion</option>{['Everyday', 'Work', 'Dinner', 'Weekend', 'A special moment'].map((item) => <option key={item}>{item}</option>)}</select></label></div>
        <Button onClick={saveLook} disabled={!lookTitle.trim()}><Bookmark size={15} /> {suggestionFor ? 'Submit look suggestion' : 'Save look draft'}</Button>
      </div>
      <div className="studio-side"><div className="studio-tip"><Sparkles size={18} /><span className="eyebrow">GOOD TO KNOW</span><h3>Make it personal.</h3><p>Choose pieces from your closet, or browse the public wardrobes of friends you follow. Your look drafts stay yours until you share them.</p></div><div className="saved-looks"><h3>Your look drafts <span>{data.looks.length}</span></h3>{data.looks.length ? data.looks.map((look) => <div className="draft-row" key={look.id}><span className="draft-icon"><Bookmark size={15} /></span><span><b>{look.title}</b><small>{look.occasion || 'No occasion'} · {look.source === 'style-me' ? 'Saved outfit' : 'Draft'}</small></span><ChevronRight size={16} /></div>) : <p>No drafts yet. Your first idea can start here.</p>}</div></div>
    </div> : <div className="requests-layout">
      <form className="request-form" onSubmit={submitRequest}><div className="request-form-head"><span className="eyebrow">ASK YOUR PEOPLE</span><h2>What are you getting dressed for?</h2><p>Share a moment and let your friends help you find a look.</p></div><label><span className="field-label">The occasion</span><select className="form-control" required value={requestOccasion} onChange={(e) => setRequestOccasion(e.target.value)}><option value="">Select an occasion</option>{['Dinner with friends', 'A day at university', 'An interview', 'A weekend away', 'Something else'].map((item) => <option key={item}>{item}</option>)}</select></label><label><span className="field-label">A little more detail</span><textarea className="form-control textarea" maxLength={220} value={requestText} onChange={(e) => setRequestText(e.target.value)} placeholder="What are you hoping to feel like? Any details your friends should know?" required /></label><div className="request-form-footer"><span>Only wardrobes you’re allowed to see can be used.</span><Button type="submit"><Send size={15} /> Share request</Button></div></form>
      <div className="request-feed"><div className="request-feed-heading"><span className="eyebrow">FROM YOUR CIRCLE</span><span>{data.requests.length} requests</span></div>{data.requests.length ? data.requests.map((request) => { const requester = allPeople.find((person) => person.id === request.ownerId); return <RequestCard key={request.id} request={request} requester={request.ownerId === 'me' ? data.profile : requester} data={data} update={update} onSuggest={() => { setSuggestionFor(request.id); setLookTitle(`A look for ${request.occasion.toLowerCase()}`); setSelectedOwner(request.ownerId === 'me' ? 'me' : requester?.id || 'me'); setSelectedItems([]); setTab('Create a Look') }} /> }) : <EmptyState icon={MessageCircle} title="No requests just yet" body="Create the first one and invite your circle into the conversation." />}</div>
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

function Discover({ data, demoData, onFollow, onProfile }) {
  const [query, setQuery] = useState('')
  const allPeople = getPeople(demoData).filter((person) => !person.isSynthetic || person.isPublic)
  const filtered = allPeople.filter((person) => `${person.name} ${person.handle} ${person.tags.join(' ')}`.toLowerCase().includes(query.toLowerCase()))
  return <section><PageHeading eyebrow="FIND YOUR PEOPLE" title="Discover" subtitle="Good style is personal. Find the people who get yours." /><label className="search-field discover-search"><Search size={17} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search names or aesthetics" /></label><div className="tag-row">{['All people', 'Minimal', 'Vintage', 'Earth tones', 'Relaxed tailoring'].map((tag, index) => <button key={tag} className={index === 0 ? 'tag-active' : ''} onClick={() => setQuery(index ? tag : '')}>{tag}</button>)}</div><div className="people-grid">{filtered.map((person) => { const followerCount = person.isSynthetic ? (demoData?.relationshipCounts?.[person.id]?.followers ?? person.followerIds.length) + (data.following.includes(person.id) ? 1 : 0) : person.followers; return <article className="person-card" key={person.id}><button className="person-profile-open" onClick={() => onProfile(person.id)}><Avatar person={person} size="lg" /><span className="person-name">{person.name} {person.influencer && <span className="creator-badge">Creator</span>}</span><span className="person-handle">{person.handle}</span></button><p>{person.bio}</p><div className="tag-row card-tags">{person.tags.map((tag) => <span key={tag}>{tag}</span>)}</div><div className="person-card-bottom"><span>{followerCount.toLocaleString()} followers</span><button className={`follow-pill ${data.following.includes(person.id) ? 'is-following' : ''}`} onClick={() => onFollow(person.id)}>{data.following.includes(person.id) ? <><Check size={13} /> Following</> : 'Follow'}</button></div></article> })}</div>{!filtered.length && <EmptyState icon={Search} title="No one by that name" body="Try searching another name or aesthetic." />}</section>
}

function buildMessageSeed(demoData) {
  const syntheticPeople = demoData?.profiles || []
  const peopleByUsername = new Map(syntheticPeople.map((person) => [person.username, person]))
  const reference = Date.parse(demoData?.referenceTime || '') || Date.now()
  const conversations = []
  const messages = {}

  const addConversation = ({ id, participantIds, groupName, initials, unreadCount = 0, lines }) => {
    const thread = lines.map(([from, text, daysAgo, hour], index) => ({
      id: `${id}-seed-${index + 1}`,
      from,
      text,
      createdAt: new Date(reference - daysAgo * 86400000 + (hour - 12) * 3600000 + index * 60000).toISOString(),
      seen: from === 'me',
    }))
    messages[id] = thread
    conversations.push({
      id,
      participantIds: ['me', ...participantIds],
      groupName,
      initials,
      unreadCount,
      updatedAt: thread.at(-1)?.createdAt || new Date(reference).toISOString(),
      seeded: true,
    })
  }

  const directMessages = [
    {
      username: 'chaniwk', id: 'dm-chaniwk', unreadCount: 0,
      lines: [
        ['demo-101', 'I have a client lunch and dinner after. Which blazer would you keep?', 2, 8],
        ['me', 'The softer brown one. It looks polished without feeling too serious.', 2, 8],
        ['demo-101', 'Exactly what I needed. I’ll wear the burgundy knit under it.', 2, 9],
        ['me', 'Loafers and you’re set.', 1, 18],
      ],
    },
    {
      username: 'sophiaathanasiou_', id: 'dm-sophiaathanasiou_', unreadCount: 2,
      lines: [
        ['me', 'Are you doing the early Pilates class tomorrow?', 1, 17],
        ['demo-102', 'Yes. Taking the grey set and the oversized zip-up for after.', 1, 17],
        ['me', 'Good call, it’s chilly on the walk back.', 1, 18],
        ['demo-102', 'Coffee after? I’ll bring the extra hair ties ☕', 0, 9],
      ],
    },
    {
      username: 'antonis_thomais', id: 'dm-antonis_thomais', unreadCount: 1,
      lines: [
        ['demo-103', 'Dinner is smart casual, apparently. Linen shirt or polo?', 3, 12],
        ['me', 'Linen shirt, sleeves rolled once. Keep the trousers relaxed.', 3, 12],
        ['demo-103', 'That was my instinct too. Dark loafers?', 2, 16],
        ['me', 'Definitely. The brown pair will warm it up.', 2, 16],
      ],
    },
    {
      username: 'mariaminakokkinou', id: 'dm-mariaminakokkinou', unreadCount: 3,
      lines: [
        ['demo-104', 'Pink set for class, cream cardigan for the coffee after?', 1, 7],
        ['me', 'Yes, that sounds very you. The softer pink one.', 1, 7],
        ['demo-104', 'I’ll try both and send you a fit check.', 0, 10],
      ],
    },
    {
      username: 'ted_lappas', id: 'dm-ted_lappas', unreadCount: 0,
      lines: [
        ['me', 'What are you wearing to campus when it rains all day?', 4, 8],
        ['demo-105', 'The old navy hoodie, jeans and the shoes I don’t mind getting wet.', 4, 8],
        ['me', 'Practical and still looks put together.', 3, 15],
        ['demo-105', 'That’s the goal before my 9am lecture.', 2, 8],
      ],
    },
  ]
  directMessages.forEach((conversation) => {
    const person = peopleByUsername.get(conversation.username)
    if (person) addConversation({ ...conversation, participantIds: [person.id] })
  })

  const profileFor = (username) => peopleByUsername.get(username)?.id
  const chani = profileFor('chaniwk')
  const sophia = profileFor('sophiaathanasiou_')
  const antonis = profileFor('antonis_thomais')
  const maria = profileFor('mariaminakokkinou')
  const ted = profileFor('ted_lappas')
  const profileIds = (...ids) => ids.filter(Boolean)
  addConversation({
    id: 'group-weekend-looks', groupName: 'Weekend looks', initials: 'WL', unreadCount: 2,
    participantIds: profileIds(sophia, maria, ted),
    lines: [
      [sophia, 'Saturday coffee and a long walk?', 3, 14],
      [ted, 'I’m in. University layers, but make it weekend.', 3, 14],
      [maria, 'I’ll bring the pink cardigan if the weather behaves.', 2, 10],
      ['me', 'Meet by the little bookshop at eleven?', 2, 10],
      [sophia, 'Perfect. I’ll send the forecast in the morning.', 1, 19],
    ],
  })
  addConversation({
    id: 'group-fit-check', groupName: 'The fit check', initials: 'FC', unreadCount: 1,
    participantIds: profileIds(chani, antonis, ted),
    lines: [
      [chani, 'Quick vote: dark denim or tailored trousers for dinner?', 5, 16],
      [antonis, 'Trousers. The denim can have its own night.', 5, 16],
      [ted, 'Second vote for trousers. Wear the comfortable shoes though.', 4, 18],
      ['me', 'Consensus reached before the food order. Impressive.', 4, 18],
    ],
  })
  addConversation({
    id: 'group-closet-notes', groupName: 'Closet notes', initials: 'CN', unreadCount: 0,
    participantIds: profileIds(chani, sophia, maria),
    lines: [
      [maria, 'Anyone have a good layer for the studio that doesn’t feel too warm?', 7, 8],
      [sophia, 'The thin zip-up. Easy to tie round your waist after class.', 7, 8],
      [chani, 'A fine-knit cardigan works too, especially for coffee after.', 6, 11],
      ['me', 'Saving both ideas for next week.', 6, 11],
    ],
  })

  const legacy = [
    {
      id: 'zoe', participantIds: ['zoe'], unreadCount: 0,
      lines: [['zoe', 'Hey! How did the studio idea go?', 4, 10], ['me', 'It’s coming together. I’m still deciding on the layers.', 4, 10], ['zoe', 'That sounds lovely — send me the details!', 3, 16]],
    },
    {
      id: 'luca', participantIds: ['luca'], unreadCount: 1,
      lines: [['me', 'How was the weekend away?', 6, 12], ['luca', 'The weekend away was just what I needed.', 5, 18], ['me', 'I’ll have to ask you for packing advice next time.', 5, 18]],
    },
    {
      id: 'naya', participantIds: ['naya'], unreadCount: 0,
      lines: [['naya', 'That soft green knit would work so well for dinner.', 2, 17], ['me', 'I’ll try it with the darker trousers.', 2, 17], ['naya', 'I’ll have a look after class ✨', 1, 13]],
    },
    {
      id: 'closet-club', participantIds: ['zoe', 'luca', 'naya'], groupName: 'Sunday circle', initials: 'SC', unreadCount: 1,
      lines: [['zoe', 'Anyone want to share a style request for this weekend?', 8, 9], ['naya', 'Dinner with friends — I need a look that can handle a walk.', 8, 9], ['me', 'I’ll bring a few ideas to the chat.', 7, 11]],
    },
  ]
  legacy.forEach((conversation) => addConversation(conversation))
  return { conversations, messages }
}

function messageDate(message) {
  const timestamp = Date.parse(message.createdAt || '')
  return Number.isFinite(timestamp) ? new Date(timestamp) : null
}

function formatMessageTime(message) {
  const date = messageDate(message)
  return date
    ? date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : message.time || ''
}

function formatActivityTime(value) {
  const date = new Date(value || '')
  if (!Number.isFinite(date.getTime())) return ''
  const now = new Date()
  const deltaDays = Math.floor((new Date(now.toDateString()) - new Date(date.toDateString())) / 86400000)
  if (deltaDays === 0) return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  if (deltaDays === 1) return 'Yesterday'
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' })
}

function Messages({ data, update, demoData, onProfile, onModal }) {
  const seed = useMemo(() => buildMessageSeed(demoData), [demoData])
  const allPeople = useMemo(() => getPeople(demoData), [demoData])
  const peopleById = useMemo(() => new Map(allPeople.map((person) => [person.id, person])), [allPeople])
  const seededConversationIds = useMemo(() => new Set(seed.conversations.map((conversation) => conversation.id)), [seed])
  const conversations = useMemo(() => {
    const persisted = data.conversations || []
    const persistedById = new Map(persisted.map((conversation) => [conversation.id, conversation]))
    const initial = seed.conversations.map((conversation) => persistedById.get(conversation.id) || conversation)
    return [...initial, ...persisted.filter((conversation) => !seededConversationIds.has(conversation.id))]
  }, [data.conversations, seed, seededConversationIds])
  const [active, setActive] = useState('dm-chaniwk')
  const [text, setText] = useState('')
  const [search, setSearch] = useState('')
  const [newMessageMode, setNewMessageMode] = useState(false)
  const [groupMode, setGroupMode] = useState(false)
  const [groupName, setGroupName] = useState('')
  const [groupSelection, setGroupSelection] = useState([])
  const [memberSearch, setMemberSearch] = useState('')
  const [groupPanelOpen, setGroupPanelOpen] = useState(false)
  const [sharePanelOpen, setSharePanelOpen] = useState(false)
  const [shareSource, setShareSource] = useState('posts')
  const [shareSearch, setShareSearch] = useState('')
  const [wardrobeSelection, setWardrobeSelection] = useState([])
  const [emojiOpen, setEmojiOpen] = useState(false)
  const [attachment, setAttachment] = useState(null)
  const [composeError, setComposeError] = useState('')
  const [mobileThreadOpen, setMobileThreadOpen] = useState(false)
  const chatBodyRef = useRef(null)
  const fileInputRef = useRef(null)
  const formRef = useRef(null)

  useEffect(() => {
    if (data.messagingSeeded) return
    update((current) => {
      if (current.messagingSeeded) return current
      const existing = current.conversations || []
      const existingIds = new Set(existing.map((conversation) => conversation.id))
      return {
        ...current,
        messagingSeeded: true,
        conversations: [...seed.conversations.filter((conversation) => !existingIds.has(conversation.id)), ...existing],
        messages: { ...seed.messages, ...(current.messages || {}) },
      }
    })
  }, [data.messagingSeeded, seed])

  const current = conversations.find((conversation) => conversation.id === active) || conversations[0]
  const threadMessages = data.messages?.[current?.id] || seed.messages[current?.id] || []
  const otherParticipants = current?.participantIds.filter((id) => id !== 'me') || []
  const currentPerson = peopleById.get(otherParticipants[0]) || data.profile
  const currentTitle = current?.groupName || currentPerson.name
  const itemById = useMemo(() => new Map([...(demoData?.items || []), ...data.items].map((item) => [item.id, item])), [demoData, data.items])
  const publicDemoPosts = (demoData?.posts || []).filter((post) => (
    post.visibility === 'public' && peopleById.get(post.author)?.isPublic
  ))
  const allPosts = useMemo(() => [
    ...data.posts.filter((post) => post.author === 'me'),
    ...publicDemoPosts,
  ], [data.posts, demoData, peopleById])
  const postsById = useMemo(() => new Map(allPosts.map((post) => [post.id, post])), [allPosts])
  const myWardrobeItems = data.items.filter((item) => !item.ownerId || item.ownerId === 'me')
  const availableUsers = allPeople.filter((person) => person.id !== 'me')
  const getConversationMessages = (conversation) => data.messages?.[conversation.id] || seed.messages[conversation.id] || []
  const conversationSummaries = conversations
    .map((conversation) => {
      const latest = getConversationMessages(conversation).at(-1)
      const participants = conversation.participantIds
        .filter((id) => id !== 'me')
        .map((id) => peopleById.get(id))
        .filter(Boolean)
      const name = conversation.groupName || participants.map((person) => person.name).join(', ') || 'New conversation'
      const handles = participants.map((person) => person.handle).join(' ')
      const preview = latest?.sharedOutfit ? 'Shared an outfit' : latest?.attachment ? 'Sent a photo' : latest?.text || 'No messages yet'
      return { conversation, latest, name, handles, preview, participants }
    })
    .sort((first, second) => Date.parse(second.latest?.createdAt || second.conversation.updatedAt || 0) - Date.parse(first.latest?.createdAt || first.conversation.updatedAt || 0))
  const filteredConversations = conversationSummaries.filter(({ name, handles, preview }) => (
    `${name} ${handles} ${preview}`.toLowerCase().includes(search.toLowerCase())
  ))
  const searchedUsers = availableUsers.filter((person) => `${person.name} ${person.handle} ${(person.tags || []).join(' ')}`.toLowerCase().includes(search.toLowerCase()))
  const selectedGroupUsers = availableUsers.filter((person) => groupSelection.includes(person.id))
  const addableGroupUsers = availableUsers.filter((person) => (
    !current?.participantIds.includes(person.id)
    && `${person.name} ${person.handle}`.toLowerCase().includes(memberSearch.toLowerCase())
  ))
  const shareablePosts = allPosts
    .filter((post) => `${post.caption} ${post.occasion || ''} ${peopleById.get(post.author)?.handle || ''}`.toLowerCase().includes(shareSearch.toLowerCase()))
    .slice(0, 30)
  const shareableLooks = (data.looks || []).filter((look) => (
    `${look.title} ${look.occasion || ''}`.toLowerCase().includes(shareSearch.toLowerCase())
  ))
  const shareableWardrobe = myWardrobeItems.filter((item) => (
    `${item.name} ${item.category} ${item.color || ''}`.toLowerCase().includes(shareSearch.toLowerCase())
  )).slice(0, 36)

  useEffect(() => {
    if (chatBodyRef.current) chatBodyRef.current.scrollTop = chatBodyRef.current.scrollHeight
  }, [active, threadMessages.length])

  const updateConversations = (updater) => update((state) => {
    const saved = state.conversations?.length ? state.conversations : seed.conversations
    return { ...state, conversations: updater(saved) }
  })
  const selectConversation = (id) => {
    setActive(id)
    setNewMessageMode(false)
    setGroupPanelOpen(false)
    setSharePanelOpen(false)
    setMobileThreadOpen(true)
    updateConversations((entries) => entries.map((conversation) => (
      conversation.id === id ? { ...conversation, unreadCount: 0 } : conversation
    )))
  }
  const openDirect = (person) => {
    const existing = conversations.find((conversation) => (
      !conversation.groupName
      && conversation.participantIds.length === 2
      && conversation.participantIds.includes(person.id)
    ))
    if (existing) {
      selectConversation(existing.id)
    } else {
      const id = `dm-${crypto.randomUUID()}`
      const conversation = {
        id,
        participantIds: ['me', person.id],
        unreadCount: 0,
        updatedAt: new Date().toISOString(),
      }
      update((state) => ({
        ...state,
        conversations: [...(state.conversations?.length ? state.conversations : seed.conversations), conversation],
        messages: { ...(state.messages || {}), [id]: [] },
      }))
      setActive(id)
      setNewMessageMode(false)
      setMobileThreadOpen(true)
    }
    setSearch('')
  }
  const createGroup = () => {
    if (selectedGroupUsers.length < 2) return
    const id = `group-${crypto.randomUUID()}`
    const title = groupName.trim() || selectedGroupUsers.map((person) => person.name.split(' ')[0]).join(', ')
    const conversation = {
      id,
      groupName: title,
      initials: title.split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase(),
      participantIds: ['me', ...selectedGroupUsers.map((person) => person.id)],
      unreadCount: 0,
      updatedAt: new Date().toISOString(),
    }
    update((state) => ({
      ...state,
      conversations: [...(state.conversations?.length ? state.conversations : seed.conversations), conversation],
      messages: { ...(state.messages || {}), [id]: [] },
    }))
    setActive(id)
    setGroupMode(false)
    setGroupName('')
    setGroupSelection([])
    setSearch('')
    setNewMessageMode(false)
    setMobileThreadOpen(true)
  }
  const addGroupParticipant = (personId) => {
    updateConversations((entries) => entries.map((conversation) => (
      conversation.id === current.id && !conversation.participantIds.includes(personId)
        ? { ...conversation, participantIds: [...conversation.participantIds, personId] }
        : conversation
    )))
  }
  const persistOutgoing = (message) => {
    update((state) => {
      const storedMessages = state.messages?.[current.id] || seed.messages[current.id] || []
      const saved = state.conversations?.length ? state.conversations : seed.conversations
      const now = new Date().toISOString()
      return {
        ...state,
        messages: { ...(state.messages || {}), [current.id]: [...storedMessages, message] },
        conversations: saved.map((conversation) => conversation.id === current.id
          ? { ...conversation, updatedAt: now, unreadCount: 0 }
          : conversation),
      }
    })
  }
  const sendMessage = (event) => {
    event.preventDefault()
    if ((!text.trim() && !attachment) || !current) return
    persistOutgoing({
      id: crypto.randomUUID(),
      from: 'me',
      text: text.trim(),
      createdAt: new Date().toISOString(),
      seen: false,
      ...(attachment ? { attachment } : {}),
    })
    setText('')
    setAttachment(null)
    setComposeError('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }
  const sendOutfit = (outfit) => {
    if (!current) return
    persistOutgoing({
      id: crypto.randomUUID(),
      from: 'me',
      text: '',
      createdAt: new Date().toISOString(),
      seen: false,
      sharedOutfit: outfit,
    })
    setSharePanelOpen(false)
    setShareSearch('')
    setWardrobeSelection([])
  }
  const sharePost = (post) => sendOutfit({
    title: post.caption,
    authorId: post.author,
    itemIds: post.itemIds || [],
    occasion: post.occasion,
    postId: post.id,
  })
  const shareLook = (look) => sendOutfit({
    title: look.title,
    authorId: look.ownerId || 'me',
    itemIds: look.itemIds || [],
    occasion: look.occasion,
    lookId: look.id,
  })
  const shareWardrobeSelection = () => {
    if (wardrobeSelection.length < 2) return
    sendOutfit({
      title: 'A look from my wardrobe',
      authorId: 'me',
      itemIds: wardrobeSelection,
    })
  }
  const openSharedOutfit = (message) => {
    const shared = message.sharedOutfit
    const post = postsById.get(shared.postId) || {
      id: `shared-${message.id}`,
      author: shared.authorId || 'me',
      caption: shared.title,
      itemIds: shared.itemIds || [],
      occasion: shared.occasion,
      styleTags: [],
    }
    const person = peopleById.get(post.author) || data.profile
    onModal({
      type: 'post-detail',
      post,
      person,
      items: (shared.itemIds || post.itemIds || []).map((id) => itemById.get(id)).filter(Boolean),
    })
  }
  const openProfile = (personId) => {
    if (personId && personId !== 'me') onProfile(personId)
  }
  const readAttachment = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (file.size > 256 * 1024) {
      setComposeError('Choose an image smaller than 256 KB so it can be saved in this browser.')
      event.target.value = ''
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      setAttachment({ name: file.name, type: file.type, dataUrl: String(reader.result) })
      setComposeError('')
    }
    reader.onerror = () => setComposeError('That image could not be read. Please choose another file.')
    reader.readAsDataURL(file)
  }
  const toggleGroupPerson = (id) => setGroupSelection((selected) => (
    selected.includes(id) ? selected.filter((entry) => entry !== id) : [...selected, id]
  ))
  const avatarFor = (conversation, participants) => conversation.groupName
    ? { initials: conversation.initials || conversation.groupName.slice(0, 2).toUpperCase(), group: true }
    : participants[0] || data.profile
  const openSharedPeople = current?.groupName
    ? otherParticipants.map((id) => peopleById.get(id)).filter(Boolean)
    : []

  return <section className="messages-page">
    <PageHeading eyebrow="YOUR CONVERSATIONS" title="Messages" subtitle="Outfit notes and little plans, all in one place." />
    <div className={`messages-shell ${mobileThreadOpen ? 'messages-mobile-thread' : ''}`}>
      <aside className="conversation-list">
        <div className="conversation-list-title">
          <div><span className="eyebrow">YOUR INBOX</span><h3>Messages</h3></div>
          <button className="message-new-button" onClick={() => { setNewMessageMode(true); setSearch(''); setGroupMode(false); setMobileThreadOpen(false) }} aria-label="New message" title="New message"><Plus size={18} /></button>
        </div>
        <label className="message-search"><Search size={15} /><input aria-label={newMessageMode ? 'Search people' : 'Search conversations'} value={search} onChange={(event) => setSearch(event.target.value)} placeholder={newMessageMode ? 'Search people' : 'Search conversations'} /><button type="button" onClick={() => setSearch('')} aria-label="Clear search" hidden={!search}><X size={14} /></button></label>
        {newMessageMode ? <div className="new-message-panel">
          <div className="new-message-heading"><b>{groupMode ? 'Create a group' : 'New message'}</b><button type="button" onClick={() => { setNewMessageMode(false); setGroupMode(false); setSearch('') }} aria-label="Close new message"><X size={15} /></button></div>
          <button className="group-mode-button" type="button" onClick={() => { setGroupMode((value) => !value); setGroupSelection([]) }}><Users size={15} /> {groupMode ? 'Start a direct message instead' : 'Create group chat'}</button>
          {groupMode && <div className="new-group-fields"><input value={groupName} onChange={(event) => setGroupName(event.target.value)} placeholder="Group name (optional)" aria-label="Group name" /><small>{groupSelection.length} selected · choose at least two people</small></div>}
          <div className="user-search-results">{searchedUsers.map((person) => <button key={person.id} className={`message-user-result ${groupSelection.includes(person.id) ? 'message-user-selected' : ''}`} onClick={() => groupMode ? toggleGroupPerson(person.id) : openDirect(person)}><Avatar person={person} /><span><b>{person.name}</b><small>{person.handle}</small></span>{groupMode && <span className="message-checkbox">{groupSelection.includes(person.id) && <Check size={13} />}</span>}</button>)}</div>
          {groupMode && <button className="create-group-button" type="button" disabled={groupSelection.length < 2} onClick={createGroup}>Create group</button>}
        </div> : <>
          <div className="conversation-scroll">
            {filteredConversations.map(({ conversation, latest, name, handles, preview, participants }) => {
              const avatar = avatarFor(conversation, participants)
              const when = formatActivityTime(latest?.createdAt || conversation.updatedAt)
              return <button key={conversation.id} className={`conversation-row ${active === conversation.id ? 'conversation-active' : ''}`} onClick={() => selectConversation(conversation.id)}>
                <Avatar person={avatar} />
                <span className="conversation-summary"><span className="conversation-name-row"><b>{name}</b><small>{when}</small></span><span className="conversation-handle">{conversation.groupName ? `${participants.length + 1} members` : handles.split(' ')[0]}</span><span className="conversation-preview">{latest?.from === 'me' ? 'You: ' : ''}{preview}</span></span>
                {conversation.unreadCount > 0 && <span className="unread-count" aria-label={`${conversation.unreadCount} unread messages`}>{conversation.unreadCount}</span>}
              </button>
            })}
            {!filteredConversations.length && <p className="messages-empty-search">No conversations found. Start a new message to find someone.</p>}
          </div>
          <p className="messages-local-note">Local demo inbox · not synced between browsers</p>
        </>}
      </aside>

      <div className="chat-panel">
        {current ? <>
          <header className="chat-head">
            <button className="chat-back-button" onClick={() => setMobileThreadOpen(false)} aria-label="Back to conversations"><ArrowLeft size={18} /></button>
            <Avatar person={avatarFor(current, otherParticipants.map((id) => peopleById.get(id)).filter(Boolean))} />
            <span className="chat-heading-copy"><b>{currentTitle}</b><small>{current.groupName ? `${otherParticipants.length + 1} members · local group` : currentPerson.handle}</small></span>
            {current.groupName
              ? <button className="chat-header-action" onClick={() => setGroupPanelOpen((value) => !value)}><UserPlus size={15} /><span>Add people</span></button>
              : <button className="chat-header-action" onClick={() => openProfile(otherParticipants[0])}>View profile <ArrowRight size={14} /></button>}
          </header>
          {groupPanelOpen && current.groupName && <div className="group-member-panel">
            <div className="group-member-heading"><b>In this group</b><button onClick={() => setGroupPanelOpen(false)} aria-label="Close participants"><X size={15} /></button></div>
            <div className="group-members">{openSharedPeople.map((person) => <button key={person.id} onClick={() => openProfile(person.id)}><Avatar person={person} /><span>{person.name}</span></button>)}</div>
            <label className="message-group-search"><Search size={13} /><input value={memberSearch} onChange={(event) => setMemberSearch(event.target.value)} placeholder="Find someone to add" aria-label="Search group participants" /></label>
            <div className="group-add-list">{addableGroupUsers.slice(0, 24).map((person) => <button key={person.id} onClick={() => addGroupParticipant(person.id)}><Avatar person={person} /><span>{person.name}</span><Plus size={14} /></button>)}</div>
          </div>}
          <div className="chat-body" ref={chatBodyRef}>
            {threadMessages.map((message, index) => {
              const mine = message.from === 'me'
              const sender = peopleById.get(message.from)
              const previous = threadMessages[index - 1]
              const date = messageDate(message)
              const previousDate = previous && messageDate(previous)
              const showDay = index === 0 || (date && previousDate && date.toDateString() !== previousDate.toDateString())
              return <Fragment key={message.id || `${current.id}-${index}`}>
                {showDay && <div className="chat-date">{date ? date.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }) : 'Earlier'}</div>}
                <div className={`message-row ${mine ? 'message-mine' : ''}`}>
                  {!mine && current.groupName && sender && <Avatar person={sender} size="sm" />}
                  <div className="message-bubble">
                    {!mine && current.groupName && <b className="message-sender">{sender?.name || 'A friend'}</b>}
                    {message.text && <p>{message.text}</p>}
                    {message.attachment && <img className="message-attachment" src={message.attachment.dataUrl} alt={message.attachment.name || 'Shared image'} />}
                    {message.sharedOutfit && <button className="shared-outfit-card" onClick={() => openSharedOutfit(message)}>
                      <OutfitFlatlay items={message.sharedOutfit.itemIds.map((id) => itemById.get(id)).filter(Boolean)} />
                      <span><b>{message.sharedOutfit.title}</b><small>{message.sharedOutfit.occasion || 'Shared outfit'} · View details</small></span>
                      <ArrowRight size={15} />
                    </button>}
                    <small className="message-metadata">{formatMessageTime(message)}{mine && <span>{message.seen ? 'Seen' : 'Saved locally'}</span>}</small>
                  </div>
                </div>
              </Fragment>
            })}
          </div>
          {sharePanelOpen && <div className="message-share-panel">
            <div className="message-share-header"><b>Share an outfit</b><button onClick={() => setSharePanelOpen(false)} aria-label="Close outfit picker"><X size={15} /></button></div>
            <div className="message-share-tabs">{[['posts', 'Recent posts'], ['looks', 'Saved looks'], ['wardrobe', 'My wardrobe']].map(([key, label]) => <button key={key} className={shareSource === key ? 'selected' : ''} onClick={() => setShareSource(key)}>{label}</button>)}</div>
            <label className="message-share-search"><Search size={14} /><input aria-label="Search outfits" value={shareSearch} onChange={(event) => setShareSearch(event.target.value)} placeholder={shareSource === 'wardrobe' ? 'Find a wardrobe piece' : 'Find an outfit'} /></label>
            {shareSource === 'posts' && <div className="message-share-list">{shareablePosts.map((post) => <button key={post.id} onClick={() => sharePost(post)}><OutfitFlatlay items={post.itemIds.map((id) => itemById.get(id)).filter(Boolean)} /><span><b>{post.caption}</b><small>{peopleById.get(post.author)?.handle || data.profile.handle} · {post.occasion || 'Outfit'}</small></span><Send size={14} /></button>)}</div>}
            {shareSource === 'looks' && <div className="message-share-list">{shareableLooks.map((look) => <button key={look.id} onClick={() => shareLook(look)}><OutfitFlatlay items={look.itemIds.map((id) => itemById.get(id)).filter(Boolean)} /><span><b>{look.title}</b><small>{look.occasion || 'Saved wardrobe look'}</small></span><Send size={14} /></button>)}{!shareableLooks.length && <small className="share-empty">Save a look in Style Studio to share it here.</small>}</div>}
            {shareSource === 'wardrobe' && <><div className="message-wardrobe-picker">{shareableWardrobe.map((item) => <button key={item.id} className={wardrobeSelection.includes(item.id) ? 'wardrobe-piece-selected' : ''} onClick={() => setWardrobeSelection((selected) => selected.includes(item.id) ? selected.filter((id) => id !== item.id) : selected.length < 6 ? [...selected, item.id] : selected)}><img src={item.image} alt="" /><span>{item.name}</span><i>{wardrobeSelection.includes(item.id) && <Check size={12} />}</i></button>)}</div><button className="share-wardrobe-submit" disabled={wardrobeSelection.length < 2} onClick={shareWardrobeSelection}>Share {wardrobeSelection.length || ''} selected pieces</button></>}
          </div>}
          <form className="chat-composer" onSubmit={sendMessage} ref={formRef}>
            {attachment && <div className="attachment-preview"><img src={attachment.dataUrl} alt="" /><span>{attachment.name}</span><button type="button" onClick={() => { setAttachment(null); if (fileInputRef.current) fileInputRef.current.value = '' }} aria-label="Remove attached image"><X size={14} /></button></div>}
            {composeError && <p className="compose-error" role="alert">{composeError}</p>}
            <div className="composer-tools">
              <button type="button" onClick={() => { setSharePanelOpen((value) => !value); setEmojiOpen(false) }}><Shirt size={16} /> Share outfit</button>
              <label className="composer-icon-button" title="Attach image"><ImagePlus size={17} /><input ref={fileInputRef} type="file" accept="image/*" onChange={readAttachment} aria-label="Attach image" /></label>
              <button type="button" className="composer-icon-button" onClick={() => { setEmojiOpen((value) => !value); setSharePanelOpen(false) }} aria-label="Choose emoji"><Smile size={17} /></button>
              {emojiOpen && <div className="emoji-picker">{['🙂', '❤️', '✨', '👗', '☕', '🙌', '🧥', '🌷'].map((emoji) => <button key={emoji} type="button" onClick={() => setText((value) => `${value}${emoji}`)}>{emoji}</button>)}</div>}
            </div>
            <div className="chat-compose"><textarea value={text} onChange={(event) => setText(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); formRef.current?.requestSubmit() } }} placeholder="Write a message…" aria-label="Message" rows={1} /><button type="submit" aria-label="Send message" disabled={!text.trim() && !attachment}><Send size={17} /></button></div>
            <small className="chat-disclaimer">Local demo only · messages stay in this browser and are not delivered to other users.</small>
          </form>
        </> : <div className="chat-empty"><MessageCircle size={25} /><p>Choose a conversation or start a new message.</p></div>}
      </div>
    </div>
  </section>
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

function Profile({ data, update, catalog, demoData, onModal, onFollow, onEvent }) {
  const location = useLocation()
  const personId = location.pathname.split('/')[2]
  const ownProfile = !personId || personId === 'me'
  const allPeople = getPeople(demoData)
  const person = ownProfile ? data.profile : allPeople.find((entry) => entry.id === personId)
  const [tab, setTab] = useState('Posts')
  const recordedViews = useRef(new Set())
  const newItemNow = useNewItemClock([...data.items, ...(demoData?.items || [])])
  useEffect(() => setTab('Posts'), [personId])
  useEffect(() => {
    if (!ownProfile && person && !recordedViews.current.has(`profile:${personId}`)) {
      recordedViews.current.add(`profile:${personId}`)
      onEvent('profile_view', personId)
    }
  }, [personId, ownProfile])
  useEffect(() => {
    const key = `wardrobe:${personId}`
    if (!ownProfile && tab === 'Wardrobe' && person?.wardrobePublic && !recordedViews.current.has(key)) {
      recordedViews.current.add(key)
      onEvent('wardrobe_view', personId)
    }
  }, [tab, personId, ownProfile])
  if (!person) return <EmptyState title="Profile not found" body="This profile may have moved." />
  const followed = data.following.includes(personId)
  const canViewProfile = ownProfile || !person.isSynthetic || person.isPublic || followed
  const ownPosts = ownProfile
    ? data.posts.filter((post) => post.author === 'me')
    : person.isSynthetic
      ? (demoData?.posts || []).filter((post) => post.author === personId)
      : data.posts.filter((post) => post.author === personId)
  const visibleOwnPosts = canViewProfile ? ownPosts : []
  const savedPosts = ownProfile ? data.posts.filter((post) => data.saved.includes(post.id)) : []
  const posts = tab === 'Saved' ? savedPosts : visibleOwnPosts
  const wardrobeItems = ownProfile
    ? data.items.filter((item) => !item.ownerId || item.ownerId === 'me')
    : person.isSynthetic
      ? canViewProfile && person.wardrobePublic
        ? (demoData?.items || []).filter((item) => item.ownerId === personId && item.visibility === 'public')
        : []
      : []
  const canSeeWardrobe = ownProfile || (person.isSynthetic && canViewProfile && person.wardrobePublic)
  const profileTabs = [
    'Posts',
    ...(canSeeWardrobe ? ['Wardrobe'] : []),
    ...(ownProfile ? ['Saved'] : []),
  ]
  const itemsById = new Map([...catalog, ...(demoData?.items || []), ...data.items].map((item) => [item.id, item]))
  const showPost = (post) => onModal({
    type: 'post-detail',
    post,
    person,
    items: (post.itemIds || []).map((id) => itemsById.get(id)).filter((item) => item?.image),
  })
  const followerCount = person.isSynthetic
    ? (demoData?.relationshipCounts?.[personId]?.followers ?? person.followerIds.length) + (followed ? 1 : 0)
    : person.followers == null ? '—' : person.followers + (followed ? 1 : 0)
  const followingCount = ownProfile ? data.following.length : person.isSynthetic ? (demoData?.relationshipCounts?.[personId]?.following ?? person.followingIds.length) : '—'
  return <section><div className="profile-cover"><div className="cover-wordmark">closetea</div><span>THE CLOSET SOCIAL CLUB</span></div><div className="profile-main"><div className="profile-identity"><div className="profile-avatar">{person.avatar ? <img src={person.avatar} alt="" /> : person.initials}</div><div className="profile-identity-content"><div className="profile-title-row"><div><h1>{person.name} {person.influencer && <span className="creator-badge">Creator</span>}</h1><span>{person.handle}</span></div>{ownProfile ? <Button variant="outline" onClick={() => onModal({ type: 'edit-profile' })}><Settings2 size={15} /> Edit profile</Button> : <Button variant={followed ? 'outline' : 'primary'} onClick={() => onFollow(personId)}>{followed ? <><Check size={15} /> Following</> : 'Follow'}</Button>}</div>{canViewProfile && <><p>{person.bio}</p><div className="profile-stats"><span><b>{ownPosts.length}</b> posts</span><span><b>{followerCount}</b> followers</span><span><b>{followingCount}</b> following</span></div><div className="tag-row card-tags">{(person.tags || ['Personal style']).map((tag) => <span key={tag}>{tag}</span>)}</div></>}</div></div>
      {ownProfile && <div className="visibility-note"><span className={`visibility-indicator ${person.isPublic ? '' : 'private'}`} /><span>Profile <b>{person.isPublic ? 'public' : 'private'}</b></span><button onClick={() => update((current) => ({ ...current, profile: { ...current.profile, isPublic: !current.profile.isPublic } }))}>Make {person.isPublic ? 'private' : 'public'}</button><span className={`visibility-indicator ${person.wardrobePublic ? '' : 'private'}`} /><span>Wardrobe <b>{person.wardrobePublic ? 'public' : 'private'}</b></span><button onClick={() => update((current) => ({ ...current, profile: { ...current.profile, wardrobePublic: !current.profile.wardrobePublic } }))}>Make {person.wardrobePublic ? 'private' : 'public'}</button></div>}
      {ownProfile && <ProfileInsights data={data} />}
      {!canViewProfile && <div className="private-profile-note"><LockKeyhole size={19} /><b>This profile is private</b><span>Follow to see shared posts and profile details.</span></div>}
      {canViewProfile && <><div className="tabs profile-tabs">{profileTabs.map((item) => <button className={tab === item ? 'selected' : ''} key={item} onClick={() => setTab(item)}>{item}{item === 'Saved' && <span className="tab-count">{savedPosts.length}</span>}</button>)}</div>
      {tab === 'Wardrobe' ? wardrobeItems.length ? <div className="wardrobe-grid profile-wardrobe-grid">{wardrobeItems.map((item) => <button className="wardrobe-item" key={item.id} onClick={() => { if (!ownProfile) onEvent('wardrobe_click', personId, { itemId: item.id }); onModal({ type: 'item-detail', item }) }}><div className="item-visual"><img loading="lazy" src={item.image} alt={item.name} /><span>{item.category}</span>{isNewItem(item, newItemNow) && <span className="new-item-badge">NEW</span>}</div><strong>{item.name}</strong><small>{item.color} · {item.material}</small></button>)}</div> : <EmptyState icon={Shirt} title="No wardrobe pieces to show" body="This closet does not have any shared pieces yet." />
        : posts.length ? <div className="profile-post-grid">{posts.map((post) => <button className="profile-post-tile" key={post.id} onClick={() => showPost(post)}><OutfitFlatlay items={(post.itemIds || []).map((id) => itemsById.get(id)).filter((item) => item?.image)} /><span>{post.caption}</span><small>{getLikeCount(post)} appreciations · {post.occasion || post.mood}</small></button>)}</div>
          : <EmptyState icon={tab === 'Saved' ? Bookmark : LayoutGrid} title={tab === 'Saved' ? 'Your saved moments live here' : 'No posts just yet'} body={tab === 'Saved' ? 'Save a moment from the feed to come back to it later.' : ownProfile ? 'When you share a moment, it will find a home on your profile.' : 'There are no shared moments here yet.'} action={ownProfile && tab === 'Posts' && <Link className="text-link" to="/">Find a little inspiration <ArrowRight size={15} /></Link>} />}</>}
    </div></section>
}

function ProfileInsights({ data }) {
  const events = (data.events || []).filter((event) => event.targetId === 'me')
  const count = (type) => events.filter((event) => event.type === type).length
  const engagementEvents = events.filter((event) => ['like', 'comment', 'save'].includes(event.type)).length
  const impressions = events.filter((event) => event.type === 'impression').reduce((total, event) => total + (event.impressions || 0), 0)
  const reach = events.filter((event) => event.type === 'impression').reduce((total, event) => total + (event.reach || 0), 0)
  const now = new Date()
  const weekAgo = now.getTime() - 7 * 24 * 60 * 60 * 1000
  const activity = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(now)
    day.setDate(now.getDate() - (6 - index))
    const key = day.toDateString()
    return {
      day: day.toLocaleDateString(undefined, { weekday: 'short' }),
      value: events.filter((event) => ['like', 'comment', 'save', 'follow', 'profile_view', 'wardrobe_view'].includes(event.type)
        && new Date(event.createdAt).toDateString() === key).length,
    }
  })
  const ownedPosts = data.posts.filter((post) => post.author === 'me')
  const postStats = ownedPosts.map((post) => ({
    post,
    engagement: events.filter((event) => event.postId === post.id && ['like', 'comment', 'save'].includes(event.type)).length,
    impressions: events.filter((event) => event.postId === post.id && event.type === 'impression').reduce((total, event) => total + (event.impressions || 0), 0),
  })).sort((first, second) => second.engagement - first.engagement).slice(0, 3)
  const sponsoredStats = postStats.filter(({ post }) => post.sponsored)
  const followerGrowth = events.filter((event) => event.type === 'follow' && Date.parse(event.createdAt) >= weekAgo).length
  const metrics = [
    ['Likes received', count('like')],
    ['Comments received', count('comment')],
    ['Profile visits', count('profile_view')],
    ['Wardrobe views', count('wardrobe_view')],
    ['Wardrobe clicks', count('wardrobe_click')],
    ['Outfit saves', count('save')],
    ['Reach', reach.toLocaleString()],
    ['Impressions', impressions.toLocaleString()],
    ['Follower growth', followerGrowth],
    ['Engagement rate', `${impressions ? (engagementEvents / impressions * 100).toFixed(1) : '0.0'}%`],
  ]
  return <div className="insights-card">
    <div className="insights-heading"><span className="eyebrow">YOUR INSIGHTS</span><h3>A little look at your closet</h3><p>Private to you · calculated from recorded activity</p></div>
    <div className="insights-metrics">{metrics.map(([label, value]) => <div className="insight-metric" key={label}><b>{value}</b><span>{label}</span></div>)}</div>
    <div className="insights-detail-grid">
      <div className="insight-chart"><span>Weekly activity</span><div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><BarChart data={activity} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}><CartesianGrid vertical={false} stroke="#eee9e2" /><XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: '#9a9289', fontSize: 10 }} /><YAxis hide allowDecimals={false} /><Tooltip cursor={{ fill: '#f3efea' }} /><Bar dataKey="value" fill="#a6ad9c" radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer></div></div>
      <div className="insights-top-posts"><span>Top-performing outfits</span>{postStats.length ? postStats.map(({ post, engagement }) => <div key={post.id}><b>{post.caption}</b><small>{engagement} interactions</small></div>) : <small>Share an outfit to start building your post insights.</small>}<span>Sponsored post performance</span>{sponsoredStats.length ? sponsoredStats.map(({ post, engagement, impressions: postImpressions }) => <div key={`sponsored-${post.id}`}><b>{post.caption}</b><small>{postImpressions.toLocaleString()} impressions · {engagement} interactions</small></div>) : <small>No sponsored posts yet.</small>}</div>
    </div>
  </div>
}

function Modal({ modal, onClose, data, update, demoData }) {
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
  const baseComments = Array.isArray(post?.comments) ? post.comments : []
  const allComments = [
    ...baseComments.map((entry) => ({ ...entry, person: demoData?.profiles.find((person) => person.id === entry.userId) })),
    ...(data.comments[post?.id] || []).map((text, index) => ({
      id: `${post?.id}-local-${index}`,
      text,
      person: data.profile,
    })),
  ]
  const saveItem = (e) => {
    e.preventDefault()
    if (!name.trim()) return
    update((current) => ({ ...current, items: [{ id: crypto.randomUUID(), ownerId: 'me', visibility: 'private', name: name.trim(), category, brand: brand.trim(), gender: 'Unisex', image, createdAt: new Date().toISOString() }, ...current.items] }))
    onClose()
  }
  const sharePost = (e) => {
    e.preventDefault()
    if (!caption.trim() || !postItemIds.length) return
    const createdAt = new Date().toISOString()
    update((current) => ({ ...current, posts: [{ id: crypto.randomUUID(), author: 'me', date: 'Just now', createdAt, caption: caption.trim(), mood: caption.trim().slice(0, 42), itemIds: postItemIds, likes: 0, comments: 0 }, ...current.posts] }))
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
    update((current) => ({
      ...current,
      comments: { ...current.comments, [post.id]: [...(current.comments[post.id] || []), comment.trim()] },
      events: [...(current.events || []), createEvent('comment', 'me', post.author || 'me', { postId: post.id })],
    }))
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
    {modal.type === 'item-detail' && <div className="item-detail">{modal.item.image && <img src={modal.item.image} alt={modal.item.name} />}<span className="eyebrow">{modal.item.category} · {modal.item.gender || 'Unisex'}</span><p className="item-color">{modal.item.color || 'No color added'}{modal.item.material && ` · ${modal.item.material}`}</p><p className="item-description">{modal.item.description || modal.item.brand || 'No description added'}</p>{modal.item.reviewStatus?.startsWith('needs source') && <p className="image-review-warning" role="note">This crop is incomplete. Its original screenshot was unavailable, so no missing garment detail has been recreated.</p>}{(!modal.item.ownerId || modal.item.ownerId === 'me') && <Button variant="outline" onClick={() => { update((current) => ({ ...current, items: current.items.filter((entry) => entry.id !== modal.item.id) })); onClose() }}>Remove from wardrobe</Button>}</div>}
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
    {modal.type === 'comments' && <><div className="comments-list">{allComments.length ? allComments.map((entry) => <div className="comment-row" key={entry.id}><span className="comment-avatar">{entry.person?.initials || data.profile.initials}</span><p><b>{entry.person?.handle || data.profile.handle}</b>{entry.text}</p></div>) : <p className="no-comments">No comments yet.</p>}</div><form className="comment-form" onSubmit={addComment}><input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Add a comment…" /><button type="submit" disabled={!comment.trim()} aria-label="Post comment"><Send size={16} /></button></form></>}
    {modal.type === 'post-detail' && <div className="post-detail"><OutfitFlatlay items={modal.items || []} /><p><b>{modal.person.handle}</b> {post.caption}</p>{post.sponsored && <span className="sponsored-label">Brand collaboration · {post.brandName} (fictional demo)</span>}{post.occasion && <p><b>Occasion:</b> {post.occasion}</p>}{post.styleTags?.length > 0 && <div className="tag-row card-tags">{post.styleTags.map((tag) => <span key={tag}>{tag}</span>)}</div>}<h3>Pieces in this look</h3><div className="post-tagged-items">{(modal.items || []).map((item) => <div key={item.id}><img loading="lazy" src={item.image} alt="" /><span><b>{item.name}</b><small>{item.category} · {item.color}</small></span></div>)}</div></div>}
    {modal.type === 'share-post' && <div className="share-post-content"><p>{modal.shareText}</p><input aria-label="Post link" className="form-control" readOnly value={modal.shareUrl} onFocus={(event) => event.currentTarget.select()} /><Button variant="outline" onClick={() => void copyShareLink()}><Share2 size={14} /> Copy post link</Button>{copyStatus && <small role="status">{copyStatus}</small>}</div>}
    {modal.type === 'edit-profile' && <form className="modal-form" onSubmit={(e) => { e.preventDefault(); update((current) => ({ ...current, profile: { ...current.profile, name: profileName.trim() || current.profile.name, bio: bio.trim() } })); onClose() }}><label><span className="field-label">Display name</span><input className="form-control" value={profileName} onChange={(e) => setProfileName(e.target.value)} /></label><label><span className="field-label">Bio</span><textarea className="form-control textarea" maxLength={140} value={bio} onChange={(e) => setBio(e.target.value)} /></label><Button type="submit">Save changes</Button></form>}
    {modal.type === 'notice' && <div className="notice-body"><span className="empty-icon"><Bell size={20} /></span><p>You’re all caught up. New notes from your circle will show here.</p><Button variant="outline" onClick={onClose}>Lovely</Button></div>}
    {modal.type === 'wardrobe-help' && <div className="notice-body"><span className="empty-icon"><SlidersHorizontal size={20} /></span><p>Choose a category above to filter your closet, or search by piece name. Your wardrobe is private by default.</p><Button variant="outline" onClick={onClose}>Got it</Button></div>}
    {modal.type === 'post-menu' && <div className="notice-body"><p>Save this look?</p><Button variant="outline" onClick={() => { update((current) => ({ ...current, saved: current.saved.includes(post.id) ? current.saved : [...current.saved, post.id] })); onClose() }}><Bookmark size={15} /> Save post</Button></div>}
  </div></div>
}

export default App
