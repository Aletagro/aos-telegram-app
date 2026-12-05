// Выпадающий список стран в стиле приложения
export const listboxSx = {
    mt: '4px',
    p: '6px',
    border: '1.5px solid #d8c88a',
    borderRadius: '16px',
    background: '#fff',
    boxShadow: '0 8px 24px rgba(20, 16, 10, 0.18)',
    fontFamily: 'Minion Pro Regular',
    '--ListItem-radius': '10px',
    '& .MuiAutocomplete-option, & .MuiOption-root': {
        color: '#1d1810',
        fontSize: '16px',
    },
    '& .MuiAutocomplete-option[aria-selected="true"], & .MuiOption-root[aria-selected="true"]': {
        background: 'rgba(176, 149, 63, 0.12)',
        fontFamily: 'Minion Pro Bold',
    },
    '& .MuiAutocomplete-option:hover, & .MuiAutocomplete-option.Mui-focused, & .MuiOption-root:hover, & .MuiOption-root.Mui-focusVisible': {
        background: '#f3e9c4',
    },
}

