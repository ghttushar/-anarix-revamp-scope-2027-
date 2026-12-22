export const secondaryButtonStyles = (hoverColor?: string) => {
  return {
    background: 'hsl(var(--card))',
    color: 'hsl(var(--text-body))',
    textTransform: 'none',
    boxShadow: 'none',
    padding: 'calc(0.5 * var(--np-rem)) calc(0.8 * var(--np-rem))',
    border: '1px solid hsl(var(--border))',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    minWidth: 0,

    '&:focus': {
      borderColor: 'hsl(var(--line-strong))',
    },

    '&:hover': {
      borderColor: hoverColor ?? 'hsl(var(--line-strong))',
      background: 'hsl(var(--card))',
      color: hoverColor ?? 'hsl(var(--foreground))',
      boxShadow: 'none',

      svg: {
        fill: hoverColor ?? 'hsl(var(--foreground))',
      },
    },

    '.MuiButton-startIcon': {
      marginRight: 'calc(0.5 * var(--np-rem))',
    },
  };
};
