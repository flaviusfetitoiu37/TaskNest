import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import DeleteIcon from '@mui/icons-material/DeleteOutlined';
import EditIcon from '@mui/icons-material/EditOutlined';
import { api } from '../api.js';
import { formatDate, today } from '../format.js';
import { useConfirm } from './Confirm.jsx';
import Field from './Field.jsx';

export default function TaskRow({ task, run }) {
  const confirm = useConfirm();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? '');
  const [dueDate, setDueDate] = useState(task.dueDate ?? '');

  function save(changes) {
    const body = {
      title: task.title,
      description: task.description,
      dueDate: task.dueDate,
      isDone: task.isDone,
      ...changes,
    };
    return run(() => api(`/api/tasks/${task.id}`, { method: 'PUT', body }));
  }

  function startEditing() {
    setTitle(task.title);
    setDescription(task.description ?? '');
    setDueDate(task.dueDate ?? '');
    setEditing(true);
  }

  async function saveEdit(event) {
    event.preventDefault();
    const saved = await save({ title, description, dueDate: dueDate || null });
    if (saved) {
      setEditing(false);
    }
  }

  async function remove() {
    const confirmed = await confirm({
      title: 'Stergi sarcina?',
      text: `Sarcina "${task.title}" va fi stearsa.`,
      confirmLabel: 'Sterge',
    });
    if (confirmed) {
      run(() => api(`/api/tasks/${task.id}`, { method: 'DELETE' }));
    }
  }

  if (editing) {
    return (
      <Card component="li" sx={{ listStyle: 'none' }}>
        <Stack component="form" sx={{ gap: 2, p: 2 }} onSubmit={saveEdit}>
          <Field id={`title-${task.id}`} label="Titlu" autoFocus required maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} />
          <Field
            id={`description-${task.id}`}
            label="Descriere (optional)"
            multiline
            minRows={2}
            maxLength={1000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
          <Field id={`due-${task.id}`} label="Termen (optional)" type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
          <Stack direction="row" sx={{ gap: 1 }}>
            <Button type="submit" variant="contained">
              Salveaza
            </Button>
            <Button onClick={() => setEditing(false)}>Renunta</Button>
          </Stack>
        </Stack>
      </Card>
    );
  }

  const isOverdue = !task.isDone && task.dueDate && task.dueDate < today();

  return (
    <Card component="li" sx={{ listStyle: 'none', opacity: task.isDone ? 0.75 : 1 }}>
      <Stack direction="row" sx={{ alignItems: 'flex-start', gap: 1, p: 1, pr: 0.5 }}>
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <FormControlLabel
            control={<Checkbox checked={task.isDone} onChange={() => save({ isDone: !task.isDone })} />}
            label={task.title}
            slotProps={{
              typography: { sx: { textDecoration: task.isDone ? 'line-through' : 'none', wordBreak: 'break-word' } },
            }}
          />
          {task.description && (
            <Typography variant="body2" sx={{ pl: 5.5 }}>
              {task.description}
            </Typography>
          )}
          <Typography variant="caption" color="text.secondary" sx={{ pl: 5.5, display: 'block' }}>
            adaugat de {task.createdByName}
            {task.dueDate && (
              <Box component="span" sx={{ color: isOverdue ? 'error.main' : undefined }}>
                , termen {formatDate(task.dueDate)}
              </Box>
            )}
          </Typography>
        </Box>

        <Stack direction="row">
          <IconButton aria-label={`Editeaza sarcina ${task.title}`} onClick={startEditing}>
            <EditIcon />
          </IconButton>
          <IconButton aria-label={`Sterge sarcina ${task.title}`} onClick={remove}>
            <DeleteIcon />
          </IconButton>
        </Stack>
      </Stack>
    </Card>
  );
}
