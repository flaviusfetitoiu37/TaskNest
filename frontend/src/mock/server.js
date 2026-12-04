import { toDateString } from '../format.js';
import { createSeed, DEFAULT_CATEGORIES } from './data.js';

const STORAGE_KEY = 'tasknest.mock-db';
const LATENCY_MS = 120;
const UPCOMING_DAYS = 7;
const UPCOMING_LIMIT = 5;
const WEEK_COUNT = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const badRequest = (message) => new HttpError(400, message);
const forbidden = (message) => new HttpError(403, message);
const notFound = (message) => new HttpError(404, message);
const conflict = (message) => new HttpError(409, message);

let db = null;

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    return;
  }
}

function load() {
  if (db) {
    return db;
  }
  try {
    db = JSON.parse(localStorage.getItem(STORAGE_KEY));
  } catch {
    db = null;
  }
  if (!db) {
    db = createSeed();
    save();
  }
  return db;
}

export function resetMockData() {
  localStorage.removeItem(STORAGE_KEY);
  db = null;
}

function nextId(kind) {
  db.counters[kind] += 1;
  return db.counters[kind];
}

function required(value, message) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw badRequest(message);
  }
}

function maxLength(value, max, message) {
  if (typeof value === 'string' && value.length > max) {
    throw badRequest(message);
  }
}

function inRange(value, min, max, message) {
  if (typeof value !== 'number' || Number.isNaN(value) || value < min || value > max) {
    throw badRequest(message);
  }
}

const cleanText = (text) => (typeof text === 'string' && text.trim() !== '' ? text.trim() : null);
const round = (amount) => Math.round(amount * 100) / 100;
const byName = (a, b) => a.name.localeCompare(b.name, 'ro');
const normalizeEmail = (email) => email.trim().toLowerCase();
const userName = (userId) => db.users.find((user) => user.id === userId)?.name ?? '';

function addDays(dateString, days) {
  const [year, month, day] = dateString.split('-').map(Number);
  return toDateString(new Date(year, month - 1, day + days));
}

function createUser(name, email, password, role) {
  const user = { id: nextId('user'), name: name.trim(), email: normalizeEmail(email), password, role };
  db.users.push(user);
  for (const categoryName of DEFAULT_CATEGORIES) {
    db.categories.push({ id: nextId('category'), userId: user.id, name: categoryName, monthlyLimit: null });
  }
  return user;
}

function authResponse(user) {
  return { token: `mock-token-${user.id}`, user: { id: user.id, name: user.name, email: user.email, role: user.role } };
}

function findList(listId) {
  const list = db.lists.find((item) => item.id === listId);
  if (!list) {
    throw notFound('Lista nu exista.');
  }
  return list;
}

const canAccess = (list, userId) =>
  list.ownerId === userId || db.members.some((member) => member.listId === list.id && member.userId === userId);

function ensureAccess(listId, userId) {
  const list = findList(listId);
  if (!canAccess(list, userId)) {
    throw forbidden('Nu ai acces la aceasta lista.');
  }
  return list;
}

function ensureOwner(listId, userId) {
  const list = findList(listId);
  if (list.ownerId !== userId) {
    throw forbidden('Doar proprietarul listei poate face asta.');
  }
  return list;
}

const accessibleLists = (userId) => db.lists.filter((list) => canAccess(list, userId));

function accessibleTasks(userId) {
  const listIds = new Set(accessibleLists(userId).map((list) => list.id));
  return db.tasks.filter((task) => listIds.has(task.listId));
}

function validateTask(body) {
  required(body.title, 'Titlul sarcinii este obligatoriu.');
  maxLength(body.title, 200, 'Titlul este prea lung.');
  maxLength(body.description, 1000, 'Descrierea este prea lunga.');
}

function findTask(taskId, userId) {
  const task = db.tasks.find((item) => item.id === taskId);
  if (!task) {
    throw notFound('Sarcina nu exista.');
  }
  ensureAccess(task.listId, userId);
  return task;
}

function parseMonth(month) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month ?? '')) {
    throw badRequest('Luna trebuie sa fie de forma AAAA-LL.');
  }
  return month;
}

function validateCategory(body) {
  required(body.name, 'Numele categoriei este obligatoriu.');
  maxLength(body.name, 50, 'Numele categoriei este prea lung.');
  if (body.monthlyLimit !== null && body.monthlyLimit !== undefined) {
    inRange(body.monthlyLimit, 0.01, 100000000, 'Limita trebuie sa fie mai mare ca 0.');
  }
}

