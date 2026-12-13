// Бесплатный чат-бот K.Clinic: отвечает по данным сайта (прайс, врачи, контакты), без внешних API.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useI18n } from '../i18n';
import { fetchPriceList, isConfigured } from '../lib/api';
import { Link, useRouter } from '../lib/router';
import { useSiteData } from '../lib/siteData';
import type { PriceItem } from '../lib/types';
import { doctorName } from './Cards';
import { Icon } from './Icon';
import { Logo } from './Logo';

type Topic = 'prices' | 'book' | 'doctors' | 'address' | 'hours' | 'cancel' | 'contacts';
type Action = { label: string; to?: string; href?: string; icon?: string };
interface Msg {
  id: number;
  from: 'bot' | 'user';
  text: string;
  lines?: { left: string; right?: string; sub?: string }[];
  actions?: Action[];
}

const TOPICS: Topic[] = ['prices', 'book', 'doctors', 'address', 'hours', 'cancel', 'contacts'];

// Ключевые слова (RU + KG), сравниваются по началу слова
const KEYWORDS: Record<Topic | 'thanks' | 'hello', string[]> = {
  cancel: ['отмен', 'перенес', 'перенос', 'жокко', 'которуу', 'котор', 'моя запис', 'менин жазыл'],
  book: ['запис', 'приём', 'прием', 'жазыл', 'кабыл', 'брон'],
  prices: ['цен', 'стоим', 'прайс', 'сколько', 'сом', 'баа', 'канча', 'стоит'],
  doctors: ['врач', 'доктор', 'дарыгер', 'нурбек', 'бекжан', 'стоматолог'],
  address: ['адрес', 'где', 'наход', 'карт', 'дарек', 'кайда', 'жайгаш', 'доехать', 'айтматов'],
  hours: ['график', 'час', 'работа', 'открыт', 'выходн', 'убакт', 'саат', 'иштейт', 'когда'],
  contacts: ['телефон', 'номер', 'whatsapp', 'ватсап', 'вотсап', 'позвон', 'связ', 'байланыш', 'чал', 'инстаграм', 'instagram'],
  thanks: ['спасиб', 'рахмат', 'благодар'],
  hello: ['привет', 'здравств', 'салам', 'добрый', 'кандай'],
};

const STOP = new Set(['лечен', 'дарыл', 'зубов', 'зуба', 'тиште', 'тишти', 'услуг', 'кызма', 'установ', 'орнот']);

function words(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/ё/g, 'е')
    .split(/[^a-zа-яөүң0-9]+/i)
    .filter((w) => w.length >= 4);
}
const stem = (w: string) => w.slice(0, 5);

function detect(text: string): Topic | 'thanks' | 'hello' | null {
  const t = text.toLowerCase().replace(/ё/g, 'е');
  for (const k of ['cancel', 'book', 'prices', 'doctors', 'address', 'hours', 'contacts', 'thanks', 'hello'] as const) {
    if (KEYWORDS[k].some((kw) => t.includes(kw))) return k;
  }
  return null;
}

