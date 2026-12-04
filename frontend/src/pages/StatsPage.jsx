import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import { api } from '../api.js';
import { ErrorMessage, Note } from '../components/Message.jsx';
import PageHeader from '../components/PageHeader.jsx';
import SpendingBars from '../components/SpendingBars.jsx';
import { formatDate, formatMonth, plural, today } from '../format.js';
import { useLoad } from '../useLoad.js';

export default function StatsPage() {
  const month = today().slice(0, 7);
  const stats = useLoad(() => api('/api/stats'), []);
  const summary = useLoad(() => api(`/api/budget/summary?month=${month}`), [month]);

  const weeks = stats.data?.weeks ?? [];
  const busiestWeek = Math.max(1, ...weeks.map((week) => week.done));

  return (
    <>
      <PageHeader title="Statistici" />

      <ErrorMessage>{stats.error || summary.error}</ErrorMessage>
      {stats.loading && <Note>Se incarca statisticile...</Note>}

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2, alignItems: 'start' }}>
        {stats.data && (
          <Card component="section" aria-labelledby="tasks-title">
            <CardContent>
              <Typography id="tasks-title" variant="h2">
                Sarcini finalizate pe saptamana
              </Typography>
              <Note>
                {stats.data.doneTasks} din {plural(stats.data.totalTasks, 'sarcina', 'sarcini')} finalizate in total.
              </Note>

              <Box component="ol" sx={{ display: 'flex', alignItems: 'flex-end', gap: 1.5, height: 180, listStyle: 'none', p: 0, m: 0 }}>
                {weeks.map((week) => (
                  <Box component="li" key={week.weekStart} sx={{ flex: 1, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
                    <Typography variant="caption" sx={{ textAlign: 'center' }}>
                      {week.done}
                    </Typography>
                    <Box sx={{ height: `${(week.done / busiestWeek) * 100}%`, minHeight: 4, bgcolor: 'primary.main', borderRadius: '4px 4px 0 0' }} />
                    <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center' }} noWrap>
                      {formatDate(week.weekStart)}
                    </Typography>
                  </Box>
                ))}
              </Box>
              <Note>Fiecare coloana este o saptamana, notata cu ziua de luni.</Note>
            </CardContent>
          </Card>
        )}

        {summary.data && (
          <Card component="section" aria-labelledby="expenses-title">
            <CardContent>
              <Typography id="expenses-title" variant="h2" sx={{ mb: 2 }}>
                Cheltuieli pe categorii, {formatMonth(month)}
              </Typography>
              <SpendingBars categories={summary.data.byCategory} />
            </CardContent>
          </Card>
        )}
      </Box>
    </>
  );
}