function ensureCategoryNameIsFree(name, userId, exceptCategoryId) {
  const taken = db.categories.some(
    (category) => category.userId === userId && category.name === name && category.id !== exceptCategoryId,
  );
  if (taken) {
    throw conflict('Ai deja o categorie cu acest nume.');
  }
}

function validateResource(body) {
  required(body.name, 'Numele resursei este obligatoriu.');
  maxLength(body.name, 100, 'Numele resursei este prea lung.');
  maxLength(body.description, 300, 'Descrierea este prea lunga.');
}

function reservationDto(reservation, userId) {
  const resource = db.resources.find((item) => item.id === reservation.resourceId);
  return {
    id: reservation.id,
    resourceId: reservation.resourceId,
    resourceName: resource.name,
    userName: userName(reservation.userId),
    isMine: reservation.userId === userId,
    startTime: reservation.startTime,
    endTime: reservation.endTime,
  };
}

const routes = [];

function route(method, pattern, handler, options = {}) {
  const keys = [];
  const source = pattern.replace(/:(\w+)/g, (_, key) => {
    keys.push(key);
    return '(\\d+)';
  });
  routes.push({ method, regex: new RegExp(`^${source}$`), keys, handler, ...options });
}

route('POST', '/api/auth/register', ({ body }) => {
  required(body.name, 'Numele este obligatoriu.');
  maxLength(body.name, 100, 'Numele este prea lung.');
  required(body.email, 'E-mailul este obligatoriu.');
  if (!/^[^\s@]+@[^\s@]+$/.test(body.email)) {
    throw badRequest('E-mailul nu este valid.');
  }
  maxLength(body.email, 200, 'E-mailul este prea lung.');
  required(body.password, 'Parola este obligatorie.');
  if (body.password.length < 8) {
    throw badRequest('Parola trebuie sa aiba cel putin 8 caractere.');
  }
  maxLength(body.password, 72, 'Parola este prea lunga.');

  const email = normalizeEmail(body.email);
  if (db.users.some((user) => user.email === email)) {
    throw conflict('Exista deja un cont cu acest e-mail.');
  }
  return authResponse(createUser(body.name, email, body.password, 'User'));
}, { anonymous: true });

route('POST', '/api/auth/login', ({ body }) => {
  required(body.email, 'E-mailul este obligatoriu.');
  required(body.password, 'Parola este obligatorie.');

  const email = normalizeEmail(body.email);
  const user = db.users.find((item) => item.email === email);
  if (!user || user.password !== body.password) {
    throw new HttpError(401, 'E-mail sau parola gresita.');
  }
  return authResponse(user);
}, { anonymous: true });

route('GET', '/api/lists', ({ user }) =>
  accessibleLists(user.id)
    .sort(byName)
    .map((list) => ({
      id: list.id,
      name: list.name,
      isOwner: list.ownerId === user.id,
      openTaskCount: db.tasks.filter((task) => task.listId === list.id && !task.isDone).length,
      memberCount: db.members.filter((member) => member.listId === list.id).length,
    })),
);

route('POST', '/api/lists', ({ user, body }) => {
  required(body.name, 'Numele listei este obligatoriu.');
  maxLength(body.name, 100, 'Numele listei este prea lung.');
  const list = { id: nextId('list'), name: body.name.trim(), ownerId: user.id, createdAt: new Date().toISOString() };
  db.lists.push(list);
  return { id: list.id, name: list.name, isOwner: true, openTaskCount: 0, memberCount: 0 };
});

route('GET', '/api/lists/:id', ({ user, params }) => {
  const list = ensureAccess(params.id, user.id);
  const members = [{ userId: list.ownerId, name: userName(list.ownerId), isOwner: true }];
  db.members
    .filter((member) => member.listId === list.id)
    .sort((a, b) => a.joinedAt.localeCompare(b.joinedAt))
    .forEach((member) => members.push({ userId: member.userId, name: userName(member.userId), isOwner: false }));
  return { id: list.id, name: list.name, isOwner: list.ownerId === user.id, members };
});

route('PUT', '/api/lists/:id', ({ user, params, body }) => {
  required(body.name, 'Numele listei este obligatoriu.');
  maxLength(body.name, 100, 'Numele listei este prea lung.');
  ensureOwner(params.id, user.id).name = body.name.trim();
});

