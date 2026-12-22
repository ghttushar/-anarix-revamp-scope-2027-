import { hexToRGBA } from '@legacy/utils';

export const inputLabelStyles = {
  fontSize: 'calc(1.2 * var(--np-rem))',
  color: 'hsl(var(--foreground))',
  display: 'flex',
};

export const selectStyles = {
  '.MuiOutlinedInput-root': {
    paddingRight: 'calc(5 * var(--np-rem)) !important',
  },

  '& input': {
    padding: 'calc(0 * var(--np-rem))',
    margin: 'calc(0 * var(--np-rem))',
  },

  '& .MuiOutlinedInput-root .MuiAutocomplete-input': {
    padding: 'calc(0 * var(--np-rem)) calc(0.3 * var(--np-rem)) calc(0 * var(--np-rem)) calc(1.5 * var(--np-rem))',
    width: '100%',
  },

  '& .MuiAutocomplete-input': {
    padding: 'calc(0 * var(--np-rem))',
    borderRadius: 'calc(0 * var(--np-rem))',
    color: 'hsl(var(--foreground))',
    fontWeight: 600,
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
  },

  '& .MuiAutocomplete-endAdornment': {
    margin: 'calc(0.4 * var(--np-rem)) calc(0 * var(--np-rem))',
  },

  '.MuiOutlinedInput-notchedOutline': {
    border: '1px solid hsl(var(--primary) / 0.14) !important',
  },
  '&:hover .MuiOutlinedInput-notchedOutline': {
    border: '1px solid hsl(var(--text-body)) !important',
  },
  '&.Mui-active .MuiOutlinedInput-notchedOutline': {
    border: '1px solid hsl(var(--primary)) !important',
  },
  '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
    border: '1px solid hsl(var(--primary)) !important',
  },
};

export const chipStyles = {
  '& input': {
    padding: 'calc(0 * var(--np-rem))',
    margin: 'calc(0 * var(--np-rem))',
  },

  '& .MuiAutocomplete-inputRoot': {
    padding: 'calc(0 * var(--np-rem))',
    margin: 'calc(0 * var(--np-rem))',
    boxShadow: 'none',
    borderRadius: 'calc(0 * var(--np-rem))',
    flex: '1 1 auto',
    color: 'hsl(var(--foreground))',
    minHeight: 'calc(3 * var(--np-rem))',
    width: 'calc(24 * var(--np-rem))',
    fontSize: 'calc(1.2 * var(--np-rem))',
  },

  '& .MuiOutlinedInput-root .MuiAutocomplete-input': {
    padding: 'calc(0 * var(--np-rem)) calc(0.5 * var(--np-rem)) calc(0 * var(--np-rem)) calc(1.5 * var(--np-rem))',
  },

  '& .MuiAutocomplete-input': {
    padding: 'calc(0 * var(--np-rem))',
    boxShadow: 'none',
    borderRadius: 'calc(0 * var(--np-rem))',
    color: 'hsl(var(--foreground))',
    fontWeight: 600,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },

  '& .MuiAutocomplete-endAdornment': {
    margin: 'calc(0.4 * var(--np-rem)) calc(0 * var(--np-rem))',
  },

  '.MuiOutlinedInput-notchedOutline': {
    border: '1px solid hsl(var(--primary) / 0.14) !important',
  },
  '&:hover .MuiOutlinedInput-notchedOutline': {
    border: '1px solid hsl(var(--primary)) !important',
  },
  '&.Mui-active .MuiOutlinedInput-notchedOutline': {
    border: '1px solid hsl(var(--primary)) !important',
  },
  '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
    border: '1px solid hsl(var(--primary)) !important',
  },

  '&.MuiSvgIcon-fontSizeMedium .MuiChip-deleteIcon .MuiChip-deleteIconMedium': {
    fontSize: 'calc(0.6 * var(--np-rem))',
    color: 'red',
  },

  '& .MuiAutocomplete-popper': {
    margin: 'calc(10 * var(--np-rem))',
  },
};

export const customPaperStyle = {
  padding: 'calc(0.1 * var(--np-rem))',
  borderRadius: 'calc(0.4 * var(--np-rem))',
  backgroundColor: 'hsl(var(--card))',
  boxShadow: '0 0 calc(0.4 * var(--np-rem)) 0 rgba(0, 0, 0, 0.2)',
  marginTop: 'calc(0.7 * var(--np-rem))',
  maxHeight: 'auto',
  fontSize: 'calc(1.2 * var(--np-rem))',
};

