import TextField from '@mui/material/TextField';

export default function Field({ maxLength, minLength, min, step, inputMode, select, type, ...props }) {
  const alwaysShrunk = select || type === 'date';

  return (
    <TextField
      type={type}
      select={select}
      slotProps={{
        htmlInput: { maxLength, minLength, min, step, inputMode },
        select: { native: true },
        inputLabel: { shrink: alwaysShrunk ? true : undefined },
      }}
      {...props}
    />
  );
}
