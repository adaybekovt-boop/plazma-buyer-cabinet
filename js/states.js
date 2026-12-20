// Модель статусов глазами покупателя.
// Обработка заявки (stage) и оплата (payment) — независимые оси.
// Нужно ли действие покупателя (action) — флаг поверх этапа, а не отдельный этап.

export const STAGES = [
  { id: 'received',    title: 'Получена' },
  { id: 'matching',    title: 'Подбор товаров' },
  { id: 'offer',       title: 'Предложение готово' },
  { id: 'fulfillment', title: 'Сборка и отгрузка' },
  { id: 'done',        title: 'Получен' },
];

export const PAYMENT = {
  none:     { dot: '',     title: 'Счёт ещё не выставлен' },
  preview:  { dot: '',     title: 'Оплата пока не нужна' },
  awaiting: { dot: 'wait', title: 'Ждём оплату' },
  paid:     { dot: 'ok',   title: 'Оплачено' },
};

const exclude10 = (items) => items.map((i) => (i.status === 'pending' ? { ...i, status: 'excluded' } : i));

// Базовое состояние «matching» — ровно учебные данные (9 из 10, не оплачено).
// Остальные смоделированы из тех же данных, чтобы показать смену интерфейса.
export const SCENARIOS = [
  {
    id: 'received', label: 'Получена',
    build: (o) => ({
      stage: 'received', payment: 'none', invoice: false,
      headline: 'Заявка у менеджера',
      lead: 'Цены появятся по мере подбора.',
      next: null,
      items: o.items.map((i) => ({ ...i, status: 'pending', supplierName: null, supplierSku: null, unitPriceKopecks: null, lineTotalKopecks: null, shippingEta: null, waitText: 'Ещё не начали подбор' })),
    }),
  },
  {
    id: 'matching', label: 'Подбор',
    build: (o) => ({
      stage: 'matching', payment: 'preview', invoice: true,
      headline: `Подобрали ${o.processedCount} из ${o.totalCount} позиций`,
      lead: 'Осталось найти тройник DN160/110 45°.',
      next: null,
      items: o.items,
    }),
  },
  {
    id: 'question', label: 'Нужен ответ',
    build: (o) => ({
      stage: 'matching', payment: 'preview', invoice: true,
      headline: 'Нужен ваш ответ по тройнику',
      lead: '',
      next: { title: 'Тройника DN160/110 45° нет у поставщиков в срок', text: '', button: 'Ответить', scrollTo: 'item-10' },
      items: o.items.map((i) => (i.status === 'pending'
        ? { ...i, question: 'Подойдёт тройник под 87° или убрать позицию?', options: ['Подойдёт 87°', 'Убрать позицию', 'Ждать 45°'] }
        : i)),
    }),
  },
  {
    id: 'awaiting', label: 'Ждём оплату',
    build: (o) => ({
      stage: 'offer', payment: 'awaiting', invoice: true,
      headline: 'Предложение готово',
      lead: 'Тройник убрали по вашему ответу.',
      next: { title: 'Оплатите счёт', text: 'Отгрузка начнётся после оплаты.', button: 'Скачать счёт', download: true },
      items: exclude10(o.items),
    }),
  },
  {
    id: 'paid', label: 'Оплачено',
    build: (o) => ({
      stage: 'fulfillment', payment: 'paid', invoice: true,
      headline: 'Собираем заказ',
      lead: 'Отгрузка за 2–7 рабочих дней.',
      next: null,
      items: exclude10(o.items),
    }),
  },
  {
    id: 'done', label: 'Получен',
    build: (o) => ({
      stage: 'done', payment: 'paid', invoice: true,
      headline: 'Заказ получен',
      lead: '',
      next: null,
      items: exclude10(o.items),
    }),
  },
];

export const DEFAULT_SCENARIO = 'matching';
