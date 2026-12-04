import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';

export default function AuthLayout({ title, tagline, children, footer }) {
  return (
    <Container component="main" maxWidth="xs" sx={{ py: 6 }}>
      <Typography component="p" variant="h4" color="primary" sx={{ fontWeight: 700, textAlign: 'center' }}>
        TaskNest
      </Typography>
      {tagline && (
        <Typography color="text.secondary" sx={{ textAlign: 'center', mb: 3 }}>
          {tagline}
        </Typography>
      )}

      <Card sx={{ mt: tagline ? 0 : 3 }}>
        <CardContent>
          <Typography variant="h1" sx={{ mb: 2 }}>
            {title}
          </Typography>
          {children}
        </CardContent>
      </Card>

      {footer}
    </Container>
  );
}
