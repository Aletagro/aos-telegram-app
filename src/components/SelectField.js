import React, {useId} from 'react'
import Autocomplete from '@mui/joy/Autocomplete'
import {fieldSx} from './FloatingLabelInput'
import InfoIcon from '../icons/InfoIcon'
import Styles from './styles/FormField.module.css'
import {listboxSx} from './selectStyles'

// Общий выбор с тем же оформлением, что у списка стран при регистрации.
const SelectField = ({label, options, value, onChange, disabled = false, onInfo, infoLabel = 'Information'}) => {
    const id = useId()
    return <div style={{display: 'flex', alignItems: 'flex-end', gap: 4, minWidth: 0}}>
        <div style={{flex: 1, minWidth: 0}}>
        <label htmlFor={id} style={{display: 'block', marginBottom: 6, color: '#7a6a3a', fontSize: 14}}>{label}</label>
        <Autocomplete id={id} options={options} value={options.find(option => option.value === value) || null}
            getOptionLabel={option => option.label} isOptionEqualToValue={(option, selected) => option.value === selected.value}
            onChange={(_, option) => { if (option) onChange(option.value) }} disabled={disabled} disableClearable
            sx={{...fieldSx, minWidth: 0, width: '100%', boxSizing: 'border-box', '& .MuiAutocomplete-popupIndicator': {color: '#b0953f'}, '& .MuiAutocomplete-endDecorator': {color: '#b0953f'}}}
            slotProps={{listbox: {sx: listboxSx}, popupIndicator: {sx: {color: '#b0953f', '--Icon-color': '#b0953f', '& svg': {color: '#b0953f'}}}}}/>
        </div>
        {onInfo ? <button type='button' className={Styles.infoButton} aria-label={infoLabel} onClick={onInfo}><InfoIcon/></button> : null}
    </div>
}
export default SelectField
