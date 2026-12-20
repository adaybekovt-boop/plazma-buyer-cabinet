import { money, esc, plural } from './format.js';
import { icon } from './icons.js';
import { STAGES, PAYMENT, SCENARIOS, DEFAULT_SCENARIO } from './states.js';

const app = document.getElementById('app');
const bar = document.getElementById('bar');
const demoList = document.getElementById('demo-list');
const answers = {}; // ответы на вопрос менеджера в демо, до перезагрузки
let order = null;

load();

async function load() {
  try {
    const res = await fetch('data/order.json');
    if (!res.ok) throw new Error(String(res.status));
    order = await res.json();
    window.addEventListener('hashchange', render);
    document.addEventListener('click', onClick);
    render();
  } catch (e) {
    app.innerHTML = '<p class="wrap error">Не удалось загрузить заявку. Обновите страницу.</p>';
  }
}

function scenario() {
  const id = location.hash.slice(1);
  return SCENARIOS.find((s) => s.id === id) || SCENARIOS.find((s) => s.id === DEFAULT_SCENARIO);
}

function render() {
  const sc = scenario();
  const v = sc.build(order);
  v.priced = v.items.filter((i) => i.status === 'matched');
  v.pending = v.items.filter((i) => i.status === 'pending');
  v.total = v.priced.reduce((s, i) => s + i.lineTotalKopecks, 0);

  demoList.innerHTML = SCENARIOS.map((s) =>
    `<a href="#${s.id}"${s.id === sc.id ? ' aria-current="true"' : ''}>${esc(s.label)}</a>`).join('');

  bar.innerHTML = `${icon.logo}<span class="bar-no">Заявка № ${esc(order.number)}</span>
    <button type="button" class="bar-payer" data-scroll="req">${esc(order.payer.name)}</button>`;

  app.innerHTML = `<div class="wrap">
    <div class="top">
      <section class="card now" aria-labelledby="now-h">
        <div>
          <h1 id="now-h">${esc(v.headline)}</h1>
          ${v.lead ? `<p class="now-lead">${esc(v.lead)}</p>` : ''}
        </div>
        ${nextBlock(v)}
        ${steps(v)}
      </section>
      ${moneyBlock(v)}
    </div>
    ${spec(v)}
    ${requisites()}
  </div>`;
}

function nextBlock(v) {
  if (!v.next) return `<div class="next">${icon.check}<span>От вас ничего не нужно</span></div>`;
  const n = v.next;
  const btn = n.download
    ? invoiceLink(n.button)
    : `<button type="button" class="btn" data-scroll="${esc(n.scrollTo)}">${esc(n.button)}</button>`;
  return `<div class="next need" role="status">${icon.alert}
    <div class="next-text">${esc(n.title)}${n.text ? `<p>${esc(n.text)}</p>` : ''}</div>${btn}</div>`;
}

function steps(v) {
  const cur = STAGES.findIndex((s) => s.id === v.stage);
  const finished = v.stage === 'done';
  return `<ol class="steps" aria-label="Этапы обработки">${STAGES.map((s, i) => {
    const cls = i < cur || finished ? 'done' : i === cur ? 'cur' : '';
    const sr = cls === 'done' ? 'пройдено' : cls === 'cur' ? 'сейчас' : 'дальше';
    return `<li class="${cls}"${cls === 'cur' ? ' aria-current="step"' : ''}><span class="dot">${cls === 'done' ? icon.check : ''}</span>${esc(s.title)}<span class="sr"> — ${sr}</span></li>`;
  }).join('')}</ol>`;
}

