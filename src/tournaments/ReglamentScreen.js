import React from 'react'
import {useNavigate} from 'react-router-dom'
import {ToastContainer} from 'react-toastify'
import map from 'lodash/map'
import find from 'lodash/find'
import MenuRow from '../components/MenuRow'
import {canViewReglament} from './model'
import {MOCK_USER_ID} from './mockData'
import {buildReglament, reglamentCellText} from './reglamentContent'
import Styles from './Reglament.module.css'

const dataBase = require('../utilities/db')

export const ReglamentAppendix = ({appendix}) => <article id='column' className={`Chapter ${Styles.rules}`}>
    {appendix ? <section className={Styles.section}>
        <h1>{appendix.title}</h1>
        {map(appendix.paragraphs, (text, index) => <p key={index}>{text}</p>)}
    </section> : <p>Appendix not found</p>}
</article>

const Reglament = ({tournament}) => {
    const navigate = useNavigate()
    if (!tournament) return <div id='column' className='Chapter'>Tournament not found</div>
    if (!canViewReglament(tournament, MOCK_USER_ID)) return <div className='Chapter'>The reglament is not published yet.</div>
    const reglament = buildReglament(tournament)

    const viewMission = id => {
        const battleplan = find(dataBase.data.rule_container, ['id', id])
        navigate('/battleplan', {state: {title: battleplan.title, battleplan}})
    }

    const renderMissions = table => <div className={Styles.missions}>
        {map(table.rows, (row, index) => {
            const mission = row[row.length - 1]
            const label = row.length > 1 ? `Round ${row[0]}${row.length > 2 ? ` · ${row[1]}` : ''}` : ''
            return <button key={index} type='button' className={Styles.mission} onClick={() => viewMission(mission.missionId)}>
                <span className={Styles.missionBody}>
                    {label ? <span className={Styles.round}>{label}</span> : null}
                    <span>{mission.text}</span>
                </span>
                <span className={Styles.chevron} aria-hidden='true'/>
            </button>
        })}
    </div>

    return <article id='column' className={`Chapter ${Styles.rules}`}>
        <header className={Styles.intro}>
            {reglament.logoUrl ? <img className={Styles.logo} src={reglament.logoUrl} alt=''/> : null}
            <h1>{reglament.title}</h1>
            <p className={Styles.subtitle}>{reglament.subtitle}</p>
            {reglament.dates ? <p className={Styles.dates}>{reglament.dates}</p> : null}
        </header>
        {map(reglament.sections, section => <section key={section.id} className={Styles.section}>
            <h2>{section.title}</h2>
            {map(section.paragraphs, (text, index) => <p key={index}>{text}</p>)}
            {section.items.length ? React.createElement(section.ordered ? 'ol' : 'ul', null,
                map(section.items, (text, index) => <li key={index}>{text}</li>)
            ) : null}
            {map(section.tables, (table, index) => <div key={index} className={Styles.tableBlock}>
                {table.title ? <h3>{table.title}</h3> : null}
                {section.id === 'missions' ? renderMissions(table) : <div className={Styles.tableWrap}>
                    <table className={section.id === 'schedule' || section.id === 'scoring' ? Styles.centered : undefined}>
                        <thead><tr>{map(table.headers, title => <th key={title} scope='col'>{title}</th>)}</tr></thead>
                        <tbody>{map(table.rows, (row, index) => <tr key={index}>
                            {map(row, (cell, index) => <td key={index}>{reglamentCellText(cell)}</td>)}
                        </tr>)}</tbody>
                    </table>
                </div>}
            </div>)}
        </section>)}
        {reglament.appendices.length ? <section className={Styles.section}>
            <h2>Rules appendices</h2>
            <div className={Styles.appendices}>
                {map(reglament.appendices, appendix => <MenuRow key={appendix.id} title={appendix.title}
                    navigateTo='tournaments/appendix' state={{appendixId: appendix.id, teamSize: tournament.teamSize || 4}}/>)}
            </div>
        </section> : null}
        <p className={Styles.closing}>{reglament.closing}</p>
        <ToastContainer/>
    </article>
}

export default Reglament
