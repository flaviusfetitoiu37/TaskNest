import { useState } from 'react';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { api } from '../api.js';
import Field from './Field.jsx';

export default function ResourceAdmin({ resources, onChanged, onError }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  async function run(action) {
    onError('');
    try {
      await action();
      onChanged();
      return true;
    } catch (actionError) {
      onError(actionError.message);
      return false;
    }
  }

  async function addResource(event) {
    event.preventDefault();
    const added = await run(() => api('/api/resources', { method: 'POST', body: { name, description, isActive: true } }));
    if (added) {
      setName('');
      setDescription('');
    }
  }

  function toggleActive(resource) {
    run(() =>
      api(`/api/resources/${resource.id}`, {
        method: 'PUT',
        body: { name: resource.name, description: resource.description, isActive: !resource.isActive },
      }),
    );
  }

  return (
    <Card component="section" aria-labelledby="admin-title" sx={{ mt: 3 }}>
      <CardContent>
        <Typography id="admin-title" variant="h2">
          Administrare resurse
        </Typography>

        <List disablePadding sx={{ mb: 2 }}>
          {resources.map((resource) => (
            <ListItem
              key={resource.id}
              divider
              disableGutters
              secondaryAction={
                <Button size="small" onClick={() => toggleActive(resource)}>
                  {resource.isActive ? 'Dezactiveaza' : 'Activeaza'}
                </Button>
              }
            >
              <ListItemText
                primary={resource.isActive ? resource.name : `${resource.name} (dezactivata)`}
                secondary={resource.description}
                sx={{ pr: 12 }}
              />
            </ListItem>
          ))}
        </List>

        <Stack component="form" direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2 }} onSubmit={addResource}>
          <Field id="resource-name" label="Resursa noua" required maxLength={100} placeholder="De exemplu: Masina de spalat" value={name} onChange={(event) => setName(event.target.value)} />
          <Field id="resource-description" label="Descriere (optional)" maxLength={300} value={description} onChange={(event) => setDescription(event.target.value)} />
          <Button type="submit" variant="outlined" sx={{ flexShrink: 0 }}>
            Adauga
          </Button>
        </Stack>
      </CardContent>
    </Card>
  );
}
