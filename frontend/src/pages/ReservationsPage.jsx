import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import DeleteIcon from '@mui/icons-material/DeleteOutlined';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useConfirm } from '../components/Confirm.jsx';
import Field from '../components/Field.jsx';
import { ErrorMessage, Note } from '../components/Message.jsx';
import PageHeader from '../components/PageHeader.jsx';
import ResourceAdmin from '../components/ResourceAdmin.jsx';
import { formatDateTime, today } from '../format.js';
import { useLoad } from '../useLoad.js';

const FIRST_HOUR = 8;
const LAST_HOUR = 22;

function buildSlots(date) {
  const slots = [];
  for (let hour = FIRST_HOUR; hour < LAST_HOUR; hour++) {
    const start = new Date(`${date}T00:00`);
    start.setHours(hour);
    const end = new Date(start);
    end.setHours(hour + 1);
    slots.push({ start, end });
  }
  return slots;
}

const formatHour = (date) => `${String(date.getHours()).padStart(2, '0')}:00`;

export default function ReservationsPage() {
  const { isAdmin } = useAuth();
  const confirm = useConfirm();
  const [resourceId, setResourceId] = useState('');
  const [date, setDate] = useState(today);
  const [error, setError] = useState('');

  const slots = buildSlots(date);
  const dayStart = slots[0].start.toISOString();
  const dayEnd = slots[slots.length - 1].end.toISOString();

  const resources = useLoad(() => api('/api/resources'), []);
  const mine = useLoad(() => api('/api/reservations/mine'), []);
  const reservations = useLoad(
    () => (resourceId ? api(`/api/resources/${resourceId}/reservations?start=${dayStart}&end=${dayEnd}`) : []),
    [resourceId, dayStart, dayEnd],
  );

  const activeResources = (resources.data ?? []).filter((resource) => resource.isActive);

  async function run(action) {
    setError('');
    try {
      await action();
    } catch (actionError) {
      setError(actionError.message);
    }
    reservations.reload();
    mine.reload();
  }

  function reserve(slot) {
    run(() =>
      api('/api/reservations', {
        method: 'POST',
        body: { resourceId: Number(resourceId), startTime: slot.start.toISOString(), endTime: slot.end.toISOString() },
      }),
    );
  }

  async function cancel(reservation) {
    const confirmed = await confirm({
      title: 'Anulezi rezervarea?',
      text: `${reservation.resourceName}, ${formatDateTime(reservation.startTime)}`,
      confirmLabel: 'Anuleaza rezervarea',
    });
    if (confirmed) {
      run(() => api(`/api/reservations/${reservation.id}`, { method: 'DELETE' }));
    }
  }

  const findReservation = (slot) =>
    reservations.data?.find((r) => new Date(r.startTime) < slot.end && new Date(r.endTime) > slot.start);

  const now = new Date();

  return (
    <>
      <PageHeader title="Rezervari" />

      <ErrorMessage>{error || resources.error || reservations.error || mine.error}</ErrorMessage>

      {resources.data && activeResources.length === 0 && (
        <Note>
          {isAdmin
            ? 'Nu exista nicio resursa activa. Adauga una mai jos, la "Administrare resurse".'
            : 'Nu exista inca resurse de rezervat. Administratorul le poate adauga.'}
        </Note>
      )}

      {activeResources.length > 0 && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '3fr 2fr' }, gap: 2, alignItems: 'start' }}>
          <Card component="section" aria-labelledby="schedule-title">
            <CardContent>
              <Typography id="schedule-title" variant="h2" sx={{ mb: 2 }}>
                Orar
              </Typography>

              <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2, mb: 2 }}>
                <Field id="resource" label="Resursa" select value={resourceId} onChange={(event) => setResourceId(event.target.value)}>
                  <option value="">Alege o resursa...</option>
                  {activeResources.map((resource) => (
                    <option key={resource.id} value={resource.id}>
                      {resource.name}
                    </option>
                  ))}
                </Field>
                <Field
                  id="reservation-date"
                  label="Data"
                  type="date"
                  required
                  min={today()}
                  value={date}
                  onChange={(event) => event.target.value && setDate(event.target.value)}
                />
              </Stack>

              {!resourceId && <Note>Alege o resursa ca sa vezi intervalele libere.</Note>}

              {resourceId && reservations.data && (
                <Stack component="ul" sx={{ gap: 1, listStyle: 'none', p: 0, m: 0 }}>
                  {slots.map((slot) => {
                    const reservation = findReservation(slot);
                    const isPast = slot.end <= now;
                    const label = `${formatHour(slot.start)} - ${formatHour(slot.end)}`;
                    const unavailable = Boolean(reservation) || isPast;

                    return (
                      <Box
                        component="li"
                        key={label}
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 2,
                          minHeight: 44,
                          px: 1.5,
                          py: 0.5,
                          border: 1,
                          borderColor: 'divider',
                          borderRadius: 1,
                          bgcolor: unavailable ? 'action.hover' : 'background.paper',
                        }}
                      >
                        <Typography sx={{ fontWeight: 600, minWidth: 110 }}>
                          {label}
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ flexGrow: 1 }}>
                          {reservation && `Ocupat (${reservation.isMine ? 'rezervarea ta' : reservation.userName})`}
                          {!reservation && isPast && 'Trecut'}
                          {!unavailable && 'Liber'}
                        </Typography>
                        {!unavailable && (
                          <Button size="small" variant="contained" aria-label={`Rezerva intervalul ${label}`} onClick={() => reserve(slot)}>
                            Rezerva
                          </Button>
                        )}
                        {reservation?.isMine && <Chip size="small" color="primary" label="a ta" />}
                      </Box>
                    );
                  })}
                </Stack>
              )}
            </CardContent>
          </Card>

          <Card component="section" aria-labelledby="mine-title">
            <CardContent>
              <Typography id="mine-title" variant="h2">
                Rezervarile mele
              </Typography>

              {mine.data?.length === 0 && <Note>Nu ai nicio rezervare viitoare.</Note>}

              <List disablePadding>
                {mine.data?.map((reservation) => (
                  <ListItem
                    key={reservation.id}
                    divider
                    disableGutters
                    secondaryAction={
                      <IconButton
                        edge="end"
                        aria-label={`Anuleaza rezervarea de la ${formatDateTime(reservation.startTime)}`}
                        onClick={() => cancel(reservation)}
                      >
                        <DeleteIcon />
                      </IconButton>
                    }
                  >
                    <ListItemText primary={reservation.resourceName} secondary={formatDateTime(reservation.startTime)} />
                  </ListItem>
                ))}
              </List>
            </CardContent>
          </Card>
        </Box>
      )}

      {isAdmin && resources.data && <ResourceAdmin resources={resources.data} onChanged={resources.reload} onError={setError} />}
    </>
  );
}
