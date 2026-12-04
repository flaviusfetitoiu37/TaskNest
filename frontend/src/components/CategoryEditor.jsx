import { useState } from 'react';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { api } from '../api.js';
import Field from './Field.jsx';

const toLimit = (text) => (text === '' ? null : Number(text));

function CategoryRow({ category, onChanged, onError }) {
  const [limit, setLimit] = useState(category.monthlyLimit?.toString() ?? '');

  async function save(event) {
    event.preventDefault();
    onError('');

    try {
      await api(`/api/categories/${category.id}`, {
        method: 'PUT',
        body: { name: category.name, monthlyLimit: toLimit(limit) },
      });
      onChanged();
    } catch (saveError) {
      onError(saveError.message);
    }
  }

  return (
    <Stack component="form" direction="row" sx={{ alignItems: 'center', gap: 2 }} onSubmit={save}>
      <Typography component="label" htmlFor={`limit-${category.id}`} sx={{ flexGrow: 1 }}>
        {category.name}
      </Typography>
      <Field
        id={`limit-${category.id}`}
        type="number"
        inputMode="decimal"
        min="0.01"
        step="0.01"
        placeholder="fara limita"
        value={limit}
        onChange={(event) => setLimit(event.target.value)}
        sx={{ maxWidth: 160 }}
      />
      <Button type="submit" size="small" variant="outlined">
        Salveaza
      </Button>
    </Stack>
  );
}

export default function CategoryEditor({ categories, onChanged, onError }) {
  const [name, setName] = useState('');

  async function addCategory(event) {
    event.preventDefault();
    onError('');

    try {
      await api('/api/categories', { method: 'POST', body: { name, monthlyLimit: null } });
      setName('');
      onChanged();
    } catch (addError) {
      onError(addError.message);
    }
  }

  return (
    <Accordion variant="outlined" disableGutters sx={{ mt: 3 }}>
      <AccordionSummary expandIcon={<ExpandMoreIcon />} aria-controls="categories-content" id="categories-header">
        <Typography sx={{ fontWeight: 600 }}>Categorii si limite lunare</Typography>
      </AccordionSummary>
      <AccordionDetails id="categories-content">
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          Limita este suma maxima pe care vrei sa o cheltui intr-o luna la categoria respectiva (RON).
        </Typography>

        <Stack sx={{ gap: 1.5, mb: 3 }}>
          {categories.map((category) => (
            <CategoryRow key={category.id} category={category} onChanged={onChanged} onError={onError} />
          ))}
        </Stack>

        <Stack component="form" direction="row" sx={{ alignItems: 'flex-end', gap: 2 }} onSubmit={addCategory}>
          <Field id="category-name" label="Categorie noua" required maxLength={50} value={name} onChange={(event) => setName(event.target.value)} />
          <Button type="submit" variant="outlined" sx={{ flexShrink: 0 }}>
            Adauga
          </Button>
        </Stack>
      </AccordionDetails>
    </Accordion>
  );
}
