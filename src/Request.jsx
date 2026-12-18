import { useState } from 'react'
import { ArrowRight, Check, Download, Minus, Plus } from 'lucide-react'
import { categories, materials } from './catalog-data'
import { company } from './company'
import { useSite, Modal, Crumbs, downloadOnly as offline } from './site'

function blank(value) { return !value.trim() }
function validContact(value) {
  const contact = value.trim()
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(contact) ||
    (/^\+?[\d ().\u00a0-]+$/.test(contact) && /^\d{7,15}$/.test(contact.replace(/\D/g,'')))
}

export function RequestForm({ defaults = {}, close }) {
  const { t, lang } = useSite()
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [id, setId] = useState('')
  const [policy, setPolicy] = useState(false)
  const [more, setMore] = useState(false)
  const fields = {
    product: t('Изделие или задача', 'Өнім немесе міндет'), material: t('Материал', 'Материал'),
    name: t('Ваше имя', 'Атыңыз'), contact: t('Телефон или почта', 'Телефон немесе пошта'),
    company: t('Компания','Компания'), quantity: t('Количество, шт.', 'Саны, дана'),
    dn: 'DN', pn: 'PN', comment: t('Комментарий','Түсініктеме'),
  }
  function download(form) {
    const data = new FormData(form)
    const text = Object.entries(fields).filter(([k]) => data.get(k)?.trim())
      .map(([k,v]) => v + ' — ' + data.get(k).trim()).join('\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob(['\ufeffAKO HOLDING\n\n' + text],{ type:'text/plain;charset=utf-8' }))
    link.download = 'AKO-request.txt'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href),1000)
  }
  async function submit(e) {
    e.preventDefault()
    if (sending) return
    const form = e.currentTarget
    const values = Object.fromEntries(new FormData(form))
    if (blank(values.product) || blank(values.name)) {
      form.elements[blank(values.product) ? 'product' : 'name'].focus()
      return setError(t('Укажите изделие и ваше имя.', 'Өнім мен атыңызды көрсетіңіз.'))
    }
    if (!validContact(values.contact)) {
      form.elements.contact.focus()
      return setError(t('Введите номер телефона (7–15 цифр) или адрес электронной почты.', 'Телефон нөмірін (7–15 сан) немесе электрондық пошта мекенжайын енгізіңіз.'))
    }
    if (offline) {
      setError('')
      return download(form)
    }
    setError('')
    setSending(true)
    try {
      const res = await fetch('/api/requests',{
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({...values, consent:values.consent === 'on', locale:lang}),
        signal: AbortSignal.timeout(15000),
      })
      if (res.status === 429) return setError(t('Слишком много запросов. Повторите через минуту.', 'Өтінім тым көп. Бір минуттан кейін қайталаңыз.'))
      if (res.status === 422) return setError(t('Проверьте данные формы и повторите отправку.', 'Мәліметтерді тексеріп, қайта жіберіңіз.'))
      if (res.status !== 201) throw new Error()
      const data = await res.json()
      if (!data.id) throw new Error()
      setId(data.id)
    } catch {
      setError(t('Нет подтверждения от сервера. Повторите позже или сохраните заявку на устройстве.', 'Серверден растау келмеді. Кейін қайталаңыз немесе өтінімді құрылғыға сақтаңыз.'))
    } finally {
      setSending(false)
    }
  }
  if (id) return <div className="success" role="status">
    <span><Check size={28}/></span>
    <h3>{t('Заявка принята','Өтінім қабылданды')}</h3>
    <p>{t('Номер заявки','Өтінім нөмірі')} № {id.slice(0,8).toUpperCase()}</p>
    <button className="button outline" onClick={close || (() => { setId(''); setMore(false); setPolicy(false) })}>
      {close ? t('Закрыть','Жабу') : t('Новая заявка','Жаңа өтінім')}
    </button>
  </div>
  return <form className="request-form" onSubmit={submit}>
    <p>{offline ? t('Заявка сохранится на вашем устройстве в формате TXT. Компания не получит её автоматически.', 'Өтінім құрылғыңызға TXT файлы ретінде жүктеледі. Компанияға автоматты түрде жіберілмейді.')
      : t('Для расчёта укажите, что вам нужно и как с вами связаться.', 'Есептеу үшін қандай өнім керегін және байланыс деректеріңізді көрсетіңіз.')}</p>
    <input type="text" name="website" className="honeypot" autoComplete="off" tabIndex={-1} aria-hidden="true" />
    <label className="field">{fields.product} *
      <input name="product" required maxLength={300} defaultValue={defaults.product || ''} list="products"
        placeholder={t('Например, шаровой кран', 'Мысалы, шарлы кран')} data-focus />
    </label>
    <div className="form-grid">
      <label className="field">{fields.material}
        <input name="material" maxLength={300} defaultValue={defaults.material || ''} list="materials" placeholder={t('Указать марку','Маркасын көрсету')} />
      </label>
      <label className="field">{fields.quantity}
        <input name="quantity" inputMode="numeric" maxLength={9} pattern="[1-9][0-9]{0,8}" placeholder={t('Например, 10', 'Мысалы, 10')} />
      </label>
    </div>
    <button className="more-fields" aria-expanded={more} type="button" onClick={() => setMore(!more)}>
      {more ? <Minus size={18}/> : <Plus size={18}/>} {t('Параметры и комментарий', 'Параметрлер мен түсініктеме')}
    </button>
    <div hidden={!more}>
      <div className="form-grid">
        <label className="field">DN<input name="dn" maxLength={50} placeholder={t('Диаметр','Диаметр')} /></label>
        <label className="field">PN<input name="pn" maxLength={50} placeholder={t('Давление','Қысым')} /></label>
      </div>
      <label className="field">{fields.company}<input name="company" autoComplete="organization" maxLength={200} /></label>
      <label className="field">{fields.comment}
        <textarea name="comment" maxLength={3000} placeholder={t('Рабочая среда, температура, привод и другие условия', 'Жұмыс ортасы, температура, жетек және басқа шарттар')} rows={3} />
      </label>
    </div>
    <div className="form-grid">
      <label className="field">{fields.name} *<input name="name" required autoComplete="name" maxLength={120} /></label>
      <label className="field">{fields.contact} *<input name="contact" required maxLength={200} placeholder="+7 … / email" /></label>
    </div>
    {!offline && <>
      <div className="consent">
        <label><input type="checkbox" name="consent" required />{t('Даю согласие на обработку данных для ответа на заявку.', 'Өтінімге жауап беру үшін деректерімді өңдеуге келісемін.')}</label>
        <button type="button" aria-expanded={policy} onClick={() => setPolicy(!policy)}>{t('Подробнее','Толығырақ')}</button>
      </div>
      {policy && <p className="consent-info">{t('AKO HOLDING сохраняет заполненные поля и время обращения на сервере для подготовки предложения и связи с вами. Чтобы исправить или удалить данные, отправьте запрос через раздел «Контакты», указав номер заявки.', 'AKO HOLDING ұсыныс әзірлеп, сізбен байланысу үшін толтырылған деректер мен өтінім уақытын серверде сақтайды. Деректерді түзету немесе жою үшін «Байланыс» бөлімі арқылы өтінім нөмірін жазып, сұраныс жіберіңіз.')}</p>}
    </>}
    {error && <div className="form-error" role="alert">{error}
      {!offline && <button type="button" onClick={e => download(e.currentTarget.form)}>{t('Скачать заявку','Өтінімді жүктеу')}</button>}
    </div>}
    <button type="submit" disabled={sending} className="button">
      {offline ? t('Скачать заявку', 'Өтінімді жүктеу') : sending ? t('Отправляем…','Жіберілуде…') : t('Отправить заявку','Өтінімді жіберу')}
      {offline ? <Download size={20} /> : <ArrowRight size={20} />}
    </button>
  </form>
}

