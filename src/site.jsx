import { createContext, useContext, useEffect, useRef } from 'react'
import { ArrowRight, ArrowUpRight, ChevronRight, X } from 'lucide-react'
import { categories } from './catalog-data'

export const Site = createContext(null)
export const useSite = () => useContext(Site)
export const downloadOnly = location.protocol === 'file:' || location.hostname.endsWith('.github.io') || import.meta.env.MODE === 'pages'
export const two = n => String(n).padStart(2, '0')
export const catalogPath = id => '#/catalog' + (id ? '/' + id : '')
export const productPath = (id, index) => '#/product/' + id + '/' + index
export const productImage = id => window.AKO_ASSETS?.[id] || './products/' + id + '.webp'
export const entries = categories.flatMap(category =>
  category.types.map((type, index) => ({ category, type, index })))

function normalize(text) {
  return text.toLowerCase().replaceAll('ё', 'е').replace(/[-/(),.]/g, ' ').trim()
}

export function matches({ category, type }, query) {
  const text = normalize([category.name.ru, category.name.kk, category.singular.ru,
    category.singular.kk, type.ru, type.kk].join(' '))
  return normalize(query).split(/\s+/).every(word => text.includes(word))
}

export function SiteLink({ href, children, className = '', diagonal = false }) {
  const Icon = diagonal ? ArrowUpRight : ArrowRight
  return <a className={'text-link ' + className} href={href}>{children} <Icon size={20} /></a>
}

export function Crumbs({ parents = [], title }) {
  const { t } = useSite()
  const links = [['#/', t('Главная', 'Басты бет')], ...parents]
  return <nav className="crumbs" aria-label={t('Путь к странице', 'Бетке өту жолы')}>
    {links.map(([href, text]) => <span key={href}><a href={href}>{text}</a><ChevronRight size={14} /></span>)}
    <span aria-current="page">{title}</span>
  </nav>
}

export function Modal({ title, onClose, children, className = '' }) {
  const dialog = useRef(null)
  const { t } = useSite()
  useEffect(() => {
    const el = dialog.current
    el.showModal()
    el.querySelector('[data-focus]')?.focus()
    document.body.classList.add('is-modal')
    return () => {
      el.close()
      document.body.classList.remove('is-modal')
    }
  }, [])
  return <dialog ref={dialog} className={'modal ' + className} aria-labelledby="dialog-title"
    onCancel={onClose} onClick={e => { if (e.target === dialog.current) onClose() }}>
    <div className="modal-inner">
      <div className="modal-head">
        <h2 id="dialog-title">{title}</h2>
        <button type="button" className="round" onClick={onClose} aria-label={t('Закрыть', 'Жабу')}><X size={21} /></button>
      </div>
      {children}
    </div>
  </dialog>
}

export function RequestBanner() {
  const { t, request } = useSite()
  return <section className="request-strip">
    <div className="wrap row-between">
      <div>
        <h2>{t('Нужна помощь с подбором?', 'Таңдауға көмек керек пе?')}</h2>
        <p>{t('Опишите задачу и условия работы трубопровода.', 'Міндетіңіз бен құбырдың жұмыс жағдайын сипаттаңыз.')}</p>
      </div>
      <button className="button white" onClick={() => request()}>{t('Оставить заявку', 'Өтінім қалдыру')} <ArrowUpRight size={21} /></button>
    </div>
  </section>
}
