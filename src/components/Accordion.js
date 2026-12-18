import {t} from '../utilities/i18n'
import React, {useCallback} from 'react'
import Accordion from '@mui/joy/Accordion'
import AccordionDetails from '@mui/joy/AccordionDetails'
import AccordionSummary from '@mui/joy/AccordionSummary'
import Constants from '../Constants'

import map from 'lodash/map'

import Styles from './styles/Accordion.module.css'

const CustomAccordion = ({expanded, title, subtitle, color, data, renderItem, onChangeExpand, children}) => {

    const handleChangeExpand = useCallback((e) => {
        if (onChangeExpand) {
            onChangeExpand(e)
        }
    }, [onChangeExpand])

    return <div id={Styles.typeContainer} key={title}>
        <Accordion expanded={expanded} defaultExpanded={true} onChange={handleChangeExpand}>
            <AccordionSummary id={Styles.headerContainer} className={color ? Styles.phase : undefined}
                style={color ? {'--phase-color': color} : undefined}
                sx={Constants.accordionStyle}>
                <div>
                    <h4 id={Styles.header}>{t(title)}</h4>
                    {subtitle ? <p id={Styles.subtitle}>{subtitle}</p> : null}
                </div>
            </AccordionSummary>
            <AccordionDetails>
                {map(data, renderItem)}
                {children}
            </AccordionDetails>
        </Accordion>
    </div>
}

export default CustomAccordion