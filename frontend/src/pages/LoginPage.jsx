import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useAuth } from '../auth.jsx';
import AuthLayout from '../components/AuthLayout.jsx';
import { DemoAccounts } from '../components/Demo.jsx';
import Field from '../components/Field.jsx';
import { ErrorMessage } from '../components/Message.jsx';

export default function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSending(true);

    try {
      await login(email, password);
    } catch (loginError) {
      setError(loginError.message);
      setSending(false);
    }
  }

  function fillAccount(accountEmail, accountPassword) {
    setEmail(accountEmail);
    setPassword(accountPassword);
    setError('');
  }

  return (
    <AuthLayout
      title="Autentificare"
      tagline="Organizeaza-ti activitatile intr-un singur loc"
      footer={<DemoAccounts onPick={fillAccount} />}
    >
      <Stack component="form" sx={{ gap: 2 }} onSubmit={handleSubmit}>
        <Field
          id="email"
          label="E-mail"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <Field
          id="password"
          label="Parola"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />

        <ErrorMessage>{error}</ErrorMessage>

        <Button type="submit" variant="contained" size="large" disabled={sending}>
          Autentifica-te
        </Button>

        <Typography sx={{ textAlign: 'center' }}>
          Nu ai cont?{' '}
          <Link component={RouterLink} to="/register">
            Creeaza cont
          </Link>
        </Typography>
      </Stack>
    </AuthLayout>
  );
}