export const customOptionStyle = {
  boxShadow: 'none',
  borderRadius: 'calc(0 * var(--np-rem))',
  fontSize: 'calc(1.2 * var(--np-rem))',
  '& .MuiAutocomplete-popper': {
    boxShadow: 'none',
    borderRadius: 'calc(0 * var(--np-rem))',
  },
};

export const chipPropStyles = {
  '& .MuiChip-deleteIcon': {
    color: 'hsl(var(--primary) / 0.14)',
  },
  '&:hover .MuiChip-deleteIcon': {
    color: 'hsl(var(--primary-ink, var(--primary)))',
  },
  '& .MuiAutocomplete-tag': {
    margin: 'calc(0.2 * var(--np-rem))',
  },
  '& .MuiButtonBase-root MuiChip-root .MuiChip-outlined': {
    borderColor: 'hsl(var(--primary)) !important',
    border: '1px solid hsl(var(--primary)) !important',
  },
};

export const autocompleteStyles = {
  '& input': {
    padding: 'calc(0 * var(--np-rem))',
    margin: 'calc(0 * var(--np-rem))',
  },

  '& .MuiAutocomplete-inputRoot': {
    padding: 'calc(0 * var(--np-rem))',
    margin: 'calc(0 * var(--np-rem))',
    boxShadow: 'none',
    borderRadius: 'calc(0 * var(--np-rem))',
    flex: '1 1 auto',
    color: 'hsl(var(--foreground))',
    fontSize: 'calc(1.2 * var(--np-rem))',
  },

  '& .MuiOutlinedInput-root .MuiAutocomplete-input': {
    padding: 'calc(0 * var(--np-rem)) calc(0.5 * var(--np-rem)) calc(0 * var(--np-rem)) calc(1.5 * var(--np-rem))',
    width: 'auto',
  },

  '& .MuiAutocomplete-input': {
    padding: 'calc(0 * var(--np-rem))',
    boxShadow: 'none',
    borderRadius: 'calc(0 * var(--np-rem))',
    color: 'hsl(var(--foreground))',
    fontWeight: 600,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },

  '& .MuiAutocomplete-endAdornment': {
    margin: 'calc(0.4 * var(--np-rem)) calc(0 * var(--np-rem))',
  },

  '.MuiOutlinedInput-notchedOutline': {
    border: '1px solid hsl(var(--primary) / 0.14) !important',
  },
  '&:hover .MuiOutlinedInput-notchedOutline': {
    border: '1px solid hsl(var(--muted-foreground)) !important',
  },
  '&.Mui-active .MuiOutlinedInput-notchedOutline': {
    border: '1px solid hsl(var(--primary)) !important',
  },
  '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
    border: '1px solid hsl(var(--primary)) !important',
  },
};

export const autoCompleteMenuStyles = {
  '& .MuiAutocomplete-listbox': {
    padding: 0,
    margin: 0,

    '& .MuiAutocomplete-option': {
      display: 'flex',
      gap: 'calc(0.5 * var(--np-rem))',
      alignItems: 'center',
      padding: 'calc(0.8 * var(--np-rem)) calc(1.2 * var(--np-rem))',
      fontSize: 'calc(1.2 * var(--np-rem))',
      cursor: 'pointer',

      '&.Mui-disabled': {
        cursor: 'not-allowed !important',
      },

      '&:hover': {
        color: 'hsl(var(--primary-ink, var(--primary)))',
      },

      '&.Mui-selected': {
        backgroundColor: hexToRGBA('hsl(var(--primary))', 0.2),
        color: 'hsl(var(--primary-ink, var(--primary)))',

        '&.Mui-focused': {
          backgroundColor: hexToRGBA('hsl(var(--primary))', 0.4),
          color: 'hsl(var(--primary-ink, var(--primary)))',
        },
        '&.Mui-focusVisible': {
          backgroundColor: hexToRGBA('hsl(var(--primary))', 0.4),
          color: 'hsl(var(--primary-ink, var(--primary)))',
        },
      },
    },
  },
};
