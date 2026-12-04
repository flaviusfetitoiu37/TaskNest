import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { clearSession, USE_MOCK } from '../api.js';
import { demoAccounts } from '../mock/data.js';
import { resetMockData } from '../mock/server.js';

export function ResetDemoButton() {
  if (!USE_MOCK) {
    return null;
  }

  function reset() {
    clearSession();
    resetMockData();
    window.location.assign('/login');
  }

  return (
    <Button size="small" onClick={reset}>
      Reseteaza datele demo
    </Button>
  );
}

export function DemoAccounts({ onPick }) {
  if (!USE_MOCK) {
    return null;
  }

  return (
    <Alert severity="info" icon={false} role="note" sx={{ mt: 3 }}>
      <Typography variant="subtitle2" component="p" sx={{ mb: 1 }}>
        Mod demo: datele sunt simulate in browser. Alege un cont:
      </Typography>
      <Stack sx={{ gap: 0.5, alignItems: 'flex-start' }}>
        {demoAccounts.map((account) => (
          <Button
            key={account.email}
            size="small"
            sx={{ textAlign: 'left' }}
            onClick={() => onPick(account.email, account.password)}
          >
            {account.name} ({account.role})
          </Button>
        ))}
        <ResetDemoButton />
      </Stack>
    </Alert>
  );
}
