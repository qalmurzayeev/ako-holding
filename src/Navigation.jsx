import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, Check, ChevronDown, Menu, Search, X } from 'lucide-react'
import { categories } from './catalog-data'
import { useSite, catalogPath, productPath, productImage, Modal, entries, matches, SiteLink } from './site'

function Brand() {
  return <a href="#/" className="brand" aria-label="AKO HOLDING">
    <img src={window.AKO_ASSETS?.logo || './ako.svg'} alt="" width="51" height="44" />
    <span>AKO<small>HOLDING</small></span>
  </a>
}

function useNav() {
  const { t } = useSite()
  return [
    ['materials', t('Материалы', 'Материалдар')],
    ['about', t('О компании', 'Компания туралы')],
    ['contact', t('Контакты', 'Байланыс')],
  ]
}

export function Header({ page, openSearch }) {
  const { lang, setLang, t, request } = useSite()
  const links = useNav()
  const [open, setOpen] = useState('')
  const header = useRef(null)
  const trigger = useRef(null)
  function toggle(menu, e) {
    trigger.current = e.currentTarget
    setOpen(open === menu ? '' : menu)
  }
  useEffect(() => {
    if (!open) return
    const outside = e => { if (!header.current?.contains(e.target)) setOpen('') }
    const escape = e => {
      if (e.key === 'Escape') { setOpen(''); trigger.current?.focus() }
    }
    document.addEventListener('keydown', escape)
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    return () => {
      document.removeEventListener('keydown', escape)
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
    }
  }, [open])

  return <header ref={header} className="header" onClick={e => { if (e.target.closest('a')) setOpen('') }}>
    <div className="wrap header-inner">
      <Brand />
      <nav className="main-nav" aria-label={t('Основная навигация', 'Негізгі мәзір')}>
        <div className="dropdown">
          <button className={['catalog','product'].includes(page) ? 'current' : ''} aria-expanded={open === 'catalog'}
            onClick={e => toggle('catalog', e)}>{t('Каталог', 'Каталог')} <ChevronDown size={15} /></button>
          {open === 'catalog' && <div className="dropdown-list catalog-nav">
            {categories.map(c => <a href={catalogPath(c.id)} key={c.id}>
              <img alt="" src={productImage(c.id)} width="44" height="38" /> {c.name[lang]} <ArrowUpRight size={17} />
            </a>)}
            <SiteLink href={catalogPath()}>{t('Весь каталог', 'Толық каталог')}</SiteLink>
          </div>}
        </div>
        {links.map(([path, label]) => <a key={path} className={page === path ? 'current' : ''} href={'#/' + path}>{label}</a>)}
      </nav>
      <div className="actions">
        <button className="icon-button" aria-label={t('Поиск', 'Іздеу')} onClick={() => { setOpen(''); openSearch() }}><Search size={23} /></button>
        <div className="dropdown lang">
          <button onClick={e => toggle('language', e)} aria-expanded={open === 'language'} aria-label={t('Язык, русский', 'Тіл, қазақша')}>
            {lang === 'ru' ? 'RU' : 'KZ'} <ChevronDown size={15} />
          </button>
          {open === 'language' && <div className="dropdown-list languages">
            {[['ru','Русский'], ['kk','Қазақша']].map(([value,label]) =>
              <button key={value} lang={value} onClick={() => { setLang(value); setOpen('') }}>
                {label} {lang === value && <Check size={16} />}
              </button>)}
          </div>}
        </div>
        <button className="button header-action" onClick={() => { setOpen(''); request() }}>
          {t('Запросить КП', 'Ұсыныс сұрау')} <ArrowUpRight size={19} />
        </button>
        <button className="icon-button burger" aria-label={t('Меню', 'Мәзір')} aria-expanded={open === 'mobile'} onClick={e => toggle('mobile', e)}>
          {open === 'mobile' ? <X /> : <Menu />}
        </button>
      </div>
    </div>
    {open === 'mobile' && <nav className="mobile-nav">
      <div className="wrap">
        <a href={catalogPath()}>{t('Каталог продукции','Өнім каталогы')} <ArrowRight /></a>
        {categories.map(c => <a key={c.id} className="mobile-category" href={catalogPath(c.id)}>{c.name[lang]}</a>)}
        {links.map(([path, label]) => <a key={path} href={'#/' + path}>{label}<ArrowUpRight /></a>)}
        <button className="button" onClick={() => { setOpen(''); request() }}>{t('Запросить КП','Ұсыныс сұрау')} <ArrowUpRight size={19} /></button>
      </div>
    </nav>}
  </header>
}

export function SearchModal({ close }) {
  const { t, lang } = useSite()
  const [q, setQ] = useState('')
  const hits = entries.filter(item => matches(item, q))
  const target = q.trim() ? catalogPath() + '?q=' + encodeURIComponent(q.trim()) : catalogPath()
  return <Modal onClose={close} title={t('Поиск по каталогу', 'Каталогтан іздеу')} className="search-modal">
    <form className="search-input" role="search" onSubmit={e => {
      e.preventDefault()
      window.location.hash = target
      close()
    }}>
      <Search size={20} />
      <input data-focus type="search" value={q} onChange={e => setQ(e.target.value)} maxLength={150}
        aria-label={t('Поиск по каталогу', 'Каталогтан іздеу')} placeholder={t('Например, задвижка', 'Мысалы, ысырма')} />
      <button type="submit" className="icon-button" aria-label={t('Найти', 'Табу')}><ArrowRight /></button>
    </form>
    <div className="search-results" onClick={e => { if (e.target.closest('a')) close() }}>
      {!q.trim() ? categories.map(c => <a href={catalogPath(c.id)} key={c.id}>{c.name[lang]} <ArrowUpRight size={18} /></a>)
        : hits.slice(0, 6).map(({category, type, index}) => <a key={productPath(category.id, index)} href={productPath(category.id, index)}>
          <span><small>{category.name[lang]}</small>{type[lang]}</span> <ArrowUpRight size={18} />
        </a>)}
      {!hits.length && <p role="status">{t('Ничего не найдено. Попробуйте другое название.', 'Ештеңе табылмады. Басқа атаумен іздеп көріңіз.')}</p>}
      <SiteLink href={hits.length ? target : catalogPath()}>{q.trim() && hits.length ? t('Все результаты', 'Барлық нәтиже') + ' (' + hits.length + ')' : t('Весь каталог', 'Толық каталог')}</SiteLink>
    </div>
  </Modal>
}

export function Footer() {
  const { t, lang, request } = useSite()
  const links = useNav()
  return <footer className="footer">
    <div className="wrap">
      <div className="footer-grid">
        <div><Brand /><p>{t('Промышленная арматура', 'Өнеркәсіптік арматура')}<br/>{t('Республика Казахстан', 'Қазақстан Республикасы')}</p></div>
        <div><a className="footer-title" href={catalogPath()}>{t('Каталог', 'Каталог')}</a>
          {categories.map(c => <a key={c.id} href={catalogPath(c.id)}>{c.name[lang]}</a>)}
        </div>
        <div><span className="footer-title">AKO HOLDING</span>
          {links.map(([path, label]) => <a key={path} href={'#/' + path}>{label}</a>)}
        </div>
        <button className="text-link" onClick={() => request()}>{t('Запросить КП','Ұсыныс сұрау')} <ArrowUpRight size={20} /></button>
      </div>
      <div className="footer-base">
        <span>© {new Date().getFullYear()} AKO HOLDING</span>
        <a href="#/privacy">{t('Обработка персональных данных', 'Дербес деректерді өңдеу')}</a>
      </div>
    </div>
  </footer>
}
