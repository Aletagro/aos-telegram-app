import {t} from '../utilities/i18n'
import React from 'react';
import {useLocation} from 'react-router-dom'
import Constants from '../Constants'
import {roster} from '../utilities/appState'
import BuilderRow from './BuilderRow'

import Styles from './styles/ChooseGrandAlliance.module.css'

const ChooseGrandAlliance = () => {

    const generator = useLocation().state?.generator
    const handleClick = ({grandAlliance}) => {
        roster.grandAlliance = grandAlliance.name
    }

    const renderRow = (grandAlliance) => <BuilderRow
        key={grandAlliance.id}
        title={grandAlliance.name}
        image={grandAlliance.image}
        size='lg'
        navigateTo='chooseFaction'
        state={{grandAlliance, generator}}
        onClick={generator ? undefined : handleClick}
    />

    return  <div id='column' className='Chapter'>
        <h4 id={Styles.title}>{t('Choose your Grand Alliance')}</h4>
        {Constants.grandAlliances.map(renderRow)}
    </div>
}

export default ChooseGrandAlliance