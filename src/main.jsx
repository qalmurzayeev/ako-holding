import { useEffect, useLayoutEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter/wght.css'
import './styles.css'
import './pages.css'
import { categories, materials } from './catalog-data'
import { Site, SiteLink } from './site'
import { Header, Footer, SearchModal } from './Navigation'
import Home from './Home'
import { Catalog, Product } from './Catalog'
import { Materials, About, Privacy } from './Information'
import { Contact, RequestModal, Suggestions } from './Request'

function initialLang() {
  try { return localStorage.getItem('ako-lang') === 'kk' ? 'kk' : 'ru' }
  catch { return 'ru' }
}

function App() {
  const [lang,setLang] = useState(initialLang)
  const [route,setRoute] = useState({ hash: location.hash, key: 0 })
  const [dialog,setDialog] = useState(null)
  const close = () => setDialog(null)
  const [path,query] = route.hash.replace(/^#\/?/,'').split('?')
  const [page,id,number] = path.split('/')
  const t = (ru, kk) => lang === 'kk' ? kk : ru
  const category = categories.find(c => c.id === id)
  const group = materials.find(m => m.id === id)
  const titles = {
    '': t('Промышленная арматура в Казахстане', 'Қазақстандағы өнеркәсіптік арматура'),
    catalog: category?.name[lang] || t('Каталог продукции', 'Өнім каталогы'),
    product: category?.types[number]?.[lang],
    materials: t('Материалы','Материалдар'),
    contact: t('Контакты','Байланыс'),
    about: t('О компании','Компания туралы'),
    privacy: t('Обработка персональных данных','Дербес деректерді өңдеу'),
  }
  const missing = t('Страница не найдена','Бет табылмады')

  useEffect(() => {
    history.scrollRestoration = 'manual'
    function rememberPosition(e) {
      const href = e.target.closest('a')?.getAttribute('href')
      if (!href?.startsWith('#/') || e.defaultPrevented || e.metaKey || e.ctrlKey) return
      if (href === location.hash) window.scrollTo(0,0)
      else history.replaceState({ scroll: window.scrollY }, '', location.href)
    }
    function sync() {
      setRoute(previous => ({ hash: location.hash, key: previous.key + 1 }))
      close()
    }
    document.addEventListener('click', rememberPosition)
    addEventListener('hashchange',sync)
    return () => {
      document.removeEventListener('click', rememberPosition)
      removeEventListener('hashchange',sync)
    }
  }, [])
  useLayoutEffect(() => {
    document.documentElement.lang = lang
    try { localStorage.setItem('ako-lang',lang) } catch { /* Storage can be disabled. */ }
    document.title = 'AKO HOLDING — ' + (titles[page] || missing)
  },[lang, path])
  useLayoutEffect(() => {
    window.scrollTo(0, history.state?.scroll ?? 0)
    if (group && !history.state?.scroll) document.querySelector('.accordion .expanded')?.scrollIntoView({block: 'nearest'})
    document.querySelector('main')?.focus({ preventScroll: true })
  }, [route])

  let content
  if (!page) content = <Home />
  if (page === 'catalog' && (!id || category)) content = <Catalog category={category} query={query} />
  if (page === 'product' && /^\d+$/.test(number) && category?.types[number]) content = <Product category={category} index={Number(number)} />
  if (page === 'materials') content = <Materials group={group} />
  if (page === 'contact') content = <Contact />
  if (page === 'about') content = <About />
  if (page === 'privacy') content = <Privacy />
  return <Site.Provider value={{ lang, setLang, t, request: (defaults={}) => setDialog({ defaults }) }}>
    <a href="#main" className="skip" onClick={e => {e.preventDefault(); document.querySelector('main').focus()}}>{t('К содержанию','Мазмұнға өту')}</a>
    <Header page={page} openSearch={() => setDialog({ search:true })} />
    <main id="main" key={route.key} tabIndex={-1}>
      {content || <div className="wrap inner-page"><h1>{missing}</h1><SiteLink href="#/">{t('На главную','Басты бетке')}</SiteLink></div>}
    </main>
    <Footer />
    <Suggestions />
    {dialog && (dialog.search ? <SearchModal close={close}/> : <RequestModal close={close} defaults={dialog.defaults} />)}
  </Site.Provider>
}

createRoot(document.getElementById('root')).render(<App />)
