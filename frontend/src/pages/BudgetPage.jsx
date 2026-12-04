import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import DeleteIcon from '@mui/icons-material/DeleteOutlined';
import { api } from '../api.js';
import CategoryEditor from '../components/CategoryEditor.jsx';
import { useConfirm } from '../components/Confirm.jsx';
import Field from '../components/Field.jsx';
import { ErrorMessage, Note } from '../components/Message.jsx';
import PageHeader from '../components/PageHeader.jsx';
import SpendingBars from '../components/SpendingBars.jsx';
import { formatDate, formatMoney, formatMonth, shiftMonth, today } from '../format.js';
import { useLoad } from '../useLoad.js';

function Total({ label, value, color }) {
  return (
    <Card>
      <CardContent>
        <Typography component="dt" variant="body2" color="text.secondary">
          {label}
        </Typography>
        <Typography component="dd" variant="h5" sx={{ m: 0, fontWeight: 600, color }}>
          {value}
        </Typography>
      </CardContent>
    </Card>
  );
}

export default function BudgetPage() {
  const confirm = useConfirm();
  const [month, setMonth] = useState(() => today().slice(0, 7));

  const summary = useLoad(() => api(`/api/budget/summary?month=${month}`), [month]);
  const transactions = useLoad(() => api(`/api/transactions?month=${month}`), [month]);
  const categories = useLoad(() => api('/api/categories'), []);

  const [type, setType] = useState('Expense');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  function reloadAll() {
    summary.reload();
    transactions.reload();
    categories.reload();
  }

  async function addTransaction(event) {
    event.preventDefault();
    setError('');

    try {
      await api('/api/transactions', {
        method: 'POST',
        body: { type, amount: Number(amount), categoryId: Number(categoryId), date, note },
      });
      setAmount('');
      setNote('');
      reloadAll();
    } catch (addError) {
      setError(addError.message);
    }
  }

  async function deleteTransaction(transaction) {
    const confirmed = await confirm({
      title: 'Stergi tranzactia?',
      text: `Tranzactia de ${formatMoney(transaction.amount)} va fi stearsa.`,
      confirmLabel: 'Sterge',
    });
    if (!confirmed) {
      return;
    }
    setError('');

    try {
      await api(`/api/transactions/${transaction.id}`, { method: 'DELETE' });
      reloadAll();
    } catch (deleteError) {
      setError(deleteError.message);
    }
  }

  return (
    <>
      <PageHeader title="Buget">
        <Stack direction="row" sx={{ alignItems: 'center' }}>
          <IconButton aria-label="Luna anterioara" onClick={() => setMonth(shiftMonth(month, -1))}>
            <ChevronLeftIcon />
          </IconButton>
          <Typography aria-live="polite" sx={{ minWidth: 150, textAlign: 'center', textTransform: 'capitalize' }}>
            {formatMonth(month)}
          </Typography>
          <IconButton aria-label="Luna urmatoare" onClick={() => setMonth(shiftMonth(month, 1))}>
            <ChevronRightIcon />
          </IconButton>
        </Stack>
      </PageHeader>

      <ErrorMessage>{error || summary.error || transactions.error || categories.error}</ErrorMessage>

      {summary.data && (
        <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2, m: 0, mb: 2 }}>
          <Total label="Venituri" value={formatMoney(summary.data.income)} />
          <Total label="Cheltuieli" value={formatMoney(summary.data.expenses)} />
          <Total label="Disponibil" value={formatMoney(summary.data.available)} color={summary.data.available < 0 ? 'error.main' : undefined} />
        </Box>
      )}

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2, mb: 2 }}>
        <Card>
          <CardContent>
            <Typography variant="h2" sx={{ mb: 2 }}>
              Adauga tranzactie
            </Typography>
            <Box component="form" onSubmit={addTransaction} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
              <Field id="transaction-type" label="Tip" select value={type} onChange={(event) => setType(event.target.value)}>
                <option value="Expense">Cheltuiala</option>
                <option value="Income">Venit</option>
              </Field>

              <Field
                id="transaction-amount"
                label="Suma (RON)"
                type="number"
                inputMode="decimal"
                min="0.01"
                step="0.01"
                required
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
              />

              <Field id="transaction-category" label="Categorie" select required value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
                <option value="">Alege...</option>
                {categories.data?.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Field>

              <Field id="transaction-date" label="Data" type="date" required value={date} onChange={(event) => setDate(event.target.value)} />

              <Field
                id="transaction-note"
                label="Nota (optional)"
                maxLength={200}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                sx={{ gridColumn: { sm: '1 / -1' } }}
              />

              <Button type="submit" variant="contained" sx={{ gridColumn: { sm: '1 / -1' } }}>
                Salveaza
              </Button>
            </Box>
          </CardContent>
        </Card>

        <Card component="section" aria-labelledby="spending-title">
          <CardContent>
            <Typography id="spending-title" variant="h2" sx={{ mb: 2 }}>
              Cheltuieli pe categorii
            </Typography>
            {summary.data && <SpendingBars categories={summary.data.byCategory} />}
          </CardContent>
        </Card>
      </Box>

      <Card component="section" aria-labelledby="transactions-title">
        <CardContent>
          <Typography id="transactions-title" variant="h2">
            Tranzactiile lunii
          </Typography>

          {transactions.data?.length === 0 && <Note>Nicio tranzactie in aceasta luna.</Note>}

          <List disablePadding>
            {transactions.data?.map((transaction) => (
              <ListItem
                key={transaction.id}
                divider
                disableGutters
                secondaryAction={
                  <IconButton
                    edge="end"
                    aria-label={`Sterge tranzactia de ${formatMoney(transaction.amount)}`}
                    onClick={() => deleteTransaction(transaction)}
                  >
                    <DeleteIcon />
                  </IconButton>
                }
              >
                <ListItemText
                  primary={`${formatDate(transaction.date)}, ${transaction.categoryName}`}
                  secondary={transaction.note}
                  sx={{ minWidth: 0, flexGrow: 1 }}
                />
                <Typography sx={{ fontWeight: 600, color: transaction.type === 'Income' ? 'success.main' : 'text.primary', mr: 6, whiteSpace: 'nowrap', flexShrink: 0 }}>
                  {transaction.type === 'Income' ? '+' : '-'}
                  {formatMoney(transaction.amount)}
                </Typography>
              </ListItem>
            ))}
          </List>
        </CardContent>
      </Card>

      {categories.data && <CategoryEditor categories={categories.data} onChanged={reloadAll} onError={setError} />}
    </>
  );
}
