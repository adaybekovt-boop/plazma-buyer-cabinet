// Проверка учебных данных: сумма каждой строки и общий итог.
// Запуск: node scripts/check-data.mjs
import { readFileSync } from 'node:fs';

const order = JSON.parse(readFileSync(new URL('../data/order.json', import.meta.url)));
let errors = 0;
let total = 0;

for (const i of order.items) {
  if (i.status !== 'matched') continue;
  const expected = i.unitPriceKopecks * i.quantity;
  if (expected !== i.lineTotalKopecks) {
    console.error(`Позиция ${i.id}: ${i.unitPriceKopecks} × ${i.quantity} = ${expected}, в данных ${i.lineTotalKopecks}`);
    errors++;
  }
  total += i.lineTotalKopecks;
}

const matched = order.items.filter((i) => i.status === 'matched').length;
if (matched !== order.processedCount) { console.error(`Подобрано ${matched}, в данных processedCount ${order.processedCount}`); errors++; }
if (total !== order.totalKopecks) { console.error(`Итог ${total}, в данных totalKopecks ${order.totalKopecks}`); errors++; }

console.log(`Подобрано ${matched} из ${order.items.length}, итог ${(total / 100).toLocaleString('ru-RU')} ₽`);
process.exit(errors ? 1 : 0);
