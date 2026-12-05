import React, {useId} from 'react'
import Input from '@mui/joy/Input'
import {fieldSx} from './FloatingLabelInput'
import Styles from './styles/FormField.module.css'

// Поле с одной постоянной подписью — без дублирующего плавающего лейбла.
const TextField = ({label, value, onChange, inputMode, type = 'text'}) => {
    const id = useId()
    return <div className={Styles.field}>
        <label className={Styles.label} htmlFor={id}>{label}</label>
        <Input id={id} type={type} value={value} onChange={onChange} slotProps={{input: {inputMode}}} sx={fieldSx}/>
    </div>
}
export default TextField
