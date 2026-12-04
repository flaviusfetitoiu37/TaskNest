import { beforeEach, describe, expect, it } from 'vitest';
import { mockFetch } from '../src/mock/server.js';

const BASE = 'http://api.test';

async function call(path, { method = 'GET', token, body } = {}) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const response = await mockFetch(BASE + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, data: text ? JSON.parse(text) : null };
}

async function login(email, password = 'Parola123') {
  const { data } = await call('/api/auth/login', { method: 'POST', body: { email, password } });
  return data.token;
}

const NOW = Date.now();
const hoursFromNow = (hours) => new Date(NOW + hours * 3600 * 1000).toISOString();
const currentMonth = () => new Date().toISOString().slice(0, 7);

let ana;
let mihai;
let ioana;
let admin;

beforeEach(async () => {
  localStorage.clear();
  ana = await login('ana@exemplu.ro');
  mihai = await login('mihai@exemplu.ro');
  ioana = await login('ioana@exemplu.ro');
  admin = await login('admin@tasknest.local', 'Admin1234');
});

describe('autentificare', () => {
  it('inregistrarea creeaza contul si intoarce token si utilizator', async () => {
    const { status, data } = await call('/api/auth/register', {
      method: 'POST',
      body: { name: 'Student Nou', email: 'Nou@Exemplu.ro', password: 'parola1234' },
    });
    expect(status).toBe(200);
    expect(data.token).toBeTruthy();
    expect(data.user).toMatchObject({ name: 'Student Nou', email: 'nou@exemplu.ro', role: 'User' });
  });

  it('contul nou primeste categoriile implicite', async () => {
    const { data } = await call('/api/auth/register', {
      method: 'POST',
      body: { name: 'Student Nou', email: 'nou@exemplu.ro', password: 'parola1234' },
    });
    const categories = await call('/api/categories', { token: data.token });
    expect(categories.data.map((c) => c.name).sort()).toEqual(['Altele', 'Facturi', 'Mancare', 'Salariu', 'Transport']);
  });

  it.each([
    [{ name: '', email: 'a@b.ro', password: 'parola1234' }, 'Numele este obligatoriu.'],
    [{ name: 'A', email: '', password: 'parola1234' }, 'E-mailul este obligatoriu.'],
    [{ name: 'A', email: 'fara-arond', password: 'parola1234' }, 'E-mailul nu este valid.'],
    [{ name: 'A', email: 'a@b.ro', password: '' }, 'Parola este obligatorie.'],
    [{ name: 'A', email: 'a@b.ro', password: 'scurta' }, 'Parola trebuie sa aiba cel putin 8 caractere.'],
    [{ name: 'A', email: 'a@b.ro', password: 'x'.repeat(73) }, 'Parola este prea lunga.'],
    [{ name: 'A'.repeat(101), email: 'a@b.ro', password: 'parola1234' }, 'Numele este prea lung.'],
  ])('inregistrarea respinge datele invalide (%#)', async (body, message) => {
    const { status, data } = await call('/api/auth/register', { method: 'POST', body });
    expect(status).toBe(400);
    expect(data.message).toBe(message);
  });

  it('inregistrarea respinge un e-mail existent, indiferent de majuscule', async () => {
    const { status, data } = await call('/api/auth/register', {
      method: 'POST',
      body: { name: 'Ana', email: 'ANA@exemplu.ro', password: 'parola1234' },
    });
    expect(status).toBe(409);
    expect(data.message).toBe('Exista deja un cont cu acest e-mail.');
  });

  it('autentificarea respinge parola gresita si contul inexistent cu acelasi mesaj', async () => {
    for (const body of [
      { email: 'ana@exemplu.ro', password: 'gresita123' },
      { email: 'nimeni@exemplu.ro', password: 'Parola123' },
    ]) {
      const { status, data } = await call('/api/auth/login', { method: 'POST', body });
      expect(status).toBe(401);
      expect(data.message).toBe('E-mail sau parola gresita.');
    }
  });

  it('rutele protejate cer token', async () => {
    expect((await call('/api/lists')).status).toBe(401);
    expect((await call('/api/lists', { token: 'invalid' })).status).toBe(401);
  });

  it('o ruta necunoscuta intoarce 404', async () => {
    expect((await call('/api/nu-exista', { token: ana })).status).toBe(404);
  });
});

