import { useState } from 'react'
import { ArrowRight, ArrowUpRight, ChevronDown, Search, SearchX, X } from 'lucide-react'
import { categories, materials } from './catalog-data'
import { optionNotes } from './option-notes'
import { useSite, Crumbs, catalogPath, productPath, productImage, entries, matches, SiteLink, RequestBanner } from './site'

function useFilters() {
  const { t } = useSite()
  return {
    groups: {
      construction: t('Конструкция', 'Құрылымы'),
      connection: t('Присоединение', 'Жалғану тәсілі'),
      drive: t('Управление', 'Басқару'),
      application: t('Применение', 'Қолданылуы'),
      seal: t('Уплотнение и футеровка', 'Тығыздағыш пен қаптама'),
    },
    drives: {
      manual: t('Ручное управление','Қолмен басқару'),
      gear: t('Редуктор','Редуктор'),
      electric: t('Электропривод','Электр жетегі'),
      pneumatic: t('Пневмопривод','Пневматикалық жетек'),
    }
  }
}

export function Catalog({ category, query }) {
  const { t, lang, request } = useSite()
  const { groups, drives } = useFilters()
  const [filters, setFilters] = useState(() => {
    const params = new URLSearchParams(query)
    const group = params.get('group')
    const drive = params.get('drive')
    return { q: params.get('q')?.slice(0,150) || '', group: Object.hasOwn(groups, group) ? group : '',
      drive: Object.hasOwn(drives, drive) ? drive : '' }
  })
  const { q, group, drive } = filters
  const title = t('Каталог продукции', 'Өнім каталогы')
  const all = t('Все категории', 'Барлық санат')
  const rows = entries.filter(item =>
    (!category || item.category === category) &&
    (!group || item.type.group === group) &&
    (!drive || item.type.drive?.split('-').includes(drive)) &&
    matches(item,q))
  function change(patch) {
    const next = { ...filters, ...patch }
    setFilters(next)
    const params = new URLSearchParams(Object.entries(next).filter(([,v]) => v))
    history.replaceState(history.state, '', catalogPath(category?.id) + (params.size ? '?' + params : ''))
  }
  const reset = () => change({ q: '', group: '', drive: '' })
  return <>
    <div className="wrap inner-page">
      <Crumbs title={category ? category.name[lang] : title} parents={category ? [[catalogPath(),title]] : []} />
      <h1>{category ? category.name[lang] : title}</h1>
      <div className="catalog-layout">
        <aside>
          <nav aria-label={t('Категории','Санаттар')} className="cat-nav">
            {[null, ...categories].map(c =>
              <a key={c?.id || 'all'} href={catalogPath(c?.id)} className={c?.id === category?.id ? 'selected' : ''}
                onClick={() => { if (c?.id === category?.id) reset() }}>
                {c ? c.name[lang] : all} <span>{c ? c.types.length : entries.length}</span>
              </a>)}
          </nav>
          <div className="sidebar-help">
            <h2>{t('Нужен подбор?', 'Таңдауға көмек керек пе?')}</h2>
            <p>{t('Укажите параметры трубопровода в заявке.', 'Өтінімде құбыр параметрлерін көрсетіңіз.')}</p>
            <button className="text-link" onClick={() => request({ product: category?.name[lang] })}>
              {t('Запросить КП','Ұсыныс сұрау')}<ArrowUpRight size={18} />
            </button>
          </div>
        </aside>
        <div className="results">
          <div className="filters">
            <div className="search-input">
              <Search size={19} />
              <input type="search" placeholder={t('Поиск по названию', 'Атауы бойынша іздеу')} aria-label={t('Поиск по названию', 'Атауы бойынша іздеу')}
                value={q} maxLength={150} onChange={e => change({ q: e.target.value })} />
            </div>
            <label className="select">
              <select aria-label={t('Параметр исполнения','Нұсқа параметрі')} value={group} onChange={e => change({ group: e.target.value, drive: '' })}>
                <option value="">{t('Все параметры','Барлық параметр')}</option>
                {Object.entries(groups).map(([k,v]) => <option key={k} value={k}>{v}</option>)}
              </select><ChevronDown size={16} />
            </label>
            <label className="select">
              <select aria-label={t('Привод','Жетек')} value={drive} onChange={e => change({ drive: e.target.value, group: '' })}>
                <option value="">{t('Любой привод', 'Барлық жетек')}</option>
                {Object.entries(drives).map(([k,v]) => <option key={k} value={k}>{v}</option>)}
              </select><ChevronDown size={16} />
            </label>
          </div>
          <div className="result-count row-between">
            <span role="status">{t('Найдено исполнений', 'Табылған нұсқалар')} · {rows.length}</span>
            {(q || group || drive) && <button onClick={reset}>{t('Сбросить фильтры','Сүзгілерді тазарту')} <X size={16}/></button>}
          </div>
          {!rows.length && <div className="no-results">
            <SearchX />
            <h2>{t('Нет совпадений','Сәйкестік табылмады')}</h2>
            <p>{t('Измените название или выберите другой параметр.', 'Атауды өзгертіңіз немесе басқа параметрді таңдаңыз.')}</p>
            <button className="button outline" onClick={reset}>{t('Показать все исполнения', 'Барлық нұсқаны көру')}</button>
          </div>}
          {categories.map(c => {
            const items = rows.filter(item => item.category === c)
            if (!items.length) return null
            return <section key={c.id} className="catalog-group">
              <div className="group-lead">
                <img src={productImage(c.id)} alt="" />
                <div>
                  <h2>{category ? t('Обзор категории','Санат туралы') : <a href={catalogPath(c.id)}>{c.name[lang]} <ArrowUpRight size={22}/></a>}</h2>
                  <p>{c.description[lang]}</p>
                </div>
              </div>
              {items.map(({type,index}) => <a className="product-row" href={productPath(c.id,index)} key={index}>
                <span>{type[lang]}</span><small>{groups[type.group]}</small><ArrowUpRight size={19} />
              </a>)}
            </section>
          })}
        </div>
      </div>
    </div>
    <RequestBanner />
  </>
}

