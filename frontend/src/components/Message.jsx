import Alert from '@mui/material/Alert';
import Typography from '@mui/material/Typography';

export function ErrorMessage({ children }) {
  if (!children) {
    return null;
  }
  return (
    <Alert severity="error" role="alert" sx={{ my: 2 }}>
      {children}
    </Alert>
  );
}

export function Note({ children }) {
  return (
    <Typography color="text.secondary" sx={{ my: 2 }}>
      {children}
    </Typography>
  );
}