describe('liste si sarcini', () => {
  it('creeaza, redenumeste si sterge o lista', async () => {
    const created = await call('/api/lists', { method: 'POST', token: ana, body: { name: '  Vacanta  ' } });
    expect(created.status).toBe(200);
    expect(created.data).toMatchObject({ name: 'Vacanta', isOwner: true, openTaskCount: 0, memberCount: 0 });

    const id = created.data.id;
    expect((await call(`/api/lists/${id}`, { method: 'PUT', token: ana, body: { name: 'Concediu' } })).status).toBe(204);
    expect((await call(`/api/lists/${id}`, { token: ana })).data.name).toBe('Concediu');
    expect((await call(`/api/lists/${id}`, { method: 'DELETE', token: ana })).status).toBe(204);
    expect((await call(`/api/lists/${id}`, { token: ana })).status).toBe(404);
  });

  it('respinge numele de lista gol sau prea lung', async () => {
    expect((await call('/api/lists', { method: 'POST', token: ana, body: { name: '' } })).data.message).toBe(
      'Numele listei este obligatoriu.',
    );
    const tooLong = await call('/api/lists', { method: 'POST', token: ana, body: { name: 'a'.repeat(101) } });
    expect(tooLong.status).toBe(400);
    expect(tooLong.data.message).toBe('Numele listei este prea lung.');
  });

  it('o lista contine proprietarul si membrii, iar utilizatorul vede doar listele lui', async () => {
    const names = (await call('/api/lists', { token: ana })).data.map((l) => l.name);
    expect(names).toEqual(['Apartament', 'Cumparaturi', 'Facultate']);

    const details = await call('/api/lists/1', { token: ana });
    expect(details.data.members).toEqual([
      { userId: expect.any(Number), name: 'Ana Popescu', isOwner: true },
      { userId: expect.any(Number), name: 'Mihai Ionescu', isOwner: false },
      { userId: expect.any(Number), name: 'Ioana Marin', isOwner: false },
    ]);

    expect((await call('/api/lists', { token: ioana })).data.map((l) => l.name)).toEqual(['Cumparaturi']);
  });

  it('un utilizator fara acces primeste 403, iar un membru nu poate sterge lista', async () => {
    expect((await call('/api/lists/2', { token: ioana })).status).toBe(403);
    expect((await call('/api/lists/2/tasks', { token: ioana })).status).toBe(403);
    const removal = await call('/api/lists/1', { method: 'DELETE', token: mihai });
    expect(removal.status).toBe(403);
    expect(removal.data.message).toBe('Doar proprietarul listei poate face asta.');
  });

  it('invitatia respinge utilizatorul inexistent si pe cel deja membru', async () => {
    const missing = await call('/api/lists/1/members', { method: 'POST', token: ana, body: { email: 'nimeni@exemplu.ro' } });
    expect(missing.status).toBe(404);
    expect(missing.data.message).toBe('Utilizator inexistent.');

    const duplicate = await call('/api/lists/1/members', { method: 'POST', token: ana, body: { email: 'mihai@exemplu.ro' } });
    expect(duplicate.status).toBe(409);
    expect(duplicate.data.message).toBe('Utilizatorul este deja in lista.');
  });

  it('un membru scos din lista pierde accesul', async () => {
    const members = (await call('/api/lists/1', { token: ana })).data.members;
    const ioanaId = members.find((m) => m.name === 'Ioana Marin').userId;
    expect((await call(`/api/lists/1/members/${ioanaId}`, { method: 'DELETE', token: ana })).status).toBe(204);
    expect((await call('/api/lists/1', { token: ioana })).status).toBe(403);
  });

  it('adauga o sarcina cu numele autorului si o bifeaza', async () => {
    const add = await call('/api/lists/1/tasks', {
      method: 'POST',
      token: mihai,
      body: { title: '  Cumpara ceai  ', description: '   ', dueDate: null },
    });
    expect(add.status).toBe(204);

    const tasks = (await call('/api/lists/1/tasks', { token: ana })).data;
    const task = tasks.find((t) => t.title === 'Cumpara ceai');
    expect(task).toMatchObject({ createdByName: 'Mihai Ionescu', isDone: false, description: null });

    const done = await call(`/api/tasks/${task.id}`, {
      method: 'PUT',
      token: ana,
      body: { title: 'Cumpara ceai', description: null, dueDate: null, isDone: true },
    });
    expect(done.status).toBe(204);
    const after = (await call('/api/lists/1/tasks', { token: ana })).data.find((t) => t.id === task.id);
    expect(after.isDone).toBe(true);
  });

  it('listeaza sarcinile nefacute inaintea celor facute', async () => {
    const tasks = (await call('/api/lists/1/tasks', { token: ana })).data;
    const firstDone = tasks.findIndex((t) => t.isDone);
    expect(firstDone).toBeGreaterThan(0);
    expect(tasks.slice(firstDone).every((t) => t.isDone)).toBe(true);
  });

  it('respinge o sarcina fara titlu si accesul la sarcini straine', async () => {
    const empty = await call('/api/lists/1/tasks', { method: 'POST', token: ana, body: { title: '' } });
    expect(empty.status).toBe(400);
    expect(empty.data.message).toBe('Titlul sarcinii este obligatoriu.');

    const apartmentTask = (await call('/api/lists/2/tasks', { token: ana })).data[0];
    const foreign = await call(`/api/tasks/${apartmentTask.id}`, { method: 'DELETE', token: ioana });
    expect(foreign.status).toBe(403);
    expect((await call('/api/tasks/9999', { method: 'DELETE', token: ana })).status).toBe(404);
  });

  it('sarcinile apropiate sunt nefinalizate, ordonate dupa termen si limitate la 5', async () => {
    const upcoming = (await call('/api/tasks/upcoming', { token: ana })).data;
    expect(upcoming.length).toBeGreaterThan(0);
    expect(upcoming.length).toBeLessThanOrEqual(5);
    const dates = upcoming.map((t) => t.dueDate);
    expect(dates).toEqual([...dates].sort());
  });
});

