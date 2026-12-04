import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useAuth } from '../auth.jsx';
import AuthLayout from '../components/AuthLayout.jsx';
import Field from '../components/Field.jsx';
import { ErrorMessage } from '../components/Message.jsx';

const MIN_PASSWORD_LENGTH = 8;

export default function RegisterPage() {
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();

    if (password !== confirmation) {
      setError('Parolele nu sunt la fel.');
      return;
    }

    setError('');
    setSending(true);

    try {
      await register(name, email, password);
    } catch (registerError) {
      setError(registerError.message);
      setSending(false);
    }
  }

  return (
    <AuthLayout title="Creeaza cont">
      <Stack component="form" sx={{ gap: 2 }} onSubmit={handleSubmit}>
        <Field id="name" label="Nume" autoComplete="name" required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} />
        <Field id="email" label="E-mail" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
        <Field
          id="password"
          label={`Parola (minimum ${MIN_PASSWORD_LENGTH} caractere)`}
          type="password"
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Field
          id="confirmation"
          label="Confirma parola"
          type="password"
          autoComplete="new-password"
          required
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
        />

        <ErrorMessage>{error}</ErrorMessage>

        <Button type="submit" variant="contained" size="large" disabled={sending}>
          Creeaza cont
        </Button>

        <Typography sx={{ textAlign: 'center' }}>
          Ai deja cont?{' '}
          <Link component={RouterLink} to="/login">
            Autentifica-te
          </Link>
        </Typography>
      </Stack>
    </AuthLayout>
  );
}
