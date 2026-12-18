import { useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, ChevronRight, Plus } from 'lucide-react'
import { categories, materials } from './catalog-data'
import { useSite, catalogPath, productImage, SiteLink, RequestBanner, two } from './site'

function Showcase() {
  const { lang, t } = useSite()
  const [index, setIndex] = useState(0)
  const start = useRef(null)
  const c = categories[index]
  function move(delta) {
    setIndex(n => (n + delta + categories.length) % categories.length)
  }
  const labels = {
    ball: t('Кран шаровой фланцевый','Фланецті шарлы кран'),
    gate: t('Задвижка фланцевая','Фланецті ысырма'),
    check: t('Клапан обратный','Кері клапан'),
    butterfly: t('Затвор дисковый','Дискілі жапқыш'),
  }
  return <section className="showcase" aria-label={t('Продукция AKO HOLDING', 'AKO HOLDING өнімдері')}>
    <div className="wrap hero">
      <div className="hero-text">
        <div className="eyebrow"><i /> AKO HOLDING</div>
        <h1>{t('Промышленная', 'Өнеркәсіптік')}<br/>{t('арматура', 'арматура')}</h1>
        <p>{t('Производим трубопроводную арматуру для промышленных предприятий Казахстана.', 'Қазақстанның өнеркәсіп кәсіпорындарына арналған құбыр арматурасын өндіреміз.')}</p>
        <div className="hero-actions">
          <a className="button" href={catalogPath()}>{t('Каталог продукции', 'Өнім каталогы')} <ArrowRight size={21} /></a>
          <a className="button outline" href="#/about">{t('О компании', 'Компания туралы')} <ArrowUpRight size={20} /></a>
        </div>
      </div>
      <div className="hero-stage" onTouchStart={e => { start.current = [e.touches[0].clientX, e.touches[0].clientY] }}
        onTouchEnd={e => {
          if (!start.current) return
          const dx = e.changedTouches[0].clientX - start.current[0]
          const dy = e.changedTouches[0].clientY - start.current[1]
          if (Math.abs(dx) > Math.max(50, Math.abs(dy))) move(dx < 0 ? 1 : -1)
          start.current = null
        }}>
        <div className="drawing" aria-hidden="true"><div /><i /><i /><i /><i /></div>
        <div className="stage-shadow" />
        <img className={'hero-photo ' + c.id} key={c.id} src={productImage(c.id)}
          alt={c.singular[lang]} fetchPriority="high" draggable="false" />
      </div>
      <div className="hero-bottom">
        <div className="slide-controls">
          <button className="round" aria-label={t('Предыдущий слайд','Алдыңғы слайд')} onClick={() => move(-1)}><ArrowLeft size={21} /></button>
          <button className="round" aria-label={t('Следующий слайд','Келесі слайд')} onClick={() => move(1)}><ArrowRight size={21} /></button>
          <div className="slide-progress" aria-hidden="true">
            <strong>{two(index + 1)}</strong>
            <span><i style={{ width: (index + 1) * 25 + '%' }} /></span>
            {two(categories.length)}
          </div>
        </div>
        <div aria-live="polite" aria-atomic="true">
          <a className="hero-caption" href={catalogPath(c.id)}>
            <span className="caption-pin"><Plus size={15} strokeWidth={2.2} /></span>
            <span>{labels[c.id]}</span> <ArrowUpRight size={18}/>
          </a>
        </div>
      </div>
    </div>
  </section>
}

export function CategoryGrid() {
  const { lang, t } = useSite()
  return <div className="category-grid">
    {categories.map(c => <a key={c.id} href={catalogPath(c.id)} className={'category-card ' + c.id}>
      <div className="card-head">
        <div>
          <h3>{c.name[lang]}</h3>
          <span>{c.types.length} {t('исполнений', 'нұсқа')}</span>
        </div>
        <span className="card-arrow"><ArrowUpRight size={21} /></span>
      </div>
      <img src={productImage(c.id)} alt="" />
    </a>)}
  </div>
}

export default function Home() {
  const { t, lang } = useSite()
  return <>
    <Showcase />
    <section className="wrap home-catalog">
      <div className="section-title row-between">
        <h2>{t('Каталог продукции','Өнім каталогы')}</h2>
        <SiteLink href={catalogPath()}>{t('Весь каталог','Толық каталог')}</SiteLink>
      </div>
      <CategoryGrid />
    </section>
    <section className="wrap home-materials">
      <div>
        <div className="eyebrow"><i />{t('Подбор по среде', 'Жұмыс ортасына қарай таңдау')}</div>
        <h2>{t('Материалы и покрытия','Материалдар мен жабындар')}</h2>
        <p>{t('Выбор зависит от давления, температуры и рабочей среды. Укажите нужную марку или опишите условия эксплуатации в заявке.', 'Материалды таңдаған кезде қысым, температура және жұмыс ортасы ескеріледі. Өтінімде маркасын көрсетіңіз немесе жұмыс жағдайын сипаттаңыз.')}</p>
        <SiteLink href="#/materials">{t('Все материалы','Барлық материалдар')}</SiteLink>
      </div>
      <div className="material-links">
        {materials.map((m,i) => <a href={'#/materials/' + m.id} key={m.id}>
          <small>{two(i+1)}</small>{m.name[lang]}<ChevronRight size={19} />
        </a>)}
      </div>
    </section>
    <section className="wrap industry">
      <img loading="lazy" src={productImage('plant')} alt={t('Иллюстрация промышленного трубопровода','Өнеркәсіптік құбырдың иллюстрациясы')} />
      <div>
        <div className="eyebrow"><i />{t('О компании', 'Компания туралы')}</div>
        <h2>AKO HOLDING</h2>
        <p>{t('Изготавливаем арматуру для новых трубопроводов и замены оборудования на действующих линиях. Размеры, материалы и способ управления согласуем с заказчиком до начала производства.', 'Жаңа құбыр желілеріне және қолданыстағы жабдықты ауыстыруға арналған арматура шығарамыз. Өндірісті бастамас бұрын тапсырыс берушімен өлшемдерді, материалдарды және басқару тәсілін келісеміз.')}</p>
        <SiteLink href="#/about">{t('Подробнее о компании','Компания жайлы толығырақ')}</SiteLink>
      </div>
    </section>
    <RequestBanner />
  </>
}