describe('buget', () => {
  it('totalul lunii este venituri minus cheltuieli', async () => {
    const summary = (await call(`/api/budget/summary?month=${currentMonth()}`, { token: ana })).data;
    expect(summary.income).toBe(2000);
    expect(summary.expenses).toBe(1000);
    expect(summary.available).toBe(1000);
  });

  it('o cheltuiala noua modifica totalul si cheltuielile pe categorie', async () => {
    const month = currentMonth();
    const categories = (await call('/api/categories', { token: ana })).data;
    const food = categories.find((c) => c.name === 'Mancare');
    const before = (await call(`/api/budget/summary?month=${month}`, { token: ana })).data;
    const spentBefore = before.byCategory.find((c) => c.categoryId === food.id).spent;

    const add = await call('/api/transactions', {
      method: 'POST',
      token: ana,
      body: { type: 'Expense', amount: 150, date: `${month}-10`, categoryId: food.id, note: '  Pizza  ' },
    });
    expect(add.status).toBe(204);

    const after = (await call(`/api/budget/summary?month=${month}`, { token: ana })).data;
    expect(after.expenses).toBe(before.expenses + 150);
    expect(after.available).toBe(before.available - 150);
    expect(after.byCategory.find((c) => c.categoryId === food.id).spent).toBe(spentBefore + 150);

    const list = (await call(`/api/transactions?month=${month}`, { token: ana })).data;
    expect(list.find((t) => t.note === 'Pizza')).toMatchObject({ categoryName: 'Mancare', amount: 150 });
  });

  it.each([
    [{ type: 'Expense', amount: 0, date: '2026-11-10', categoryId: 1 }, 'Suma trebuie sa fie mai mare ca 0.'],
    [{ type: 'Expense', amount: -5, date: '2026-11-10', categoryId: 1 }, 'Suma trebuie sa fie mai mare ca 0.'],
    [{ type: 'Expense', amount: 10, date: '2026-11-10', categoryId: 9999 }, 'Alege o categorie.'],
    [{ type: 'Expense', amount: 10, categoryId: 1 }, 'Alege o data.'],
    [{ type: 'Expense', amount: 10, date: '2026-11-10', categoryId: 1, note: 'n'.repeat(201) }, 'Nota este prea lunga.'],
  ])('tranzactia invalida este respinsa (%#)', async (body, message) => {
    const categories = (await call('/api/categories', { token: ana })).data;
    const payload = { ...body, categoryId: body.categoryId === 1 ? categories[0].id : body.categoryId };
    const { status, data } = await call('/api/transactions', { method: 'POST', token: ana, body: payload });
    expect(status).toBe(400);
    expect(data.message).toBe(message);
  });

  it('nu poti folosi sau sterge datele altui utilizator', async () => {
    const anaCategory = (await call('/api/categories', { token: ana })).data[0];
    const foreign = await call('/api/transactions', {
      method: 'POST',
      token: mihai,
      body: { type: 'Expense', amount: 10, date: '2026-11-10', categoryId: anaCategory.id },
    });
    expect(foreign.status).toBe(400);

    const transaction = (await call(`/api/transactions?month=${currentMonth()}`, { token: ana })).data[0];
    expect((await call(`/api/transactions/${transaction.id}`, { method: 'DELETE', token: mihai })).status).toBe(404);
    expect((await call(`/api/transactions/${transaction.id}`, { method: 'DELETE', token: ana })).status).toBe(204);
  });

  it('luna trebuie sa aiba forma AAAA-LL', async () => {
    for (const path of ['/api/transactions', '/api/transactions?month=noiembrie', '/api/budget/summary?month=2026-13']) {
      const { status, data } = await call(path, { token: ana });
      expect(status).toBe(400);
      expect(data.message).toBe('Luna trebuie sa fie de forma AAAA-LL.');
    }
  });

  it('o luna fara tranzactii are totaluri zero', async () => {
    const summary = (await call(`/api/budget/summary?month=${currentMonth()}`, { token: mihai })).data;
    expect(summary).toMatchObject({ income: 0, expenses: 0, available: 0 });
  });

  it('categoriile au nume unice pentru utilizator si limita pozitiva', async () => {
    const duplicate = await call('/api/categories', { method: 'POST', token: ana, body: { name: 'Mancare' } });
    expect(duplicate.status).toBe(409);
    expect(duplicate.data.message).toBe('Ai deja o categorie cu acest nume.');

    const limit = await call('/api/categories', { method: 'POST', token: ana, body: { name: 'Sport', monthlyLimit: 0 } });
    expect(limit.status).toBe(400);
    expect(limit.data.message).toBe('Limita trebuie sa fie mai mare ca 0.');

    expect((await call('/api/categories', { method: 'POST', token: ana, body: { name: 'Sport', monthlyLimit: 100 } })).status).toBe(204);
    expect((await call('/api/categories', { token: ana })).data.find((c) => c.name === 'Sport').monthlyLimit).toBe(100);
  });

  it('actualizarea unei categorii verifica proprietarul si unicitatea numelui', async () => {
    const categories = (await call('/api/categories', { token: ana })).data;
    const food = categories.find((c) => c.name === 'Mancare');
    const transport = categories.find((c) => c.name === 'Transport');

    const clash = await call(`/api/categories/${food.id}`, { method: 'PUT', token: ana, body: { name: 'Transport' } });
    expect(clash.status).toBe(409);
    expect((await call(`/api/categories/${food.id}`, { method: 'PUT', token: mihai, body: { name: 'X' } })).status).toBe(404);
    expect((await call(`/api/categories/${transport.id}`, { method: 'PUT', token: ana, body: { name: 'Transport', monthlyLimit: 300 } })).status).toBe(204);
  });
});

