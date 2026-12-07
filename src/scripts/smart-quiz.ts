/**
 * Умный квиз «Рассчитать стоимость» (разметка — src/components/quiz/SmartQuiz.astro).
 *
 * Пути: частное лицо → мебель → «3D» (конструктор сразу на этой мебели; форму, размеры и материалы квиз не спрашивает)
 * или «консультация» → сроки → имя и телефон; бизнес → помещение → площадь, задача, бюджет → сроки → имя и телефон.
 * Заявка уходит в WhatsApp салона готовым сообщением; сайт сам ничего не отправляет, пока не задан адрес CRM.
 *
 * Хранение — только в этом браузере (localStorage), в адресах страниц ничего личного нет:
 *   vn-quiz     ответы и шаг (без имени и телефона) — квиз продолжается после конструктора и при новом визите;
 *   vn-contact  имя и телефон — общие для квиза и формы заявки, чтобы не спрашивать их повторно.
 *
 * Для Reception AI и CRM: заявка — объект Lead (ниже). Он приходит событием document 'vn:lead' (detail) и, если при сборке
 * задан PUBLIC_VN_LEAD_ENDPOINT (https), отправляется туда POST-запросом JSON. В dataLayer — только событие без личных данных.
 */
import { createLink, STARTS, CONFIGURATOR_URL } from '../data/create3d';
import { waLink } from '../data/site';
import { tr, LANG, langBase } from '../i18n/rt';

export type Lead = {
  source: 'vernissage-smart-quiz'; version: 1; lang: 'ru' | 'kk'; at: string; page: string;
  segment: 'private' | 'business';
  furniture?: string; furnitureLabel?: string; project3d?: string;
  premises?: string; premisesLabel?: string; area?: string; task?: string; budget?: string;
  when?: string; name: string; phone: string; consent: true;
};

type Step = 'who' | 'item' | 'sub' | 'path' | 'biz' | 'task' | 'when' | 'contact' | 'done';
type State = { step: Step; hist: Step[]; a: Record<string, string>; went3d?: string; t: number };
const KEY = 'vn-quiz', CKEY = 'vn-contact', TTL = 30 * 864e5;
const STARTS3D = STARTS.map((s) => s[0]) as string[];

const dlg = document.querySelector<HTMLDialogElement>('#sq');
const load = <T>(k: string): T | null => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && Date.now() - (v.t || 0) < TTL ? v : null; } catch { return null; } };
const save = (k: string, v: object) => { try { localStorage.setItem(k, JSON.stringify({ ...v, t: Date.now() })); } catch { /* хранилище отключено */ } };

/** Общие с формой заявки имя и телефон: подставляются в обе формы, сохраняются при отправке любой из них. */
function shareContact() {
  const c = load<{ name?: string; tel?: string }>(CKEY);
  const pairs: [string, string][] = [['#f-name', 'name'], ['#f-tel', 'tel'], ['#sq-name', 'name'], ['#sq-tel', 'tel']];
  for (const [sel, k] of pairs) { const el = document.querySelector<HTMLInputElement>(sel); if (el && c?.[k as 'name'] && !el.value) el.value = c[k as 'name']!; }
  document.querySelector('#lead-form')?.addEventListener('submit', () => {
    const tel = document.querySelector<HTMLInputElement>('#f-tel')!.value.trim();
    if (tel.replace(/\D/g, '').length >= 10) save(CKEY, { name: document.querySelector<HTMLInputElement>('#f-name')!.value.trim(), tel });
  });
}
shareContact();

