import { fancyScrollbar } from '@legacy/assets/styles/scrollbar.styles';

const width = '';

export const noOutlineSelectStyles = {
  fontSize: 'calc(1.2 * var(--np-rem))',
  padding: 'calc(0 * var(--np-rem))',
  borderRadius: 'calc(0.4 * var(--np-rem))',
  height: 'calc(2 * var(--np-rem))',

  maxWidth: { width },
  color: 'hsl(var(--foreground))',

  boxShadow: 'none',
  flex: '1 1 auto',

  '&.MuiOutlinedInput-input': {
    paddingRight: 'calc(2 * var(--np-rem)) !important',
  },
  '&:hover .MuiOutlinedInput-notchedOutline': {
    border: '1px solid hsl(var(--primary)) !important',
  },
  '&.Mui-active .MuiOutlinedInput-notchedOutline': {
    border: 'none !important',
  },
  '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
    border: 'none !important',
  },
  '&.Mui-error .MuiOutlinedInput-notchedOutline': {
    border: '1px solid hsl(var(--destructive)) !important',
  },
  '& .MuiSelect-icon': {
    top: 'calc(20% - calc(1 * var(--np-rem)))',
    left: 'calc(100% - calc(2.5 * var(--np-rem)))',
    height: 'calc(3 * var(--np-rem))',
    width: 'calc(3 * var(--np-rem))',
  },
};

export const menuProps = (height?: string) => {
  return {
    PaperProps: {
      sx: {
        position: 'absolute',
        maxHeight: height ? height : 'calc(20 * var(--np-rem))',
      },
    },
    sx: {
      '& .MuiMenu-paper': {
        padding: 0,
        marginTop: 'calc(0.2 * var(--np-rem))',
        ...fancyScrollbar,
        boxShadow: '0 0 calc(0.4 * var(--np-rem)) 0 rgba(0, 0, 0, 0.2)',
        border: 'none',
        borderRadius: 'calc(0.4 * var(--np-rem))',
      },
    },
  };
};

export const listItemStyles = {
  fontSize: 'calc(1.2 * var(--np-rem))',
  width: '100%',
  padding: 'calc(0 * var(--np-rem))',
  '& .MuiTypography-body1': {
    fontSize: 'calc(1.2 * var(--np-rem))',
    color: 'hsl(var(--foreground))',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
};

export const formStyles = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  width: 'auto',
};

export const inputLabelStyles = {
  fontSize: 'calc(1.2 * var(--np-rem))',
  color: 'hsl(var(--foreground))',
  marginRight: 'calc(0.5 * var(--np-rem))',
  display: 'flex',
  width: '100%',
  marginBottom: 'calc(0.3 * var(--np-rem))',
};

export const inputLabelNewStyles = {
  fontSize: 'calc(1 * var(--np-rem))',
  fontWeight: 600,
  lineHeight: '144%',
  color: 'hsl(var(--text-body))',
  marginRight: 'calc(0.5 * var(--np-rem))',
  display: 'flex',
  width: '100%',
  marginBottom: 'calc(0.3 * var(--np-rem))',
};

export const selectStyles = {
  fontSize: 'calc(1.2 * var(--np-rem))',
  padding: 'calc(0 * var(--np-rem))',
  height: 'calc(3 * var(--np-rem))',
  color: 'hsl(var(--foreground))',
  boxShadow: 'none',
  flex: '1 1 auto',
  textAlign: 'left',
  fontWeight: '500',

  '.MuiOutlinedInput-input': {
    padding: 0,
    paddingRight: 'calc(2 * var(--np-rem)) !important',
    paddingLeft: 'calc(1.5 * var(--np-rem))',
    display: 'flex',
    alignItems: 'center',
    gap: 'calc(0.2 * var(--np-rem))',
  },
  '.MuiOutlinedInput-notchedOutline': {
    border: 'none !important',
  },
  '&:hover .MuiOutlinedInput-notchedOutline': {
    border: 'none !important',
  },
  '&.Mui-error .MuiOutlinedInput-notchedOutline': {
    border: 'none !important',
  },
};

export const selectOldStyles = {
  borderRadius: 'calc(0.4 * var(--np-rem))',

  '&:hover': {
    border: '1px solid hsl(var(--text-body)) !important',
  },

  '&.Mui-active, &.Mui-focused': {
    border: '1px solid hsl(var(--primary)) !important',
  },
};

export const selectNewStyles = {
  borderRadius: 'calc(0.8 * var(--np-rem))',
  fontWeight: '400 !important',

  '&:hover': {
    border: '0.5px solid hsl(var(--foreground)) !important',
    background: 'hsl(var(--card))',
  },

  '&.Mui-active, &.Mui-focused': {
    border: '0.5px solid hsl(var(--foreground)) !important',
    background: 'hsl(var(--card))',
  },
};

