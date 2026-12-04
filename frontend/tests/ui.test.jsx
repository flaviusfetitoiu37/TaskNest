import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '@mui/material/styles';
import App from '../src/App.jsx';
import { AuthProvider } from '../src/auth.jsx';
import { ConfirmProvider } from '../src/components/Confirm.jsx';
import theme from '../src/theme.js';

const wait = { timeout: 5000 };
const L = (text) => new RegExp(`^${text.replace(/[()]/g, '\\$&')}( \\*)?$`);

function renderApp(route = '/') {
  return render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={[route]}>
        <AuthProvider><ConfirmProvider><App /></ConfirmProvider></AuthProvider>
      </MemoryRouter>
    </ThemeProvider>,
  );
}

async function login(user, email, password) {
  await user.type(await screen.findByLabelText(L('E-mail'), {}, wait), email);
  await user.type(screen.getByLabelText(L('Parola')), password);
  await user.click(screen.getByRole('button', { name: 'Autentifica-te' }));
  await screen.findByRole('heading', { name: 'Listele mele' }, wait);
}

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

describe('autentificare', () => {
  it('conturile demo completeaza formularul', async () => {
    const user = userEvent.setup();
    renderApp();
    await user.click(await screen.findByRole('button', { name: /Ana Popescu/ }));
    expect(screen.getByLabelText(L('E-mail'))).toHaveValue('ana@exemplu.ro');
    await user.click(screen.getByRole('button', { name: 'Autentifica-te' }));
    await screen.findByRole('heading', { name: 'Listele mele' }, wait);
  });

  it('respinge parola gresita', async () => {
    const user = userEvent.setup();
    renderApp();
    await user.type(await screen.findByLabelText(L('E-mail')), 'ana@exemplu.ro');
    await user.type(screen.getByLabelText(L('Parola')), 'gresita123');
    await user.click(screen.getByRole('button', { name: 'Autentifica-te' }));
    expect(await screen.findByRole('alert', {}, wait)).toHaveTextContent('E-mail sau parola gresita.');
  });

  it('UC-01: cont nou si prima lista', async () => {
    const user = userEvent.setup();
    renderApp('/register');
    await user.type(await screen.findByLabelText(L('Nume')), 'Student Nou');
    await user.type(screen.getByLabelText(L('E-mail')), 'nou@exemplu.ro');
    await user.type(screen.getByLabelText(/^Parola \(minimum/), 'parola1234');
    await user.type(screen.getByLabelText(L('Confirma parola')), 'parola1234');
    await user.click(screen.getByRole('button', { name: 'Creeaza cont' }));
    await screen.findByRole('heading', { name: 'Listele mele' }, wait);
    await screen.findByText(/Nu ai nicio lista inca/, {}, wait);
    await user.click(screen.getByRole('button', { name: /Lista noua/ }));
    await user.type(screen.getByLabelText(L('Numele listei')), 'Cumparaturi');
    await user.click(screen.getByRole('button', { name: 'Creeaza' }));
    await screen.findByText('Cumparaturi', {}, wait);
    const stored = JSON.parse(localStorage.getItem('tasknest.mock-db'));
    expect(stored.users.some((u) => u.email === 'nou@exemplu.ro')).toBe(true);
    expect(stored.lists.some((l) => l.name === 'Cumparaturi')).toBe(true);
  });

  it('refuza parole diferite si e-mail deja folosit, pastrand datele', async () => {
    const user = userEvent.setup();
    renderApp('/register');
    await user.type(await screen.findByLabelText(L('Nume')), 'Ana');
    await user.type(screen.getByLabelText(L('E-mail')), 'ana@exemplu.ro');
    await user.type(screen.getByLabelText(/^Parola \(minimum/), 'parola1234');
    await user.type(screen.getByLabelText(L('Confirma parola')), 'altaparola1');
    await user.click(screen.getByRole('button', { name: 'Creeaza cont' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Parolele nu sunt la fel.');
    await user.clear(screen.getByLabelText(L('Confirma parola')));
    await user.type(screen.getByLabelText(L('Confirma parola')), 'parola1234');
    await user.click(screen.getByRole('button', { name: 'Creeaza cont' }));
    expect(await screen.findByText('Exista deja un cont cu acest e-mail.', {}, wait)).toBeInTheDocument();
    expect(screen.getByLabelText(L('Nume'))).toHaveValue('Ana');
  });

  it('fara sesiune te trimite la login, iar iesirea sterge sesiunea', async () => {
    const user = userEvent.setup();
    renderApp('/budget');
    await screen.findByRole('heading', { name: 'Autentificare' }, wait);
    await login(user, 'ana@exemplu.ro', 'Parola123');
    await user.click(screen.getByRole('button', { name: 'Iesire' }));
    await screen.findByRole('heading', { name: 'Autentificare' }, wait);
    expect(localStorage.getItem('tasknest.session')).toBeNull();
  });
});

describe('liste si sarcini', () => {
  it('pagina principala arata listele si sarcinile apropiate', async () => {
    const user = userEvent.setup();
    renderApp();
    await login(user, 'ana@exemplu.ro', 'Parola123');
    expect(await screen.findByText('5 sarcini de facut, partajata cu 2 persoane', {}, wait)).toBeInTheDocument();
    expect(screen.getByText('3 sarcini de facut, partajata cu 1 persoana')).toBeInTheDocument();
    expect(screen.getByText('8 sarcini de facut, personala')).toBeInTheDocument();
    const upcoming = await screen.findByRole('region', { name: 'Sarcini cu termen apropiat' }, wait);
    expect(within(upcoming).getByText('Trimite tema TW')).toBeInTheDocument();
    expect(within(upcoming).getByText('Plateste chiria')).toBeInTheDocument();
  });

  it('adauga, bifeaza, editeaza si sterge o sarcina', async () => {
    const user = userEvent.setup();
    renderApp();
    await login(user, 'ana@exemplu.ro', 'Parola123');
    await user.click(await screen.findByRole('link', { name: /Cumparaturi/ }));
    await screen.findByRole('heading', { name: 'Cumparaturi' }, wait);
    expect(await screen.findByText('Lapte', {}, wait)).toBeInTheDocument();
    await user.type(screen.getByLabelText(L('Sarcina noua')), 'Cumpara ceai');
    await user.click(screen.getByRole('button', { name: 'Adauga' }));
    await screen.findByText('Cumpara ceai', {}, wait);
    await user.click(screen.getByRole('checkbox', { name: 'Cumpara ceai' }));
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Cumpara ceai' })).toBeChecked(), wait);
    await user.click(screen.getByRole('button', { name: 'Editeaza sarcina Cumpara ceai' }));
    const title = await screen.findByLabelText(L('Titlu'));
    await user.clear(title);
    await user.type(title, 'Cumpara ceai verde');
    await user.click(screen.getByRole('button', { name: 'Salveaza' }));
    await screen.findByText('Cumpara ceai verde', {}, wait);
    await user.click(screen.getByRole('button', { name: 'Sterge sarcina Cumpara ceai verde' }));
    await user.click(await screen.findByRole('button', { name: 'Sterge' }));
    await waitFor(() => expect(screen.queryByText('Cumpara ceai verde')).not.toBeInTheDocument(), wait);
  });

  it('filtreaza sarcinile', async () => {
    const user = userEvent.setup();
    renderApp();
    await login(user, 'ana@exemplu.ro', 'Parola123');
    await user.click(await screen.findByRole('link', { name: /Cumparaturi/ }));
    await screen.findByText('Oua', {}, wait);
    await user.selectOptions(screen.getByLabelText('Arata'), 'open');
    expect(screen.queryByText('Oua')).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Arata'), 'done');
    expect(screen.getByText('Oua')).toBeInTheDocument();
    expect(screen.queryByText('Lapte')).not.toBeInTheDocument();
  });

  it('UC-02: invitatie, utilizator inexistent, colegul adauga o sarcina', async () => {
    const user = userEvent.setup();
    renderApp();
    await login(user, 'ana@exemplu.ro', 'Parola123');
    await user.click(await screen.findByRole('link', { name: /Facultate/ }));
    await screen.findByRole('heading', { name: 'Facultate' }, wait);
    await user.click(screen.getByRole('button', { name: 'Invita' }));
    const email = screen.getByLabelText(/^E-mailul persoanei/);
    await user.type(email, 'nimeni@exemplu.ro');
    await user.click(screen.getAllByRole('button', { name: 'Invita' }).at(-1));
    expect(await screen.findByText('Utilizator inexistent.', {}, wait)).toBeInTheDocument();
    await user.clear(email);
    await user.type(email, 'mihai@exemplu.ro');
    await user.click(screen.getAllByRole('button', { name: 'Invita' }).at(-1));
    await waitFor(() => expect(screen.getByRole('list', { name: 'Membrii listei' })).toHaveTextContent('Mihai Ionescu'), wait);

    await user.click(screen.getByRole('button', { name: 'Iesire' }));
    await login(user, 'mihai@exemplu.ro', 'Parola123');
    await user.click(await screen.findByRole('link', { name: /Facultate/ }));
    await screen.findByRole('heading', { name: 'Facultate' }, wait);
    await user.type(screen.getByLabelText(L('Sarcina noua')), 'Cumpara lapte');
    await user.click(screen.getByRole('button', { name: 'Adauga' }));
    await screen.findByText('Cumpara lapte', {}, wait);
    expect(screen.queryByRole('button', { name: 'Sterge lista' })).not.toBeInTheDocument();
  });
});

describe('buget (UC-03)', () => {
  it('totalurile lunii se actualizeaza la o cheltuiala noua', async () => {
    const user = userEvent.setup();
    renderApp();
    await login(user, 'ana@exemplu.ro', 'Parola123');
    await user.click(screen.getByRole('link', { name: 'Buget' }));
    const dl = (await screen.findByText('Venituri', {}, wait)).closest('dl');
    await waitFor(() => expect(dl).toHaveTextContent(/2\.000,00 RON/), wait);
    expect(dl).toHaveTextContent(/1\.000,00 RON/);
    await user.type(screen.getByLabelText(L('Suma (RON)')), '150');
    await user.selectOptions(screen.getByLabelText(L('Categorie')), 'Mancare');
    await user.click(screen.getByRole('button', { name: 'Salveaza' }));
    await waitFor(() => expect(dl).toHaveTextContent(/1\.150,00 RON/), wait);
    expect(dl).toHaveTextContent(/850,00 RON/);
  });

  it('afiseaza limitele si adauga o categorie', async () => {
    const user = userEvent.setup();
    renderApp();
    await login(user, 'ana@exemplu.ro', 'Parola123');
    await user.click(screen.getByRole('link', { name: 'Buget' }));
    expect(await screen.findByText(/din 200,00 RON/, {}, wait)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Categorii si limite lunare/ }));
    await user.type(screen.getByLabelText(L('Categorie noua')), 'Sport');
    await user.click(screen.getAllByRole('button', { name: 'Adauga' }).at(-1));
    await screen.findByLabelText('Sport', {}, wait);
  });

  it('luna fara date si stergerea unei tranzactii', async () => {
    const user = userEvent.setup();
    renderApp();
    await login(user, 'mihai@exemplu.ro', 'Parola123');
    await user.click(screen.getByRole('link', { name: 'Buget' }));
    expect(await screen.findByText('Nicio tranzactie in aceasta luna.', {}, wait)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Luna anterioara' }));
    expect(await screen.findByText('Nicio tranzactie in aceasta luna.', {}, wait)).toBeInTheDocument();
  });

  it('sterge o tranzactie dupa confirmare', async () => {
    const user = userEvent.setup();
    renderApp();
    await login(user, 'ana@exemplu.ro', 'Parola123');
    await user.click(screen.getByRole('link', { name: 'Buget' }));
    const before = (await screen.findAllByRole('button', { name: /Sterge tranzactia de/ }, wait)).length;
    await user.click((await screen.findAllByRole('button', { name: /Sterge tranzactia de/ }))[0]);
    await user.click(await screen.findByRole('button', { name: 'Sterge' }));
    await waitFor(() => expect(screen.getAllByRole('button', { name: /Sterge tranzactia de/ })).toHaveLength(before - 1), wait);
  });
});

describe('rezervari (UC-04)', () => {
  it('orar, rezervare si ocupare', async () => {
    const user = userEvent.setup();
    renderApp();
    await login(user, 'ana@exemplu.ro', 'Parola123');
    await user.click(screen.getByRole('link', { name: 'Rezervari' }));
    await user.selectOptions(await screen.findByLabelText(L('Resursa'), {}, wait), 'Masina de spalat');
    const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
    const date = screen.getByLabelText(L('Data'));
    fireEvent.change(date, { target: { value: iso(tomorrow) } });
    expect(await screen.findByText('Ocupat (Mihai Ionescu)', {}, wait)).toBeInTheDocument();
    expect(screen.getByText('Ocupat (Ioana Marin)')).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Rezerva intervalul 10:00 - 11:00' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Rezerva intervalul 10:00 - 11:00' })).not.toBeInTheDocument(), wait);
    expect(screen.getAllByText('Ocupat (rezervarea ta)').length).toBe(2);
  });

  it('administratorul administreaza resursele', async () => {
    const user = userEvent.setup();
    renderApp();
    await login(user, 'admin@tasknest.local', 'Admin1234');
    await user.click(screen.getByRole('link', { name: 'Rezervari' }));
    const admin = await screen.findByRole('region', { name: 'Administrare resurse' }, wait);
    expect(within(admin).getByText('Loc de parcare (dezactivata)')).toBeInTheDocument();
    await user.type(within(admin).getByLabelText(L('Resursa noua')), 'Biciclete');
    await user.click(within(admin).getByRole('button', { name: 'Adauga' }));
    await within(admin).findByText('Biciclete', {}, wait);
  });
});

describe('statistici', () => {
  it('arata sarcinile pe saptamani si cheltuielile', async () => {
    const user = userEvent.setup();
    renderApp();
    await login(user, 'ana@exemplu.ro', 'Parola123');
    await user.click(screen.getByRole('link', { name: 'Statistici' }));
    expect(await screen.findByText(/finalizate in total/, {}, wait)).toBeInTheDocument();
    const weeks = within(await screen.findByRole('region', { name: 'Sarcini finalizate pe saptamana' })).getAllByRole('listitem');
    expect(weeks).toHaveLength(5);
    expect(within(await screen.findByRole('region', { name: /Cheltuieli pe categorii/ }, wait)).getByText('Mancare')).toBeInTheDocument();
  });
});