if (dlg) {
  const embed = dlg.dataset.embed === '1';
  const inFrame = window.parent !== window;
  const $ = <T extends Element = HTMLElement>(s: string) => dlg.querySelector<T>(s)!;
  const steps = [...dlg.querySelectorAll<HTMLElement>('.sq-step')];
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let st: State = load<State>(KEY) || { step: 'who', hist: [], a: {}, t: 0 };
  if (st.step === 'done') st = { step: 'who', hist: [], a: {}, t: 0 };

  const label = (k: string, v?: string) => {
    if (!v) return '';
    const el = dlg.querySelector(`[data-k="${k}"][data-v="${CSS.escape(v)}"]`);
    return ((el?.querySelector('b') || el)?.textContent || v).trim();
  };
  /** Что открыть в конструкторе для выбранной мебели; null — в конструкторе такой мебели нет. */
  const start3d = (): string | null => {
    const v = st.a.item === 'other' ? st.a.sub : st.a.item;
    return v && STARTS3D.includes(v) ? v : null;
  };
  const route = (): Step[] => st.a.who === 'business' ? ['who', 'biz', 'task', 'when', 'contact']
    : st.a.path === '3d' ? ['who', 'item', ...(st.a.item === 'other' ? ['sub' as Step] : []), 'path']
    : ['who', 'item', ...(st.a.item === 'other' ? ['sub' as Step] : []), 'path', 'when', 'contact'];

  function show(step: Step, back = false) {
    st.step = step; save(KEY, st);
    for (const s of steps) {
      const on = s.dataset.step === step;
      s.hidden = !on;
      s.classList.toggle('sq-in', on && !RM); s.classList.toggle('sq-in--b', on && back && !RM);
    }
    const r = route(), i = Math.max(0, r.indexOf(step)), done = step === 'done';
    $('[data-sq-bar]').style.transform = `scaleX(${done ? 1 : (i + 1) / r.length})`;
    $('[data-sq-count]').textContent = done ? '' : tr('Шаг {n} из {t}').replace('{n}', String(i + 1)).replace('{t}', String(r.length));
    $<HTMLButtonElement>('[data-sq-back]').hidden = !st.hist.length || done;
    pressed();
    if (step === 'path') {
      const has3d = !!start3d();
      $<HTMLElement>('[data-sq-no3d]').hidden = has3d;
      $<HTMLElement>('.sq-o--3d').hidden = !has3d;
      $<HTMLElement>('[data-sq-back3d]').hidden = !(has3d && st.went3d);
    }
    if (step === 'task') { $<HTMLTextAreaElement>('#sq-task').value = st.a.task || ''; $<HTMLInputElement>('#sq-budget').value = st.a.budget || ''; }
    if (step === 'contact') $('[data-sq-sum]').textContent = summary().join(' · ');
    for (const e of dlg.querySelectorAll<HTMLElement>('.sq-err')) e.hidden = true;
    const h = dlg.querySelector<HTMLElement>(`[data-step="${step}"] .sq-h`);
    if (h && dlg.open) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
    $('.sq-body').scrollTop = 0;
  }
  function pressed() { for (const b of dlg!.querySelectorAll<HTMLElement>('[data-k]')) b.setAttribute('aria-pressed', String(st.a[b.dataset.k!] === b.dataset.v)); }
  const go = (next: Step) => { st.hist.push(st.step); show(next); };

  function summary(): string[] {
    const a = st.a;
    if (a.who === 'business') return [label('biz', a.biz), a.area && label('area', a.area), a.when && label('when', a.when)].filter(Boolean) as string[];
    return [label('item', a.item), a.item === 'other' ? label('sub', a.sub) : '', a.when && label('when', a.when)].filter(Boolean) as string[];
  }

  function choose(k: string, v: string) {
    st.a[k] = v;
    if (k === 'area') { pressed(); save(KEY, st); $('[data-sq-err="task"]').hidden = true; return; }
    if (k === 'who') { for (const x of ['item', 'sub', 'path', 'biz', 'area']) delete st.a[x]; go(v === 'business' ? 'biz' : 'item'); return; }
    if (k === 'item') { delete st.a.sub; delete st.a.path; go(v === 'other' ? 'sub' : 'path'); return; }
    if (k === 'sub') { delete st.a.path; go('path'); return; }
    if (k === 'biz') return go('task');
    if (k === 'when') return go('contact');
    if (k === 'path' && v === 'consult') return go('when');
    if (k === 'path' && v === '3d') {
      const s = start3d(); if (!s) return go('when');
      st.went3d = s; save(KEY, st);
      const url = new URL(createLink(langBase, s as Parameters<typeof createLink>[1]), location.href).href;
      if (inFrame) window.open(url, '_top'); else location.href = url;
    }
  }

  dlg.addEventListener('click', (e) => {
    const t = e.target as Element;
    if (t === dlg) return close();
    const o = t.closest<HTMLElement>('[data-k]'); if (o) return choose(o.dataset.k!, o.dataset.v!);
    if (t.closest('[data-sq-back]')) { const p = st.hist.pop(); if (p) show(p, true); return; }
    if (t.closest('[data-sq-close]')) return close();
    const n = t.closest<HTMLElement>('[data-sq-next]');
    if (n?.dataset.sqNext === 'task') {
      st.a.task = $<HTMLTextAreaElement>('#sq-task').value.trim(); st.a.budget = $<HTMLInputElement>('#sq-budget').value.trim();
      const err = $('[data-sq-err="task"]');
      if (!st.a.area) { err.textContent = tr('Выберите примерную площадь.'); err.hidden = false; return; }
      if (st.a.task.length < 3) { err.textContent = tr('Опишите задачу в нескольких словах.'); err.hidden = false; $('#sq-task').focus(); return; }
      go('when');
    }
  });
  dlg.addEventListener('input', (e) => { const t = e.target as HTMLInputElement; if (t.id === 'sq-task' || t.id === 'sq-budget') { st.a[t.id === 'sq-task' ? 'task' : 'budget'] = t.value; save(KEY, st); } });

  $<HTMLFormElement>('[data-sq-form]').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $<HTMLInputElement>('#sq-name'), tel = $<HTMLInputElement>('#sq-tel'), ok = $<HTMLInputElement>('#sq-ok');
    const err = $('[data-sq-err="contact"]');
    const fail = (m: string, el: HTMLElement) => { err.textContent = m; err.hidden = false; el.focus(); };
    if (name.value.trim().length < 2) return fail(tr('Укажите, как к вам обращаться.'), name);
    if (tel.value.replace(/\D/g, '').length < 10) return fail(tr('Укажите телефон: на него менеджер перезвонит или напишет.'), tel);
    if (!ok.checked) return fail(tr('Отметьте согласие на обработку персональных данных.'), ok);
    save(CKEY, { name: name.value.trim(), tel: tel.value.trim() });
    const lead = buildLead(name.value.trim(), tel.value.trim());
    const url = waLink(message(lead));
    const w = window.open(url, '_blank', 'noopener');
    if (!w && !inFrame) location.href = url;
    deliver(lead);
    st.went3d = undefined; st.hist = []; show('done');
  });

  function buildLead(name: string, phone: string): Lead {
    const a = st.a, biz = a.who === 'business';
    let project3d: string | undefined;
    try { const c = localStorage.getItem('vn-scene'); if (st.went3d && c && /^[zj][\w-]+$/.test(c)) project3d = CONFIGURATOR_URL + '#scene=' + c; } catch { /* нет хранилища */ }
    const f = a.item === 'other' ? a.sub : a.item;
    return {
      source: 'vernissage-smart-quiz', version: 1, lang: LANG, at: new Date().toISOString(), page: location.pathname,
      segment: biz ? 'business' : 'private',
      ...(biz ? { premises: a.biz, premisesLabel: label('biz', a.biz), area: label('area', a.area), task: a.task, budget: a.budget || undefined }
        : { furniture: f, furnitureLabel: [label('item', a.item), a.item === 'other' ? label('sub', a.sub) : ''].filter(Boolean).join(': '), project3d }),
      when: label('when', a.when), name, phone, consent: true,
    };
  }
  function message(l: Lead): string {
    return [
      tr('Здравствуйте! Заявка на расчёт с сайта VERNISSAGE.'),
      `${tr('Клиент')}: ${l.segment === 'business' ? label('who', 'business') : label('who', 'private')}`,
      l.furnitureLabel && `${tr('Мебель')}: ${l.furnitureLabel}`,
      l.premisesLabel && `${tr('Помещение')}: ${l.premisesLabel}`,
      l.area && `${tr('Площадь')}: ${l.area}`,
      l.task && `${tr('Задача')}: ${l.task}`,
      l.budget && `${tr('Бюджет')}: ${l.budget}`,
      l.project3d && `${tr('Проект в 3D')}: ${l.project3d}`,
      l.when && `${tr('Сроки')}: ${l.when}`,
      `${tr('Имя')}: ${l.name}`, `${tr('Телефон')}: ${l.phone}`,
    ].filter(Boolean).join('\n');
  }
  /** Reception AI / CRM: событие на странице и, если задан при сборке, адрес приёма заявок. */
  function deliver(l: Lead) {
    document.dispatchEvent(new CustomEvent('vn:lead', { detail: l }));
    (window as unknown as { dataLayer?: object[] }).dataLayer?.push({ event: 'vn_lead', source: l.source, segment: l.segment });
    const ep = import.meta.env.PUBLIC_VN_LEAD_ENDPOINT as string | undefined;
    if (ep && /^https:\/\/[\w.-]+\/[\w./?=&-]*$/.test(ep)) fetch(ep, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(l) }).catch(() => {});
  }

  function open() {
    if (dlg!.open) return;
    const m = document.querySelector<HTMLElement>('.x-menu');
    if (m && !m.hidden) m.querySelector<HTMLElement>('.x-menu-x')?.click();
    const c = load<{ name?: string; tel?: string }>(CKEY);
    if (c) { const n = $<HTMLInputElement>('#sq-name'), t = $<HTMLInputElement>('#sq-tel'); if (!n.value && c.name) n.value = c.name; if (!t.value && c.tel) t.value = c.tel; }
    document.documentElement.classList.add('sq-on');
    dlg!.showModal();
    show(st.step);
  }
  function close() {
    dlg!.close();
  }
  dlg.addEventListener('close', () => {
    document.documentElement.classList.remove('sq-on');
    if (st.step === 'done') { st = { step: 'who', hist: [], a: {}, t: 0 }; save(KEY, st); }
    if (embed && inFrame) window.parent.postMessage({ type: 'vn-quiz-close' }, '*');
    else if (embed) location.href = langBase;
  });

  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLElement>('[data-quiz], a[href="#quiz"], a[href="#vn-quiz"]');
    if (!a || dlg.contains(a)) return;
    e.preventDefault(); open();
  });
  if (embed || /^#(vn-)?quiz$/.test(location.hash)) {
    if (!embed) history.replaceState(null, '', location.pathname + location.search);
    open();
  }
}