// В данных путь абсолютный (/materials/...): делаем относительным, чтобы сайт работал и в подпапке.
const invoiceHref = () => order.invoice.url.replace(/^\//, '');
const invoiceLink = (label, cls = 'btn') =>
  `<a class="${cls}" href="${esc(invoiceHref())}" download="${esc(order.invoice.filename)}">${icon.download}${esc(label)}</a>`;

function moneyBlock(v) {
  const n = v.priced.length;
  const pay = PAYMENT[v.payment];
  let label = 'Сумма', sum = money(v.total), note = '';
  if (!n) { sum = '—'; note = 'Появится после подбора.'; }
  else if (v.pending.length) { label = 'Сумма по подобранным'; note = 'Вырастет, когда подберём оставшееся.'; }
  else if (v.payment === 'awaiting') label = 'К оплате';

  return `<aside class="card money" aria-label="Сумма и оплата">
    <p class="money-label">${label}</p>
    <p class="money-sum">${sum}</p>
    ${note ? `<p class="money-note">${note}</p>` : ''}
    <p class="pay ${pay.dot}">${icon.wallet}${esc(pay.title)}</p>
    ${v.invoice
      ? invoiceLink('Скачать счёт PDF', v.payment === 'awaiting' ? 'btn' : 'btn ghost')
      : `<span class="btn ghost" aria-disabled="true">${icon.doc}Счёт после подбора</span>`}
  </aside>`;
}

// «2-3 рабочих дня после оплаты» → «2–3 рабочих дня после оплаты»
const etaTitle = (eta) => `Отгрузка за ${eta.replace(/(\d)-(\d)/, '$1–$2')}`;

// Срок отгрузки — свойство группы, а не строки: позиции сгруппированы по сроку.
function groups(items) {
  const map = new Map();
  const add = (key, head, cls, item) => {
    if (!map.has(key)) map.set(key, { head, cls, items: [] });
    map.get(key).items.push(item);
  };
  for (const i of items) {
    if (i.status === 'matched') add(`eta:${i.shippingEta}`, `${icon.truck}${esc(i.shippingEta ? etaTitle(i.shippingEta) : 'Срок отгрузки уточняется')}`, '', i);
  }
  for (const i of items) if (i.status === 'pending') add('pending', `${icon.clock}Ищем у поставщиков`, 'wait', i);
  for (const i of items) if (i.status === 'excluded') add('out', `${icon.minus}Убраны из заказа`, 'out', i);
  return [...map.values()];
}

function spec(v) {
  return `<section class="card spec" aria-labelledby="spec-h">
    <div class="spec-head"><h2 id="spec-h">Спецификация</h2></div>
    <div class="cols th" aria-hidden="true"><span>№</span><span>Ваша позиция → подобрали</span><span>Кол-во × цена</span><span class="r">Сумма</span></div>
    ${groups(v.items).map((g) => `<div class="group">
      <p class="g-head ${g.cls}">${g.head}</p>
      ${g.items.map(row).join('')}
    </div>`).join('')}
    <div class="total"><span>Итого за ${v.priced.length} из ${order.totalCount} ${plural(order.totalCount, 'позицию', 'позиции', 'позиций')}</span><b>${v.priced.length ? money(v.total) : '—'}</b></div>
  </section>`;
}

function row(i) {
  const qty = `${i.quantity} ${esc(i.unit)}`;
  const names = `<div>
      <p class="asked">${esc(i.clientName)}</p>
      ${i.status === 'matched' || (i.status === 'excluded' && i.supplierName) ? `<p class="got"><span class="elbow" aria-hidden="true"></span><span>${esc(i.supplierName || '')}</span></p>` : ''}
    </div>`;

  let qp, sum;
  if (i.status === 'matched') {
    qp = `${qty} <span class="x">× ${money(i.unitPriceKopecks)}</span>`;
    sum = money(i.lineTotalKopecks);
  } else {
    qp = qty;
    sum = `<span class="later">${i.status === 'pending' ? 'цена после подбора' : 'не входит'}</span>`;
  }

  const picked = answers[i.id];
  const ask = i.question ? `<div class="ask" role="group" aria-label="Вопрос менеджера">
      <b>${esc(i.question)}</b>
      <div class="ask-opts">${i.options.map((o) =>
        `<button type="button" class="btn" data-answer="${i.id}" data-option="${esc(o)}" aria-pressed="${picked === o}">${esc(o)}</button>`).join('')}</div>
      ${picked ? `<p class="ask-done">${icon.check}Ответ отправлен</p>` : ''}
    </div>` : '';

  return `<div class="cols row ${i.status === 'pending' ? 'pending' : i.status === 'excluded' ? 'out' : ''}" id="item-${i.id}">
    <span class="num">${i.id}</span>
    ${names}
    <p class="qp">${qp}<span class="m-sum">${sum}</span></p>
    <p class="sum r">${sum}</p>
    ${ask}
  </div>`;
}

function requisites() {
  const p = order.payer;
  const rows = [['Плательщик', p.name], ['ИНН', p.inn], ['КПП', p.kpp], ['Адрес', p.address], ['Почта для документов', p.email]];
  return `<section class="card req" id="req" aria-labelledby="req-h">
    <div class="req-head"><h2 id="req-h">Реквизиты плательщика</h2><button type="button" class="btn ghost" data-copy>${icon.copy}<span>Скопировать</span></button></div>
    <dl>${rows.map(([k, val]) => `<div><dt>${k}</dt><dd>${esc(val)}</dd></div>`).join('')}</dl>
  </section>`;
}

async function onClick(e) {
  const t = e.target.closest('[data-answer],[data-scroll],[data-copy]');
  if (!t) return;
  if (t.dataset.scroll) {
    document.getElementById(t.dataset.scroll)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  } else if (t.dataset.answer) {
    answers[t.dataset.answer] = t.dataset.option;
    render();
    document.getElementById(`item-${t.dataset.answer}`)?.scrollIntoView({ block: 'nearest' });
  } else if ('copy' in t.dataset) {
    const p = order.payer;
    const text = `${p.name}\nИНН ${p.inn}, КПП ${p.kpp}\n${p.address}\n${p.email}`;
    const label = t.querySelector('span');
    try { await navigator.clipboard.writeText(text); label.textContent = 'Скопировано'; }
    catch { label.textContent = 'Не скопировалось'; }
  }
}
