import React from 'react'
import Constants from '../Constants'
import PdfDownload from '../components/PdfDownload'
import {getTournament} from './repository'
import {rosterPdfEntries} from './rosterPdfEntries'

const RostersDownload = ({tournament, id, label, className, toastOptions = {...Constants.toastParams, containerId: 'tournament-rosters'}}) => <PdfDownload id={id} label={label} className={className}
    disabled={!tournament || !rosterPdfEntries(tournament).length}
    description='Save the army lists to your files or share them.'
    toastOptions={toastOptions}
    buildFile={async () => {
        // PDF-рендерер загружается только по нажатию кнопки скачивания.
        const {buildRostersPdf} = await import('./RostersPdfExport')
        const current = getTournament(tournament.id)
        const result = await buildRostersPdf(current)
        if (!result) throw new Error('No army lists are available to export.')
        return {blob: result.blob, fileName: `${current.name.replace(/[<>:"/\\|?*]/g, '-')}-army-lists.pdf`}
    }}/>

export default RostersDownload
