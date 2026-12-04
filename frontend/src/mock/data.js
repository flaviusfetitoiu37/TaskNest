import { toDateString } from '../format.js';

export const demoAccounts = [
  { name: 'Ana Popescu', email: 'ana@exemplu.ro', password: 'Parola123', role: 'proprietara listelor' },
  { name: 'Mihai Ionescu', email: 'mihai@exemplu.ro', password: 'Parola123', role: 'membru in listele partajate' },
  { name: 'Ioana Marin', email: 'ioana@exemplu.ro', password: 'Parola123', role: 'membra in listele partajate' },
  { name: 'Administrator', email: 'admin@tasknest.local', password: 'Admin1234', role: 'administrator' },
];

export const DEFAULT_CATEGORIES = ['Salariu', 'Mancare', 'Transport', 'Facturi', 'Altele'];

function dateAt(dayShift) {
  const date = new Date();
  date.setDate(date.getDate() + dayShift);
  return date;
}

function dueIn(days) {
  return toDateString(dateAt(days));
}

function isoAt(dayShift, hour) {
  const date = dateAt(dayShift);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
}

function monthDate(monthShift, day) {
  const now = new Date();
  const lastDay = new Date(now.getFullYear(), now.getMonth() + monthShift + 1, 0).getDate();
  const limit = monthShift === 0 ? now.getDate() : lastDay;
  return toDateString(new Date(now.getFullYear(), now.getMonth() + monthShift, Math.min(day, limit)));
}

export function createSeed() {
  const counters = { user: 0, list: 0, task: 0, category: 0, transaction: 0, resource: 0, reservation: 0 };
  const next = (kind) => ++counters[kind];

  const db = {
    counters,
    users: [],
    lists: [],
    members: [],
    tasks: [],
    categories: [],
    transactions: [],
    resources: [],
    reservations: [],
  };

  const userIds = {};
  for (const account of [demoAccounts[3], ...demoAccounts.slice(0, 3)]) {
    const id = next('user');
    userIds[account.email] = id;
    db.users.push({
      id,
      name: account.name,
      email: account.email,
      password: account.password,
      role: account.email === 'admin@tasknest.local' ? 'Admin' : 'User',
    });
    for (const name of DEFAULT_CATEGORIES) {
      db.categories.push({ id: next('category'), userId: id, name, monthlyLimit: null });
    }
  }

  const ana = userIds['ana@exemplu.ro'];
  const mihai = userIds['mihai@exemplu.ro'];
  const ioana = userIds['ioana@exemplu.ro'];

  function addList(name, ownerId, memberIds) {
    const id = next('list');
    db.lists.push({ id, name, ownerId, createdAt: isoAt(-30, 9) });
    for (const userId of memberIds) {
      db.members.push({ listId: id, userId, joinedAt: isoAt(-29, 9) });
    }
    return id;
  }

  function addTask(listId, createdById, title, { dueDate = null, description = null, doneDaysAgo = null } = {}) {
    db.tasks.push({
      id: next('task'),
      listId,
      createdById,
      title,
      description,
      dueDate,
      isDone: doneDaysAgo !== null,
      completedAt: doneDaysAgo === null ? null : isoAt(-doneDaysAgo, 12),
      createdAt: isoAt(-(doneDaysAgo ?? 0) - 1, 10),
    });
  }

  const shopping = addList('Cumparaturi', ana, [mihai, ioana]);
  addTask(shopping, mihai, 'Lapte');
  addTask(shopping, ana, 'Paine');
  addTask(shopping, ana, 'Detergent', { dueDate: dueIn(3) });
  addTask(shopping, ioana, 'Cafea');
  addTask(shopping, mihai, 'Fructe');
  addTask(shopping, ioana, 'Oua', { doneDaysAgo: 1 });

  const apartment = addList('Apartament', ana, [mihai]);
  addTask(apartment, ana, 'Plateste chiria', { dueDate: dueIn(3), description: 'Transfer catre proprietar, pana pe 5.' });
  addTask(apartment, mihai, 'Repara robinetul de la baie', { dueDate: dueIn(10) });
  addTask(apartment, ana, 'Cumpara becuri pentru hol');
  addTask(apartment, mihai, 'Scoate gunoiul', { doneDaysAgo: 3 });

  const college = addList('Facultate', ana, []);
  addTask(college, ana, 'Trimite tema TW', { dueDate: dueIn(1), description: 'Arhiva cu proiectul si documentatia.' });
  addTask(college, ana, 'Termina laboratorul de baze de date', { dueDate: dueIn(4) });
  addTask(college, ana, 'Citeste capitolul despre UML');
  addTask(college, ana, 'Pregateste prezentarea proiectului');
  addTask(college, ana, 'Imprumuta cartea de la biblioteca');
  addTask(college, ana, 'Actualizeaza CV-ul');
  addTask(college, ana, 'Programeaza consultatia cu profesorul', { dueDate: dueIn(6) });
  addTask(college, ana, 'Recapituleaza cursul de retele');
  [2, 5, 8, 10, 13, 16, 19, 22, 26].forEach((daysAgo, index) => {
    addTask(college, ana, `Sarcina finalizata ${index + 1}`, { doneDaysAgo: daysAgo });
  });

  const categoryOf = (userId, name) =>
    db.categories.find((category) => category.userId === userId && category.name === name);

  categoryOf(ana, 'Mancare').monthlyLimit = 500;
  categoryOf(ana, 'Transport').monthlyLimit = 200;

  const monthly = [
    ['Income', 'Salariu', 2000, 1, 'Salariu'],
    ['Expense', 'Mancare', 250, 3, 'Cumparaturi saptamanale'],
    ['Expense', 'Mancare', 80, 8, 'Pizza cu prietenii'],
    ['Expense', 'Mancare', 70, 14, 'Cafea si desert'],
    ['Expense', 'Transport', 120, 2, 'Abonament autobuz'],
    ['Expense', 'Transport', 130, 10, 'Benzina'],
    ['Expense', 'Facturi', 120, 5, 'Curent'],
    ['Expense', 'Facturi', 80, 6, 'Internet'],
    ['Expense', 'Altele', 60, 9, 'Cinema'],
    ['Expense', 'Altele', 90, 12, 'Carte'],
  ];

  for (const monthShift of [0, -1]) {
    for (const [type, category, amount, day, note] of monthly) {
      db.transactions.push({
        id: next('transaction'),
        userId: ana,
        categoryId: categoryOf(ana, category).id,
        type,
        amount,
        date: monthDate(monthShift, day),
        note,
      });
    }
  }

  const washer = next('resource');
  db.resources.push({ id: washer, name: 'Masina de spalat', description: 'Baia de la etajul 1', isActive: true });
  const dryer = next('resource');
  db.resources.push({ id: dryer, name: 'Uscator de rufe', description: 'Camera de langa baie', isActive: true });
  db.resources.push({ id: next('resource'), name: 'Loc de parcare', description: 'Locul 14, curtea interioara', isActive: false });

  const bookings = [
    [washer, mihai, 1, 17],
    [washer, ioana, 1, 19],
    [washer, ana, 1, 20],
    [washer, ana, 2, 18],
    [dryer, ioana, 1, 10],
  ];

  for (const [resourceId, userId, dayShift, hour] of bookings) {
    db.reservations.push({
      id: next('reservation'),
      resourceId,
      userId,
      startTime: isoAt(dayShift, hour),
      endTime: isoAt(dayShift, hour + 1),
    });
  }

  return db;
}
