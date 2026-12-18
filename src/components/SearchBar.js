import React from 'react'

import Styles from './styles/SearchBar.module.css'

const handleKeyDown = event => {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
    event.preventDefault()
    event.currentTarget.blur()
}

// Строка поиска в стиле шапки. type 'header' - тёмная полоса под шапкой, 'inline' - светлая, внутри страницы
const SearchBar = ({onChange, placeholder = 'Поиск', type = 'header', defaultValue, value, autoFocus = false}) => {
    return <div className={type === 'inline' ? Styles.inlineBar : Styles.bar}>
        <input
            className={Styles.input}
            onChange={onChange}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            value={value}
            aria-label={placeholder}
            defaultValue={defaultValue}
            autoFocus={autoFocus}
            type='search'
            name='search'
            autoComplete='off'
            enterKeyHint='search'
        />
    </div>
}

export default SearchBar
