import { createTheme } from '@mui/material/styles';

export default createTheme({
  palette: {
    primary: { main: '#2b59c3' },
    background: { default: '#f4f5f7' },
  },
  shape: { borderRadius: 8 },
  typography: {
    fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif',
    h1: { fontSize: '1.6rem', fontWeight: 600, lineHeight: 1.25 },
    h2: { fontSize: '1.1rem', fontWeight: 600 },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { textTransform: 'none' } },
    },
    MuiCard: { defaultProps: { variant: 'outlined' } },
    MuiTextField: { defaultProps: { size: 'small', fullWidth: true } },
  },
});