export function Suggestions() {
  const { lang } = useSite()
  return <>
    <datalist id="products">{categories.map(c => <option value={c.singular[lang]} key={c.id} />)}</datalist>
    <datalist id="materials">{materials.flatMap(m => m.items.map(i => <option value={i[lang]} key={m.id+i.ru} />))}</datalist>
  </>
}

export function RequestModal({ close, defaults }) {
  const { t } = useSite()
  return <Modal title={t('Запросить КП','Ұсыныс сұрау')} onClose={close}><RequestForm defaults={defaults} close={close}/></Modal>
}

export function Contact() {
  const { t, lang } = useSite()
  const title = t('Контакты', 'Байланыс')
  return <div className="wrap inner-page">
    <Crumbs title={title}/>
    <div className="contact-layout">
      <div>
        <h1>{title}</h1>
        <p className="lead">{t('Уточните стоимость и сроки изготовления арматуры для вашего проекта.', 'Жобаңызға қажетті арматураның құны мен дайындау мерзімін біліңіз.')}</p>
        <h2>AKO HOLDING</h2>
        <p>{company.address[lang] || t('Республика Казахстан','Қазақстан Республикасы')}</p>
        {company.phone && <p><a className="text-link" href={'tel:' + company.phone.replace(/[^+0-9]/g,'')}>{company.phone}</a></p>}
        {company.email && <p><a className="text-link" href={'mailto:' + company.email}>{company.email}</a></p>}
        <p>{offline
          ? t('Подготовьте запрос и скачайте его, чтобы отправить менеджеру удобным способом.', 'Сұранысты дайындап, менеджерге өзіңізге ыңғайлы жолмен жіберу үшін жүктеп алыңыз.')
          : t('Оставьте телефон или электронную почту для ответа. Если у вас есть спецификация, укажите её основные параметры в комментарии.', 'Жауап алу үшін телефон нөміріңізді немесе электрондық поштаңызды қалдырыңыз. Техникалық сипаттаманың негізгі параметрлерін түсініктемеге жазыңыз.')}</p>
      </div>
      <section className="contact-form">
        <h2>{t('Запросить КП', 'Ұсыныс сұрау')}</h2>
        <RequestForm />
      </section>
    </div>
  </div>
}
