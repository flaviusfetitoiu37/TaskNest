import { useState } from 'react';
import { Link as RouterLink, NavLink, Outlet } from 'react-router-dom';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Divider from '@mui/material/Divider';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import MenuIcon from '@mui/icons-material/Menu';
import { USE_MOCK } from '../api.js';
import { useAuth } from '../auth.jsx';
import { ResetDemoButton } from './Demo.jsx';

const links = [
  { to: '/', label: 'Pagina principala' },
  { to: '/budget', label: 'Buget' },
  { to: '/reservations', label: 'Rezervari' },
  { to: '/stats', label: 'Statistici' },
];

const skipLinkStyle = {
  position: 'absolute',
  left: -9999,
  '&:focus': { left: 8, top: 8, zIndex: 2000, bgcolor: 'background.paper', p: 1, borderRadius: 1 },
};

export default function Layout() {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <Box component="a" href="#main-content" sx={skipLinkStyle}>
        Sari la continut
      </Box>

      <AppBar position="static" sx={{ bgcolor: '#1f2937' }}>
        <Toolbar>
          <Typography
            component={RouterLink}
            to="/"
            variant="h6"
            sx={{ color: 'inherit', textDecoration: 'none', fontWeight: 700 }}
          >
            TaskNest
          </Typography>

          <Box
            component="nav"
            aria-label="Navigare principala"
            sx={{ display: { xs: 'none', md: 'flex' }, gap: 1, flexGrow: 1, ml: 3 }}
          >
            {links.map((link) => (
              <Button
                key={link.to}
                component={NavLink}
                to={link.to}
                end
                color="inherit"
                sx={{ '&[aria-current="page"]': { bgcolor: 'rgba(255,255,255,0.18)' } }}
              >
                {link.label}
              </Button>
            ))}
          </Box>

          <Box sx={{ display: { xs: 'none', md: 'flex' }, alignItems: 'center', gap: 2 }}>
            <Typography>{user.name}</Typography>
            <Button color="inherit" variant="outlined" size="small" onClick={logout}>
              Iesire
            </Button>
          </Box>

          <IconButton
            color="inherit"
            edge="end"
            aria-label="Deschide meniul"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
            sx={{ display: { md: 'none' }, ml: 'auto' }}
          >
            <MenuIcon />
          </IconButton>
        </Toolbar>
      </AppBar>

      <Drawer anchor="right" open={menuOpen} onClose={() => setMenuOpen(false)}>
        <Box sx={{ width: 260 }} role="presentation">
          <Typography sx={{ fontWeight: 600, p: 2 }}>
            {user.name}
          </Typography>
          <Divider />
          <List component="nav" aria-label="Navigare principala">
            {links.map((link) => (
              <ListItemButton key={link.to} component={NavLink} to={link.to} end onClick={() => setMenuOpen(false)}>
                <ListItemText primary={link.label} />
              </ListItemButton>
            ))}
          </List>
          <Divider />
          <List>
            <ListItemButton onClick={logout}>
              <ListItemText primary="Iesire" />
            </ListItemButton>
          </List>
        </Box>
      </Drawer>

      <Container component="main" id="main-content" maxWidth="md" sx={{ py: 3 }}>
        <Outlet />
      </Container>

      {USE_MOCK && (
        <Container maxWidth="md" sx={{ pb: 3, textAlign: 'center' }}>
          <Typography variant="caption" color="text.secondary" component="p">
            Mod demo: datele sunt simulate in browser si se pastreaza doar aici.
          </Typography>
          <ResetDemoButton />
        </Container>
      )}
    </>
  );
}
