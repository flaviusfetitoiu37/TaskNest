import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import CardContent from '@mui/material/CardContent';
import Link from '@mui/material/Link';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import { api } from '../api.js';
import Field from '../components/Field.jsx';
import { ErrorMessage, Note } from '../components/Message.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { formatDate, plural, today } from '../format.js';
import { useLoad } from '../useLoad.js';

function describeSharing(list) {
  if (!list.isOwner) {
    return 'partajata cu tine';
  }
  if (list.memberCount === 0) {
    return 'personala';
  }
  return `partajata cu ${plural(list.memberCount, 'persoana', 'persoane')}`;
}

export default function HomePage() {
  const lists = useLoad(() => api('/api/lists'), []);
  const upcoming = useLoad(() => api('/api/tasks/upcoming'), []);

  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  async function createList(event) {
    event.preventDefault();
    setError('');

    try {
      await api('/api/lists', { method: 'POST', body: { name } });
      setName('');
      setFormOpen(false);
      lists.reload();
    } catch (createError) {
      setError(createError.message);
    }
  }

  return (
    <>
      <PageHeader title="Listele mele">
        {!formOpen && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setFormOpen(true)}>
            Lista noua
          </Button>
        )}
      </PageHeader>

      {formOpen && (
        <Card sx={{ mb: 2 }}>
          <CardContent>
            <Stack component="form" direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2 }} onSubmit={createList}>
              <Field
                id="list-name"
                label="Numele listei"
                autoFocus
                required
                maxLength={100}
                placeholder="De exemplu: Cumparaturi"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
              <Stack direction="row" sx={{ gap: 1 }}>
                <Button type="submit" variant="contained">
                  Creeaza
                </Button>
                <Button onClick={() => setFormOpen(false)}>Renunta</Button>
              </Stack>
            </Stack>
          </CardContent>
        </Card>
      )}

      <ErrorMessage>{error || lists.error}</ErrorMessage>

      {lists.loading && <Note>Se incarca listele...</Note>}

      {lists.data?.length === 0 && (
        <Note>Nu ai nicio lista inca. Apasa pe "Lista noua" ca sa o creezi pe prima.</Note>
      )}

      <Stack component="ul" sx={{ gap: 1.5, listStyle: 'none', p: 0, m: 0 }}>
        {lists.data?.map((list) => (
          <li key={list.id}>
            <Card>
              <CardActionArea component={RouterLink} to={`/lists/${list.id}`}>
                <CardContent sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
                  <Box>
                    <Typography sx={{ fontWeight: 600 }}>{list.name}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {plural(list.openTaskCount, 'sarcina de facut', 'sarcini de facut')}, {describeSharing(list)}
                    </Typography>
                  </Box>
                  <Typography color="primary">Deschide</Typography>
                </CardContent>
              </CardActionArea>
            </Card>
          </li>
        ))}
      </Stack>

      {upcoming.data?.length > 0 && (
        <Card component="section" aria-labelledby="upcoming-title" sx={{ mt: 3 }}>
          <CardContent>
            <Typography id="upcoming-title" variant="h2">
              Sarcini cu termen apropiat
            </Typography>
            <List disablePadding>
              {upcoming.data.map((task) => (
                <ListItem key={task.id} disableGutters>
                  <ListItemText
                    primary={
                      <Link component={RouterLink} to={`/lists/${task.listId}`}>
                        {task.title}
                      </Link>
                    }
                    secondary={`${task.listName}, termen ${formatDate(task.dueDate)}`}
                    slotProps={{ secondary: { sx: { color: task.dueDate < today() ? 'error.main' : undefined } } }}
                  />
                </ListItem>
              ))}
            </List>
          </CardContent>
        </Card>
      )}
    </>
  );
}
