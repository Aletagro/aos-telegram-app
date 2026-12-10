import React from 'react'
import PdfDownload from '../components/PdfDownload'
import {canViewReglament} from './model'
import {MOCK_USER_ID} from './mockData'
import {buildReglament} from './reglamentContent'

const ReglamentDownload = ({tournament, id}) => <PdfDownload id={id} disabled={!tournament || !canViewReglament(tournament, MOCK_USER_ID)}
    description='Save the reglament to your files or share it.'
    buildFile={async () => {
        const {buildReglamentPdf} = await import('./ReglamentPdf')
        const reglament = buildReglament(tournament)
        return {blob: await buildReglamentPdf(reglament), fileName: `${reglament.title.replace(/[<>:"/\\|?*]/g, '-')}-reglament.pdf`}
    }}/>

export default ReglamentDownload
