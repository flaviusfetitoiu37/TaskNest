import { useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CancelIcon from '@mui/icons-material/Cancel';
import { api } from '../api.js';
import { useConfirm } from '../components/Confirm.jsx';
import Field from '../components/Field.jsx';
import { ErrorMessage, Note } from '../components/Message.jsx';
import PageHeader from '../components/PageHeader.jsx';
import TaskRow from '../components/TaskRow.jsx';
import { useLoad } from '../useLoad.js';

const filters = {
  all: { label: 'Toate', matches: () => true },
  open: { label: 'De facut', matches: (task) => !task.isDone },
  done: { label: 'Finalizate', matches: (task) => task.isDone },
};

function BackLink() {
  return (
    <Link component={RouterLink} to="/" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, mb: 1 }}>
      <ArrowBackIcon fontSize="small" />
      Inapoi la liste
    </Link>
  );
}

function InlineForm({ onSubmit, onCancel, submitLabel, children }) {
  return (
    <Card sx={{ mb: 2 }}>
      <CardContent>
        <Stack component="form" direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2 }} onSubmit={onSubmit}>
          {children}
          <Stack direction="row" sx={{ gap: 1 }}>
            <Button type="submit" variant="contained">
              {submitLabel}
            </Button>
            <Button onClick={onCancel}>Renunta</Button>
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
}

export default function ListPage() {
  const { listId } = useParams();
  const navigate = useNavigate();
  const confirm = useConfirm();

  const list = useLoad(() => api(`/api/lists/${listId}`), [listId]);
  const tasks = useLoad(() => api(`/api/lists/${listId}/tasks`), [listId]);

  const [error, setError] = useState('');
  const [openPanel, setOpenPanel] = useState(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [filter, setFilter] = useState('all');

  async function run(action) {
    setError('');
    try {
      await action();
      list.reload();
      tasks.reload();
      return true;
    } catch (actionError) {
      setError(actionError.message);
      return false;
    }
  }

  async function addTask(event) {
    event.preventDefault();
    const added = await run(() =>
      api(`/api/lists/${listId}/tasks`, { method: 'POST', body: { title, dueDate: dueDate || null } }),
    );
    if (added) {
      setTitle('');
      setDueDate('');
    }
  }

  async function invite(event) {
    event.preventDefault();
    const invited = await run(() => api(`/api/lists/${listId}/members`, { method: 'POST', body: { email: inviteEmail } }));
    if (invited) {
      setInviteEmail('');
      setOpenPanel(null);
    }
  }

  async function rename(event) {
    event.preventDefault();
    const renamed = await run(() => api(`/api/lists/${listId}`, { method: 'PUT', body: { name: newName } }));
    if (renamed) {
      setOpenPanel(null);
    }
  }

  async function removeMember(member) {
    const confirmed = await confirm({
      title: 'Scoti membrul din lista?',
      text: `${member.name} nu va mai vedea lista.`,
      confirmLabel: 'Scoate',
    });
    if (confirmed) {
      run(() => api(`/api/lists/${listId}/members/${member.userId}`, { method: 'DELETE' }));
    }
  }

  async function deleteList() {
    const confirmed = await confirm({
      title: 'Stergi lista?',
      text: 'Lista si toate sarcinile ei vor fi sterse. Actiunea nu poate fi anulata.',
      confirmLabel: 'Sterge lista',
    });
    if (!confirmed) {
      return;
    }
    setError('');
    try {
      await api(`/api/lists/${listId}`, { method: 'DELETE' });
      navigate('/');
    } catch (deleteError) {
      setError(deleteError.message);
    }
  }

  if (list.error && !list.data) {
    return (
      <>
        <BackLink />
        <ErrorMessage>{list.error}</ErrorMessage>
      </>
    );
  }

  if (!list.data) {
    return <Note>Se incarca lista...</Note>;
  }

  const { name, isOwner, members } = list.data;
  const visibleTasks = (tasks.data ?? []).filter(filters[filter].matches);

  return (
    <>
      <BackLink />

      <PageHeader title={name}>
        {isOwner && (
          <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
            <Button variant="outlined" onClick={() => setOpenPanel('invite')}>
              Invita
            </Button>
            <Button
              variant="outlined"
              onClick={() => {
                setNewName(name);
                setOpenPanel('rename');
              }}
            >
              Redenumeste
            </Button>
            <Button variant="outlined" color="error" onClick={deleteList}>
              Sterge lista
            </Button>
          </Stack>
        )}
      </PageHeader>

      <Stack component="ul" direction="row" aria-label="Membrii listei" sx={{ flexWrap: 'wrap', gap: 1, listStyle: 'none', p: 0, mb: 2 }}>
        {members.map((member) => (
          <li key={member.userId}>
            <Chip
              label={member.isOwner ? `${member.name} (proprietar)` : member.name}
              onDelete={isOwner && !member.isOwner ? () => removeMember(member) : undefined}
              deleteIcon={<CancelIcon titleAccess={`Scoate pe ${member.name} din lista`} />}
            />
          </li>
        ))}
      </Stack>

      {openPanel === 'invite' && (
        <InlineForm onSubmit={invite} onCancel={() => setOpenPanel(null)} submitLabel="Invita">
          <Field
            id="invite-email"
            label="E-mailul persoanei pe care o inviti (trebuie sa aiba cont)"
            type="email"
            autoFocus
            required
            value={inviteEmail}
            onChange={(event) => setInviteEmail(event.target.value)}
          />
        </InlineForm>
      )}

      {openPanel === 'rename' && (
        <InlineForm onSubmit={rename} onCancel={() => setOpenPanel(null)} submitLabel="Salveaza">
          <Field
            id="new-name"
            label="Numele listei"
            autoFocus
            required
            maxLength={100}
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
          />
        </InlineForm>
      )}

      <ErrorMessage>{error || tasks.error}</ErrorMessage>

      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Stack component="form" direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2 }} onSubmit={addTask}>
            <Field
              id="task-title"
              label="Sarcina noua"
              required
              maxLength={200}
              placeholder="Ce este de facut?"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
            <Field
              id="task-due"
              label="Termen (optional)"
              type="date"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
              sx={{ minWidth: { sm: 190 } }}
            />
            <Button type="submit" variant="contained" sx={{ flexShrink: 0 }}>
              Adauga
            </Button>
          </Stack>
        </CardContent>
      </Card>

      <Field id="task-filter" label="Arata" select value={filter} onChange={(event) => setFilter(event.target.value)} sx={{ maxWidth: 220, mb: 2 }}>
        {Object.entries(filters).map(([key, { label }]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </Field>

      {tasks.data && visibleTasks.length === 0 && (
        <Note>{tasks.data.length === 0 ? 'Lista nu are nicio sarcina inca.' : 'Nicio sarcina la acest filtru.'}</Note>
      )}

      <Stack component="ul" sx={{ gap: 1.5, p: 0, m: 0 }}>
        {visibleTasks.map((task) => (
          <TaskRow key={task.id} task={task} run={run} />
        ))}
      </Stack>
    </>
  );
}
