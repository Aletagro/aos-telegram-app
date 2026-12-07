import React from 'react'
import {pdf} from '@react-pdf/renderer'
import RostersPdf from '../components/RostersPdf'
import {rosterPdfEntries} from './rosterPdfEntries'

export const buildRostersPdf = async tournament => {
    const entries = rosterPdfEntries(tournament)
    if (!entries.length) return null
    return {blob: await pdf(<RostersPdf entries={entries} tournamentName={tournament.name}/>).toBlob(), count: entries.length}
}