route('DELETE', '/api/lists/:id', ({ user, params }) => {
  const list = ensureOwner(params.id, user.id);
  db.lists = db.lists.filter((item) => item.id !== list.id);
  db.members = db.members.filter((member) => member.listId !== list.id);
  db.tasks = db.tasks.filter((task) => task.listId !== list.id);
});

route('POST', '/api/lists/:id/members', ({ user, params, body }) => {
  required(body.email, 'E-mailul este obligatoriu.');
  const list = ensureOwner(params.id, user.id);
  const invited = db.users.find((item) => item.email === normalizeEmail(body.email));
  if (!invited) {
    throw notFound('Utilizator inexistent.');
  }
  if (canAccess(list, invited.id)) {
    throw conflict('Utilizatorul este deja in lista.');
  }
  db.members.push({ listId: list.id, userId: invited.id, joinedAt: new Date().toISOString() });
});

route('DELETE', '/api/lists/:id/members/:memberId', ({ user, params }) => {
  const list = ensureOwner(params.id, user.id);
  const exists = db.members.some((member) => member.listId === list.id && member.userId === params.memberId);
  if (!exists) {
    throw notFound('Utilizatorul nu este membru al listei.');
  }
  db.members = db.members.filter((member) => !(member.listId === list.id && member.userId === params.memberId));
});

route('GET', '/api/lists/:id/tasks', ({ user, params }) => {
  ensureAccess(params.id, user.id);
  return db.tasks
    .filter((task) => task.listId === params.id)
    .sort((a, b) => Number(a.isDone) - Number(b.isDone) || a.createdAt.localeCompare(b.createdAt))
    .map((task) => ({
      id: task.id,
      listId: task.listId,
      title: task.title,
      description: task.description,
      dueDate: task.dueDate,
      isDone: task.isDone,
      createdByName: userName(task.createdById),
    }));
});

route('POST', '/api/lists/:id/tasks', ({ user, params, body }) => {
  validateTask(body);
  ensureAccess(params.id, user.id);
  db.tasks.push({
    id: nextId('task'),
    listId: params.id,
    createdById: user.id,
    title: body.title.trim(),
    description: cleanText(body.description),
    dueDate: body.dueDate || null,
    isDone: false,
    completedAt: null,
    createdAt: new Date().toISOString(),
  });
});

route('GET', '/api/tasks/upcoming', ({ user }) => {
  const limit = addDays(toDateString(new Date()), UPCOMING_DAYS);
  return accessibleTasks(user.id)
    .filter((task) => !task.isDone && task.dueDate && task.dueDate <= limit)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, UPCOMING_LIMIT)
    .map((task) => ({
      id: task.id,
      listId: task.listId,
      listName: findList(task.listId).name,
      title: task.title,
      dueDate: task.dueDate,
    }));
});

route('PUT', '/api/tasks/:id', ({ user, params, body }) => {
  validateTask(body);
  const task = findTask(params.id, user.id);
  const isDone = Boolean(body.isDone);
  task.title = body.title.trim();
  task.description = cleanText(body.description);
  task.dueDate = body.dueDate || null;
  if (task.isDone !== isDone) {
    task.isDone = isDone;
    task.completedAt = isDone ? new Date().toISOString() : null;
  }
});

route('DELETE', '/api/tasks/:id', ({ user, params }) => {
  const task = findTask(params.id, user.id);
  db.tasks = db.tasks.filter((item) => item.id !== task.id);
});

route('GET', '/api/categories', ({ user }) =>
  db.categories
    .filter((category) => category.userId === user.id)
    .sort(byName)
    .map(({ id, name, monthlyLimit }) => ({ id, name, monthlyLimit })),
);

route('POST', '/api/categories', ({ user, body }) => {
  validateCategory(body);
  const name = body.name.trim();
  ensureCategoryNameIsFree(name, user.id, null);
  db.categories.push({ id: nextId('category'), userId: user.id, name, monthlyLimit: body.monthlyLimit ?? null });
});

route('PUT', '/api/categories/:id', ({ user, params, body }) => {
  validateCategory(body);
  const category = db.categories.find((item) => item.id === params.id && item.userId === user.id);
  if (!category) {
    throw notFound('Categoria nu exista.');
  }
  const name = body.name.trim();
  ensureCategoryNameIsFree(name, user.id, category.id);
  category.name = name;
  category.monthlyLimit = body.monthlyLimit ?? null;
});

