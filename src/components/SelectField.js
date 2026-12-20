import React, {useId} from 'react'
import Select from '@mui/joy/Select'
import Option from '@mui/joy/Option'
import {fieldSx} from './FloatingLabelInput'
import InfoIcon from '../icons/InfoIcon'
import Styles from './styles/FormField.module.css'
import {listboxSx} from './selectStyles'

// Выбор кнопкой вместо текстового поля
const SelectField = ({label, options, value, onChange, disabled = false, onInfo, infoLabel = 'Information'}) => {
    const id = useId()
    return <div style={{display: 'flex', alignItems: 'flex-end', gap: 4, minWidth: 0}}>
        <div style={{flex: 1, minWidth: 0}}>
        <label htmlFor={id} style={{display: 'block', marginBottom: 6, color: '#7a6a3a', fontSize: 14}}>{label}</label>
        <Select id={id} value={options.some(option => option.value === value) ? value : null}
            onChange={(_, selected) => {if (selected !== null) onChange(selected)}} disabled={disabled}
            placeholder='Select option'
            sx={{...fieldSx, '--Select-minHeight': '52px', '--Select-radius': '16px', '--Select-paddingInline': '16px', '--Select-focusedHighlight': '#b0953f', minWidth: 0, width: '100%', boxSizing: 'border-box', '& .MuiSelect-indicator': {color: '#b0953f'}}}
            slotProps={{listbox: {
                popperOptions: {strategy: 'fixed'},
                modifiers: [{name: 'computeStyles', options: {gpuAcceleration: false}}],
                sx: {...listboxSx, zIndex: 10001, boxSizing: 'border-box', maxWidth: 'calc(100vw - 16px)', overflowWrap: 'anywhere', maxHeight: 'min(50vh, 320px)', overflowY: 'auto'}}, indicator: {sx: {color: '#b0953f', '--Icon-color': '#b0953f'}}}}>
            {options.map(option => <Option key={option.value} value={option.value}>{option.label}</Option>)}
        </Select>
        </div>
        {onInfo ? <button type='button' className={Styles.infoButton} aria-label={infoLabel} onClick={onInfo}><InfoIcon/></button> : null}
    </div>
}
export default SelectField
