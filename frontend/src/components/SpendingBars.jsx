import Box from '@mui/material/Box';
import LinearProgress from '@mui/material/LinearProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { formatMoney } from '../format.js';
import { Note } from './Message.jsx';

export default function SpendingBars({ categories }) {
  if (categories.length === 0) {
    return <Note>Nicio cheltuiala in aceasta luna.</Note>;
  }

  const largest = Math.max(...categories.map((category) => category.spent));

  return (
    <Stack component="ul" sx={{ gap: 2, listStyle: 'none', p: 0, m: 0 }}>
      {categories.map((category) => {
        const reference = category.monthlyLimit ?? largest;
        const percent = reference > 0 ? Math.min(100, (category.spent / reference) * 100) : 0;
        const overLimit = category.monthlyLimit !== null && category.spent > category.monthlyLimit;

        return (
          <li key={category.categoryId}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, mb: 0.5 }}>
              <Typography variant="body2">{category.name}</Typography>
              <Typography variant="body2" sx={{ color: overLimit ? 'error.main' : 'text.secondary' }}>
                {formatMoney(category.spent)}
                {category.monthlyLimit !== null && ` din ${formatMoney(category.monthlyLimit)}`}
              </Typography>
            </Box>
            <LinearProgress
              variant="determinate"
              value={percent}
              color={overLimit ? 'error' : 'primary'}
              aria-label={`${category.name}: ${Math.round(percent)}%`}
              sx={{ height: 10, borderRadius: 5 }}
            />
          </li>
        );
      })}
    </Stack>
  );
}