export const menuPropsStyles = {
  '& .MuiMenu-paper': {
    boxShadow: '0 0 calc(0.4 * var(--np-rem)) 0 rgba(0, 0, 0, 0.2)',
    marginTop: 'calc(0.7 * var(--np-rem))',

    '& .MuiMenuItem-root': {
      display: 'flex',
      gap: 'calc(0.5 * var(--np-rem))',
      alignItems: 'center',
      '&.Mui-disabled': {
        cursor: 'not-allowed !important',
      },
      '&:hover .MuiTypography-body1': {
        color: 'hsl(var(--primary-ink, var(--primary)))',
      },
      '&.Mui-selected': {
        backgroundColor: 'hsl(var(--line-2))',
        '.MuiTypography-body1': {
          color: 'hsl(var(--primary-ink, var(--primary)))',
          fontWeight: 500,
        },

        '&.Mui-focusVisible': {
          backgroundColor: 'hsl(var(--line-2))',
          '.MuiTypography-body1': {
            color: 'hsl(var(--primary-ink, var(--primary)))',
            fontWeight: 500,
          },
        },
      },
    },
  },
};

export const paperPropsStyles = {
  position: 'absolute',
  maxHeight: 'calc(18 * var(--np-rem))',
  minWidth: 'auto',
  marginTop: 'calc(0.7 * var(--np-rem))',
  ...fancyScrollbar,
};

export const paperPropsNewStyles = {
  borderRadius: 'calc(0.8 * var(--np-rem))',
  border: '0.5px solid transparent !important',
  background:
    'linear-gradient(hsl(var(--card)), hsl(var(--card))) padding-box, ' +
    'linear-gradient(90.2deg, rgba(101, 133, 249, 1) 0.09%, rgba(42, 79, 244, 1) 99.55%) border-box',
  boxShadow: '0 0 16px 3px rgba(42, 79, 244, 0.25)',
};

export const paperPropsOldStyles = {
  borderRadius: 'calc(0.4 * var(--np-rem))',
};

export const listItemTextStyles = {
  fontSize: 'calc(1.2 * var(--np-rem))',
  color: 'hsl(var(--foreground))',
  padding: 'calc(0 * var(--np-rem))',
  overflow: 'hidden',
  whiteSpace: 'pre-wrap',
  '& .MuiTypography-body1': {
    fontSize: 'calc(1.2 * var(--np-rem))',
    color: 'hsl(var(--foreground))',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
};

export const formControlStyles = {
  borderRadius: 'calc(0.8 * var(--np-rem))',
  backgroundColor: 'hsl(var(--card))',
  margin: 0,
  transition: 'all 0.2s ease',

  '& .Mui-disabled': {
    cursor: 'not-allowed',
  },

  '&.Mui-error': {
    border: '1px solid #foo',
  },
};

export const menuItemStyles = {
  '&.Mui-selected': {
    backgroundColor: 'hsl(var(--tint))',
    color: '#ffffff',
    margin: 0,
    '&:hover': {
      backgroundColor: 'hsl(var(--line-2))',
      boxShadow: 'none',
    },
  },

  '&:hover': {
    backgroundColor: 'hsl(var(--line-2))',
    boxShadow: 'none',
  },
};

export const checkboxStyles = {
  color: 'hsl(var(--primary-ink, var(--primary)))',
  borderRadius: 'calc(0.4 * var(--np-rem))',
  '&.Mui-checked': {
    color: 'hsl(var(--primary-ink, var(--primary)))',
  },
  '& .MuiSvgIcon-root': { fontSize: 'calc(1.6 * var(--np-rem))', borderRadius: 'calc(0.4 * var(--np-rem))' },
  padding: 'calc(0.2 * var(--np-rem)) calc(0.5 * var(--np-rem))',
  '&.Mui-disabled': {
    color: 'hsl(var(--text-body))',
  },
};

export const listSubHeaderStyles = {
  fontSize: 'calc(1.3 * var(--np-rem))',
  color: 'hsl(var(--foreground))',
  lineHeight: 'calc(2.8 * var(--np-rem))',
  fontWeight: 700,
};

export const checkBoxMenuItemStyles = {
  '&.Mui-selected': {
    '&:hover': {
      backgroundColor: 'transparent',
      boxShadow: 'none',
    },
  },
  '&:hover': {
    backgroundColor: 'transparent',
    boxShadow: 'none',
  },
  padding: 'calc(0.5 * var(--np-rem))',
  width: '100%',
};
