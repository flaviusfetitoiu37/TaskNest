import { createContext, useCallback, useContext, useState } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';

const ConfirmContext = createContext(null);

export function ConfirmProvider({ children }) {
  const [state, setState] = useState({ open: false });

  const confirm = useCallback(
    (options) => new Promise((resolve) => setState({ ...options, open: true, resolve })),
    [],
  );

  function close(answer) {
    state.resolve(answer);
    setState((previous) => ({ ...previous, open: false }));
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Dialog open={state.open} onClose={() => close(false)} aria-labelledby="confirm-title">
        <DialogTitle id="confirm-title">{state.title}</DialogTitle>
        {state.text && (
          <DialogContent>
            <DialogContentText>{state.text}</DialogContentText>
          </DialogContent>
        )}
        <DialogActions>
          <Button onClick={() => close(false)}>Renunta</Button>
          <Button color="error" variant="contained" autoFocus onClick={() => close(true)}>
            {state.confirmLabel ?? 'Confirma'}
          </Button>
        </DialogActions>
      </Dialog>
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  return useContext(ConfirmContext);
}
