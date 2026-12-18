import React from 'react'
import {useNavigate} from 'react-router-dom'
import {cloneDeep} from 'lodash'
import Button from './Button'
import styles from '../builder/Companion.module.css'

export default function CompanionButton({source, enemy = false, className, iconSize, id}) {
    const navigate = useNavigate()
    const open = () => navigate('/rosterInfo', {
        state: {title: 'Army Companion', source: cloneDeep(source), enemy}
    })
    if (iconSize) return <button type="button" id={id} className={className} onClick={open}
        title="Army Companion" aria-label="Army Companion">
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 5.5C9 3.5 5 3 2 4v15c3-1 7-.5 10 1.5 3-2 7-2.5 10-1.5V4c-3-1-7-.5-10 1.5v15"/>
        </svg>
    </button>
    return <Button type="secondary" size={className ? 'md' : 'sm'} className={className || styles.open} onClick={open}>
        Army Companion
    </Button>
}