route('GET', '/api/transactions', ({ user, query }) => {
  const month = parseMonth(query.get('month'));
  return db.transactions
    .filter((transaction) => transaction.userId === user.id && transaction.date.startsWith(month))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
    .map((transaction) => ({
      id: transaction.id,
      type: transaction.type,
      amount: transaction.amount,
      date: transaction.date,
      note: transaction.note,
      categoryId: transaction.categoryId,
      categoryName: db.categories.find((category) => category.id === transaction.categoryId).name,
    }));
});

route('POST', '/api/transactions', ({ user, body }) => {
  if (body.type !== 'Income' && body.type !== 'Expense') {
    throw badRequest('Tipul tranzactiei nu este valid.');
  }
  inRange(body.amount, 0.01, 100000000, 'Suma trebuie sa fie mai mare ca 0.');
  maxLength(body.note, 200, 'Nota este prea lunga.');
  const category = db.categories.find((item) => item.id === body.categoryId && item.userId === user.id);
  if (!category) {
    throw badRequest('Alege o categorie.');
  }
  if (!body.date) {
    throw badRequest('Alege o data.');
  }
  db.transactions.push({
    id: nextId('transaction'),
    userId: user.id,
    categoryId: category.id,
    type: body.type,
    amount: round(body.amount),
    date: body.date,
    note: cleanText(body.note),
  });
});

route('DELETE', '/api/transactions/:id', ({ user, params }) => {
  const exists = db.transactions.some((item) => item.id === params.id && item.userId === user.id);
  if (!exists) {
    throw notFound('Tranzactia nu exista.');
  }
  db.transactions = db.transactions.filter((item) => item.id !== params.id);
});

route('GET', '/api/budget/summary', ({ user, query }) => {
  const month = parseMonth(query.get('month'));
  const inMonth = db.transactions.filter(
    (transaction) => transaction.userId === user.id && transaction.date.startsWith(month),
  );
  const sum = (items) => round(items.reduce((total, item) => total + item.amount, 0));
  const income = sum(inMonth.filter((transaction) => transaction.type === 'Income'));
  const expenses = sum(inMonth.filter((transaction) => transaction.type === 'Expense'));

  const byCategory = db.categories
    .filter((category) => category.userId === user.id)
    .map((category) => ({
      categoryId: category.id,
      name: category.name,
      spent: sum(inMonth.filter((t) => t.type === 'Expense' && t.categoryId === category.id)),
      monthlyLimit: category.monthlyLimit,
    }))
    .filter((category) => category.spent > 0 || category.monthlyLimit !== null)
    .sort((a, b) => b.spent - a.spent);

  return { income, expenses, available: round(income - expenses), byCategory };
});

route('GET', '/api/resources', ({ user }) =>
  db.resources
    .filter((resource) => user.role === 'Admin' || resource.isActive)
    .sort(byName)
    .map(({ id, name, description, isActive }) => ({ id, name, description, isActive })),
);

route('POST', '/api/resources', ({ body }) => {
  validateResource(body);
  db.resources.push({
    id: nextId('resource'),
    name: body.name.trim(),
    description: cleanText(body.description),
    isActive: body.isActive !== false,
  });
}, { admin: true });

route('PUT', '/api/resources/:id', ({ params, body }) => {
  validateResource(body);
  const resource = db.resources.find((item) => item.id === params.id);
  if (!resource) {
    throw notFound('Resursa nu exista.');
  }
  resource.name = body.name.trim();
  resource.description = cleanText(body.description);
  resource.isActive = body.isActive !== false;
}, { admin: true });

route('GET', '/api/resources/:id/reservations', ({ user, params, query }) => {
  const start = new Date(query.get('start'));
  const end = new Date(query.get('end'));
  return db.reservations
    .filter(
      (reservation) =>
        reservation.resourceId === params.id &&
        new Date(reservation.startTime) < end &&
        new Date(reservation.endTime) > start,
    )
    .sort((a, b) => a.startTime.localeCompare(b.startTime))
    .map((reservation) => reservationDto(reservation, user.id));
});

route('GET', '/api/reservations/mine', ({ user }) =>
  db.reservations
    .filter((reservation) => reservation.userId === user.id && new Date(reservation.endTime) > new Date())
    .sort((a, b) => a.startTime.localeCompare(b.startTime))
    .map((reservation) => reservationDto(reservation, user.id)),
);