describe('rezervari', () => {
  const reserve = (token, start, end, resourceId = 1) =>
    call('/api/reservations', { method: 'POST', token, body: { resourceId, startTime: start, endTime: end } });

  it('creeaza o rezervare si o arata in rezervarile utilizatorului', async () => {
    const start = hoursFromNow(48);
    const result = await reserve(ana, start, hoursFromNow(49));
    expect(result.status).toBe(204);

    const mine = (await call('/api/reservations/mine', { token: ana })).data;
    expect(mine.some((r) => r.startTime === start && r.isMine)).toBe(true);
  });

  it('respinge intervalele care se suprapun, dar accepta cele alaturate', async () => {
    expect((await reserve(ana, hoursFromNow(48), hoursFromNow(50))).status).toBe(204);

    const overlapping = await reserve(mihai, hoursFromNow(49), hoursFromNow(51));
    expect(overlapping.status).toBe(409);
    expect(overlapping.data.message).toBe('Intervalul se suprapune cu o alta rezervare.');

    expect((await reserve(mihai, hoursFromNow(50), hoursFromNow(51))).status).toBe(204);
    expect((await reserve(mihai, hoursFromNow(48), hoursFromNow(50), 2)).status).toBe(204);
  });

  it('respinge intervalele invalide', async () => {
    const reversed = await reserve(ana, hoursFromNow(50), hoursFromNow(49));
    expect(reversed.data.message).toBe('Ora de sfarsit trebuie sa fie dupa ora de inceput.');

    const past = await reserve(ana, hoursFromNow(-3), hoursFromNow(-2));
    expect(past.data.message).toBe('Nu poti rezerva un interval din trecut.');

    const tooLong = await reserve(ana, hoursFromNow(48), hoursFromNow(73));
    expect(tooLong.data.message).toBe('O rezervare poate dura cel mult 24 de ore.');

    for (const result of [reversed, past, tooLong]) {
      expect(result.status).toBe(400);
    }
  });

  it('respinge o resursa inexistenta sau dezactivata', async () => {
    expect((await reserve(ana, hoursFromNow(48), hoursFromNow(49), 9999)).status).toBe(404);
    const resources = (await call('/api/resources', { token: admin })).data;
    const inactive = resources.find((r) => !r.isActive);
    expect((await reserve(ana, hoursFromNow(48), hoursFromNow(49), inactive.id)).status).toBe(404);
  });

  it('doar autorul sau administratorul anuleaza o rezervare', async () => {
    await reserve(ana, hoursFromNow(48), hoursFromNow(49));
    const id = (await call('/api/reservations/mine', { token: ana })).data.find((r) => r.isMine).id;

    const denied = await call(`/api/reservations/${id}`, { method: 'DELETE', token: mihai });
    expect(denied.status).toBe(403);
    expect(denied.data.message).toBe('Poti anula doar rezervarile tale.');
    expect((await call(`/api/reservations/${id}`, { method: 'DELETE', token: admin })).status).toBe(204);
  });

  it('administratorul gestioneaza resursele, iar utilizatorul obisnuit nu le vede pe cele dezactivate', async () => {
    expect((await call('/api/resources', { method: 'POST', token: ana, body: { name: 'Biciclete' } })).status).toBe(403);
    expect((await call('/api/resources', { method: 'POST', token: admin, body: { name: 'Biciclete' } })).status).toBe(204);

    const forAdmin = (await call('/api/resources', { token: admin })).data;
    const forUser = (await call('/api/resources', { token: ana })).data;
    expect(forAdmin.length).toBe(forUser.length + 1);
    expect(forUser.every((r) => r.isActive)).toBe(true);

    const bikes = forAdmin.find((r) => r.name === 'Biciclete');
    const update = await call(`/api/resources/${bikes.id}`, {
      method: 'PUT',
      token: admin,
      body: { name: 'Biciclete', isActive: false },
    });
    expect(update.status).toBe(204);
    expect((await call('/api/resources', { token: ana })).data.some((r) => r.id === bikes.id)).toBe(false);
  });

  it('orarul unei resurse contine doar rezervarile din interval', async () => {
    await reserve(ana, hoursFromNow(48), hoursFromNow(49));
    const inside = await call(
      `/api/resources/1/reservations?start=${encodeURIComponent(hoursFromNow(47))}&end=${encodeURIComponent(hoursFromNow(50))}`,
      { token: mihai },
    );
    expect(inside.data.some((r) => r.userName === 'Ana Popescu' && !r.isMine)).toBe(true);

    const outside = await call(
      `/api/resources/1/reservations?start=${encodeURIComponent(hoursFromNow(100))}&end=${encodeURIComponent(hoursFromNow(101))}`,
      { token: mihai },
    );
    expect(outside.data).toEqual([]);
  });
});

describe('statistici', () => {
  it('numara sarcinile si le grupeaza pe 5 saptamani', async () => {
    const stats = (await call('/api/stats', { token: ana })).data;
    expect(stats.totalTasks).toBe(6 + 4 + 17);
    expect(stats.doneTasks).toBe(1 + 1 + 9);
    expect(stats.weeks).toHaveLength(5);
    expect(stats.weeks.reduce((sum, week) => sum + week.done, 0)).toBeLessThanOrEqual(stats.doneTasks);
  });

  it('o sarcina bifata creste numarul din saptamana curenta', async () => {
    const before = (await call('/api/stats', { token: ana })).data;
    const task = (await call('/api/lists/1/tasks', { token: ana })).data.find((t) => !t.isDone);
    await call(`/api/tasks/${task.id}`, {
      method: 'PUT',
      token: ana,
      body: { title: task.title, description: task.description, dueDate: task.dueDate, isDone: true },
    });
    const after = (await call('/api/stats', { token: ana })).data;
    expect(after.doneTasks).toBe(before.doneTasks + 1);
    expect(after.weeks.at(-1).done).toBe(before.weeks.at(-1).done + 1);
  });
});