export function ChatBot() {
  const { t, pick, lang, formatAmount, formatPrice } = useI18n();
  const { doctors, services, settings, whatsappUrl } = useSiteData();
  const { pathname } = useRouter();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [prices, setPrices] = useState<PriceItem[] | null>(null);
  const idRef = useRef(1);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Приветствие (и при смене языка, пока диалог не начат)
  useEffect(() => {
    setMsgs((m) => (m.length <= 1 ? [{ id: 0, from: 'bot', text: t.chat.greeting }] : m));
  }, [lang, t]);

  useEffect(() => {
    if (open && prices === null && isConfigured) fetchPriceList().then(setPrices).catch(() => setPrices([]));
    if (open) window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 250);
  }, [open, prices]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [msgs, typing]);

  // Закрываем при переходе на другую страницу по кнопке из чата (на мобильном)
  useEffect(() => {
    if (window.innerWidth < 640) setOpen(false);
  }, [pathname]);

  const doctorWa = doctors.map((d) => ({ d, phone: d.phone?.trim() })).filter((x) => x.phone);
  const waAction = (): Action[] => {
    const clinic = whatsappUrl();
    if (clinic) return [{ label: t.common.writeWhatsApp, href: clinic, icon: 'whatsapp' }];
    return doctorWa.map(({ d, phone }) => ({
      label: `WhatsApp · ${doctorName(d, pick)}`,
      href: `https://wa.me/${phone!.replace(/\D/g, '')}`,
      icon: 'whatsapp',
    }));
  };

  const answer = (topic: Topic | 'thanks' | 'hello' | null, raw: string): Omit<Msg, 'id' | 'from'> => {
    const address = pick(settings.address_ru, settings.address_ky) || 'Проспект Чынгыза Айтматова, 73/1';
    const list = prices ?? [];

    // 1) Поиск конкретной услуги/цены по словам вопроса
    const qStems = words(raw).map(stem).filter((s) => !STOP.has(s));
    if (qStems.length && topic !== 'book' && topic !== 'cancel' && topic !== 'address' && topic !== 'hours') {
      const score = (name: string) => words(name).filter((w) => !STOP.has(stem(w)) && qStems.includes(stem(w))).length;
      const hit = (name: string) => score(name) > 0;
      // оставляем самые точные совпадения («удаление зуба мудрости» → только эта позиция)
      const scored = list.map((p) => ({ p, s: Math.max(score(p.name_ru), score(p.name_ky)) })).filter((x) => x.s > 0);
      const best = Math.max(0, ...scored.map((x) => x.s));
      const priceHits = scored.filter((x) => x.s === best).map((x) => x.p);
      // карточки услуг показываем, только если в прайсе ничего не нашлось
      const serviceHits = priceHits.length ? [] : services.filter((s) => hit(s.name_ru) || hit(s.name_ky));
      if (priceHits.length || serviceHits.length) {
        return {
          text: t.chat.pricesFound,
          lines: [
            ...priceHits.slice(0, 6).map((p) => ({
              left: pick(p.name_ru, p.name_ky),
              right: formatAmount(p.price_from, p.price_to),
              sub: pick(p.note_ru, p.note_ky) || undefined,
            })),
            ...serviceHits.slice(0, 3).map((s) => ({ left: pick(s.name_ru, s.name_ky), right: formatPrice(s.price_from) })),
          ],
          actions: [
            { label: t.chat.bookBtn, to: '/booking', icon: 'calendar' },
            { label: t.chat.fullPrice, to: '/services#prices', icon: 'list' },
          ],
        };
      }
    }

    switch (topic) {
      case 'prices':
        if (!list.length) return { text: t.chat.pricesEmpty, actions: [{ label: t.chat.bookBtn, to: '/booking', icon: 'calendar' }] };
        return {
          text: t.chat.pricesIntro,
          lines: list.map((p) => ({
            left: pick(p.name_ru, p.name_ky),
            right: formatAmount(p.price_from, p.price_to),
            sub: pick(p.note_ru, p.note_ky) || undefined,
          })),
          actions: [
            { label: t.chat.fullPrice, to: '/services#prices', icon: 'list' },
            { label: t.chat.bookBtn, to: '/booking', icon: 'calendar' },
          ],
        };
      case 'book':
        return { text: t.chat.book, actions: [{ label: t.chat.bookBtn, to: '/booking', icon: 'calendar' }] };
      case 'doctors':
        return {
          text: t.chat.doctorsIntro,
          lines: doctors.map((d) => ({
            left: `${t.common.doctorPrefix} ${doctorName(d, pick)}`,
            sub: pick(d.specialization_ru, d.specialization_ky) || undefined,
            right: d.phone || undefined,
          })),
          actions: [
            ...doctors.map((d) => ({ label: `${t.doctorsSec.bookDoctor}: ${doctorName(d, pick)}`, to: `/booking?doctor=${d.id}`, icon: 'calendar' })),
            { label: t.chat.doctorsBtn, to: '/doctors', icon: 'stethoscope' },
          ],
        };
      case 'address':
        return {
          text: t.chat.address.replace('{address}', address),
          actions: [
            {
              label: t.chat.mapBtn,
              href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.map_query || address)}`,
              icon: 'pin',
            },
          ],
        };
      case 'hours': {
        const hours = pick(settings.hours_ru, settings.hours_ky);
        return {
          text: hours ? t.chat.hours.replace('{hours}', hours) : t.chat.hoursEmpty,
          actions: [{ label: t.chat.bookBtn, to: '/booking', icon: 'calendar' }],
        };
      }
      case 'cancel':
        return { text: t.chat.cancel, actions: [{ label: t.chat.cancelBtn, to: '/my-booking', icon: 'user' }, ...waAction()] };
      case 'contacts': {
        const clinicPhone = settings.phone?.trim();
        return {
          text: t.chat.contacts,
          lines: [
            ...(clinicPhone ? [{ left: t.chat.clinicPhone, right: clinicPhone }] : []),
            ...doctorWa.map(({ d, phone }) => ({ left: `${t.common.doctorPrefix} ${doctorName(d, pick)}`, right: phone })),
          ],
          actions: [
            ...waAction(),
            ...(clinicPhone ? [{ label: t.chat.call, href: `tel:${clinicPhone.replace(/[^\d+]/g, '')}`, icon: 'phone' }] : []),
          ],
        };
      }
      case 'thanks':
        return { text: t.chat.thanks };
      case 'hello':
        return { text: t.chat.hello };
      default:
        return { text: t.chat.fallback, actions: waAction() };
    }
  };

  const ask = (text: string, topic?: Topic) => {
    const clean = text.trim().slice(0, 300);
    if (!clean) return;
    const userMsg: Msg = { id: idRef.current++, from: 'user', text: clean };
    setMsgs((m) => [...m, userMsg]);
    setInput('');
    setTyping(true);
    window.setTimeout(() => {
      const a = answer(topic ?? detect(clean), clean);
      setMsgs((m) => [...m, { id: idRef.current++, from: 'bot', ...a }]);
      setTyping(false);
    }, 450);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    ask(input);
  };

  const renderAction = (a: Action, i: number) => {
    const inner = (
      <>
        {a.icon && <Icon name={a.icon} size={15} />}
        {a.label}
      </>
    );
    return a.to ? (
      <Link key={i} to={a.to} className="chat__action">
        {inner}
      </Link>
    ) : (
      <a key={i} href={a.href} className="chat__action" target={a.href?.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer">
        {inner}
      </a>
    );
  };

  return (
    <>
      <button
        type="button"
        className={`chat-fab ${open ? 'is-open' : ''}`}
        aria-label={t.chat.open}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name={open ? 'close' : 'message'} size={26} strokeWidth={1.8} />
      </button>

      {open && (
        <section className="chat" role="dialog" aria-label={t.chat.title}>
          <header className="chat__head">
            <Logo size={34} withText={false} />
            <div style={{ flex: 1 }}>
              <strong>{t.chat.title}</strong>
              <small>
                <span className="chat__dot" />
                {t.chat.status}
              </small>
            </div>
            <button className="chat__close" onClick={() => setOpen(false)} aria-label={t.common.close}>
              <Icon name="close" size={20} />
            </button>
          </header>

          <div className="chat__body" ref={listRef} aria-live="polite">
            {msgs.map((m) => (
              <div key={m.id} className={`chat__msg chat__msg--${m.from}`}>
                <div className="chat__bubble">
                  <p>{m.text}</p>
                  {m.lines && m.lines.length > 0 && (
                    <ul className="chat__lines">
                      {m.lines.map((l, i) => (
                        <li key={i}>
                          <span>
                            {l.left}
                            {l.sub && <small>{l.sub}</small>}
                          </span>
                          {l.right && <b>{l.right}</b>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                {m.actions && m.actions.length > 0 && <div className="chat__actions">{m.actions.map(renderAction)}</div>}
              </div>
            ))}
            {typing && (
              <div className="chat__msg chat__msg--bot">
                <div className="chat__bubble chat__typing" aria-label="…">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            )}
          </div>

          <div className="chat__topics">
            {TOPICS.map((tp) => (
              <button key={tp} type="button" onClick={() => ask(t.chat.topics[tp], tp)}>
                {t.chat.topics[tp]}
              </button>
            ))}
          </div>

          <form className="chat__form" onSubmit={submit}>
            <input
              ref={inputRef}
              value={input}
              maxLength={300}
              placeholder={t.chat.placeholder}
              onChange={(e) => setInput(e.target.value)}
              aria-label={t.chat.placeholder}
            />
            <button type="submit" disabled={!input.trim()} aria-label={t.chat.send}>
              <Icon name="arrow" size={18} />
            </button>
          </form>
        </section>
      )}
    </>
  );
}