route('POST', '/api/reservations', ({ user, body }) => {
  const start = new Date(body.startTime);
  const end = new Date(body.endTime);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    throw badRequest('Ora de sfarsit trebuie sa fie dupa ora de inceput.');
  }
  if (end <= new Date()) {
    throw badRequest('Nu poti rezerva un interval din trecut.');
  }
  if (end - start > DAY_MS) {
    throw badRequest('O rezervare poate dura cel mult 24 de ore.');
  }
  const resource = db.resources.find((item) => item.id === body.resourceId && item.isActive);
  if (!resource) {
    throw notFound('Resursa nu exista sau nu mai este disponibila.');
  }
  const overlaps = db.reservations.some(
    (reservation) =>
      reservation.resourceId === resource.id &&
      new Date(reservation.startTime) < end &&
      new Date(reservation.endTime) > start,
  );
  if (overlaps) {
    throw conflict('Intervalul se suprapune cu o alta rezervare.');
  }
  db.reservations.push({
    id: nextId('reservation'),
    resourceId: resource.id,
    userId: user.id,
    startTime: start.toISOString(),
    endTime: end.toISOString(),
  });
});

route('DELETE', '/api/reservations/:id', ({ user, params }) => {
  const reservation = db.reservations.find((item) => item.id === params.id);
  if (!reservation) {
    throw notFound('Rezervarea nu exista.');
  }
  if (reservation.userId !== user.id && user.role !== 'Admin') {
    throw forbidden('Poti anula doar rezervarile tale.');
  }
  db.reservations = db.reservations.filter((item) => item.id !== reservation.id);
});

route('GET', '/api/stats', ({ user }) => {
  const tasks = accessibleTasks(user.id);
  const now = new Date();
  const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const daysSinceMonday = (todayUtc.getUTCDay() + 6) % 7;
  const firstWeek = todayUtc.getTime() - (daysSinceMonday + 7 * (WEEK_COUNT - 1)) * DAY_MS;
  const completed = tasks.filter((task) => task.completedAt).map((task) => new Date(task.completedAt).getTime());

  const weeks = Array.from({ length: WEEK_COUNT }, (_, index) => {
    const weekStart = firstWeek + index * 7 * DAY_MS;
    const weekEnd = weekStart + 7 * DAY_MS;
    return {
      weekStart: new Date(weekStart).toISOString().slice(0, 10),
      done: completed.filter((time) => time >= weekStart && time < weekEnd).length,
    };
  });

  return { totalTasks: tasks.length, doneTasks: tasks.filter((task) => task.isDone).length, weeks };
});

function findRoute(method, pathname) {
  for (const candidate of routes) {
    const match = candidate.regex.exec(pathname);
    if (candidate.method === method && match) {
      const params = {};
      candidate.keys.forEach((key, index) => {
        params[key] = Number(match[index + 1]);
      });
      return { route: candidate, params };
    }
  }
  return null;
}

function authenticate(header) {
  const match = /^Bearer mock-token-(\d+)$/.exec(header ?? '');
  return match ? db.users.find((user) => user.id === Number(match[1])) ?? null : null;
}

function respond(status, data) {
  if (data === undefined) {
    return new Response(null, { status });
  }
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function mockFetch(url, { method = 'GET', headers = {}, body } = {}) {
  await delay(LATENCY_MS);

  try {
    load();
    const { pathname, searchParams } = new URL(url);
    const matched = findRoute(method, pathname);
    if (!matched) {
      throw notFound('Ruta nu exista.');
    }

    const user = authenticate(headers.Authorization);
    if (!matched.route.anonymous && !user) {
      throw new HttpError(401, 'Autentificarea este necesara.');
    }
    if (matched.route.admin && user.role !== 'Admin') {
      throw forbidden('Nu ai voie sa faci asta.');
    }

    const data = matched.route.handler({
      user,
      params: matched.params,
      query: searchParams,
      body: body ? JSON.parse(body) : {},
    });

    save();
    return respond(data === undefined ? 204 : 200, data);
  } catch (error) {
    if (error instanceof HttpError) {
      return respond(error.status, { message: error.message });
    }
    console.error(error);
    return respond(500, { message: 'Eroare in serverul demo.' });
  }
}
