import React, {useRef, useState} from 'react'
import Button from './Button'
import Styles from './styles/LogoUploader.module.css'

// Зона загрузки с превью по образцу PhotoUploader турнирного приложения.
const LogoUploader = ({value, onChange, onRemove}) => {
    const fileInput = useRef(null)
    const [failed, setFailed] = useState(false)
    return <div className={Styles.wrapper}>
        <input hidden type='file' ref={fileInput} accept='image/*' onChange={event => {setFailed(false); onChange(event); event.target.value = ''}}/>
        <button type='button' className={Styles.zone} onClick={() => fileInput.current.click()} aria-label={value ? 'Change tournament logo' : 'Upload tournament logo'}>
            {value && !failed ? <><img className={Styles.preview} src={value} alt='Tournament logo' onError={() => setFailed(true)}/><span className={Styles.overlay}>Change image</span></> : <span className={Styles.placeholder}>
                <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.6' strokeLinecap='round' strokeLinejoin='round' aria-hidden='true'><rect x='3' y='3' width='18' height='18' rx='3'/><circle cx='8' cy='8' r='1.5'/><path d='m3 17 5-5 4 4 4-5 5 6'/></svg>
                <strong>Upload tournament logo</strong><span>Choose an image from your device</span>
            </span>}
        </button>
        {value ? <Button size='sm' type='secondary' onClick={onRemove}>Use default logo</Button> : null}
    </div>
}
export default LogoUploader