export function MaterialOptions() {
  const {lang} = useSite()
  return materials.map(m => <optgroup key={m.id} label={m.name[lang]}>
    {m.items.map(item => <option value={item.ru} key={item.ru}>{item[lang]}</option>)}
  </optgroup>)
}

export function Product({ category: c, index }) {
  const { lang, t, request } = useSite()
  const [materialId,setMaterialId] = useState('')
  const material = materials.flatMap(m => m.items).find(m => m.ru === materialId)?.[lang] || ''
  const type = c.types[index]
  const title = type[lang]
  const related = c.types.map((v,i) => ({ ...v, i })).filter(v => v.i !== index)
    .sort((a,b) => Number(b.group === type.group) - Number(a.group === type.group)).slice(0,3)
  return <div className="wrap inner-page">
    <Crumbs parents={[[catalogPath(),t('Каталог','Каталог')], [catalogPath(c.id),c.name[lang]]]} title={title} />
    <div className="product-view">
      <figure>
        <div><img src={productImage(c.id)} alt={c.singular[lang]}/></div>
        <figcaption>{t('Иллюстрация категории. Внешний вид конкретного изделия может отличаться.', 'Санаттың иллюстрациясы. Нақты өнімнің сыртқы пішіні өзгеше болуы мүмкін.')}</figcaption>
      </figure>
      <div className="product-copy">
        <div className="eyebrow"><i />{c.name[lang]}</div>
        <h1>{title}</h1>
        <p>{optionNotes[c.id][index][lang]}</p>
        <dl>
          <div><dt>{t('Тип арматуры', 'Арматура түрі')}</dt><dd>{c.singular[lang]}</dd></div>
          <div><dt>DN / PN</dt><dd>{t('По заданию заказчика', 'Тапсырыс берушінің талабы бойынша')}</dd></div>
          <div><dt>{t('Рабочая среда', 'Жұмыс ортасы')}</dt><dd>{t('Укажите в заявке','Өтінімде көрсетіңіз')}</dd></div>
        </dl>
        <label className="field">{t('Желаемый материал','Қажетті материал')}
          <span className="select">
            <select value={materialId} onChange={e => setMaterialId(e.target.value)}>
              <option value="">{t('Подобрать с инженером', 'Инженермен бірге таңдау')}</option>
              <MaterialOptions />
            </select><ChevronDown size={18} />
          </span>
        </label>
        <small>{t('Совместимость материалов и доступность исполнения уточняются при подборе.', 'Материалдың үйлесімділігі мен нұсқаның қолжетімділігі таңдау кезінде нақтыланады.')}</small>
        <button className="button" onClick={() => request({ product: c.name[lang] + ' — ' + title, material })}>
          {t('Запросить КП', 'Ұсыныс сұрау')} <ArrowUpRight size={21} />
        </button>
      </div>
    </div>
    <section className="related">
      <div className="row-between section-title"><h2>{t('Другие исполнения','Басқа нұсқалар')}</h2>
        <SiteLink href={catalogPath(c.id)}>{t('Все исполнения','Барлық нұсқа')}</SiteLink>
      </div>
      {related.map(item => <a className="product-row" key={item.i} href={productPath(c.id, item.i)}>
        {item[lang]}<ArrowRight size={20} />
      </a>)}
    </section>
  </div>
}
