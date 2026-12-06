import React from 'react'
import {Document, Page, View, Text, Image, StyleSheet, Font, pdf} from '@react-pdf/renderer'
import map from 'lodash/map'
import {reglamentCellText} from './reglamentContent'

// Шрифты и способ формирования PDF взяты из экспорта ростеров ural-gt-bot.
Font.register({
    family: 'PTSerif',
    fonts: [
        {src: `${process.env.PUBLIC_URL || ''}/fonts/PTSerif-Regular.ttf`},
        {src: `${process.env.PUBLIC_URL || ''}/fonts/PTSerif-Bold.ttf`, fontWeight: 700}
    ]
})
Font.registerHyphenationCallback(word => [word])

const styles = StyleSheet.create({
    page: {paddingTop: 38, paddingBottom: 48, paddingHorizontal: 40, fontFamily: 'PTSerif', fontSize: 10, lineHeight: 1.4, color: '#1d1810'},
    intro: {paddingBottom: 14, marginBottom: 14, borderBottomWidth: 2, borderBottomColor: '#b0953f'},
    title: {fontSize: 25, fontWeight: 700, marginBottom: 6, lineHeight: 1.2},
    subtitle: {fontSize: 11, color: '#8a6d1f'},
    dates: {fontSize: 12, marginTop: 6},
    logo: {maxWidth: 180, height: 90, objectFit: 'contain', marginBottom: 12},
    heading: {fontSize: 15, fontWeight: 700, color: '#806019', marginTop: 12, marginBottom: 7},
    paragraph: {marginBottom: 7},
    item: {marginBottom: 5, marginLeft: 12},
    table: {marginBottom: 10},
    tableTitle: {fontSize: 11, fontWeight: 700, marginBottom: 5, marginTop: 5},
    row: {flexDirection: 'row', borderBottomWidth: 0.5, borderBottomColor: '#dfd5b8'},
    header: {backgroundColor: '#241c0b', color: '#f0d98a', fontWeight: 700},
    alternate: {backgroundColor: '#f5f5f5'},
    cell: {flex: 1, padding: 7},
    centered: {textAlign: 'center'},
    closing: {fontSize: 15, fontWeight: 700, textAlign: 'center', color: '#806019', marginTop: 22}
})

export const ReglamentPdf = ({reglament, logo}) => <Document title={reglament.title} subject='Tournament reglament' creator='Age of Sigmar app'>
    <Page size='A4' style={styles.page}>
        <View style={styles.intro} wrap={false}>
            {logo ? <Image src={logo} style={styles.logo}/> : null}
            <Text style={styles.title}>{reglament.title}</Text>
            <Text style={styles.subtitle}>{reglament.subtitle}</Text>
            {reglament.dates ? <Text style={styles.dates}>{reglament.dates}</Text> : null}
        </View>
        {map([...reglament.sections, ...map(reglament.appendices, appendix => ({...appendix, items: [], tables: []}))], section => <View key={section.id}>
            <View wrap={section.id === 'description'}>
                <Text style={styles.heading}>{section.title}</Text>
                {section.paragraphs[0] ? <Text style={styles.paragraph}>{section.paragraphs[0]}</Text> : null}
                {!section.paragraphs.length && section.items[0] ? <Text style={styles.item}>{section.ordered ? '1.' : '•'} {section.items[0]}</Text> : null}
            </View>
            {map(section.paragraphs.slice(1), (text, index) => <Text key={index} style={styles.paragraph} orphans={2} widows={2}>{text}</Text>)}
            {map(section.paragraphs.length ? section.items : section.items.slice(1), (text, index) => <Text key={index} style={styles.item}>{section.ordered ? `${index + (section.paragraphs.length ? 1 : 2)}.` : '•'} {text}</Text>)}
            {map(section.tables, (table, index) => <View key={index} style={styles.table}>
                {table.title ? <Text style={styles.tableTitle} minPresenceAhead={50}>{table.title}</Text> : null}
                <View style={[styles.row, styles.header]} wrap={false} minPresenceAhead={25}>
                    {map(table.headers, title => <Text key={title} style={[styles.cell, section.id === 'schedule' || section.id === 'scoring' ? styles.centered : {}]}>{title}</Text>)}
                </View>
                {map(table.rows, (row, index) => <View key={index} style={[styles.row, index % 2 ? styles.alternate : {}]} wrap={false}>
                    {map(row, (cell, index) => <Text key={index} style={[styles.cell, section.id === 'schedule' || section.id === 'scoring' ? styles.centered : {}]}>{reglamentCellText(cell)}</Text>)}
                </View>)}
            </View>)}
        </View>)}
        <Text style={styles.closing}>{reglament.closing}</Text>
    </Page>
</Document>

// Конвертируем загруженный логотип в PNG, чтобы PDF принимал также WebP и SVG.
const prepareLogo = source => new Promise(resolve => {
    if (!source) return resolve(null)
    const image = new window.Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => {
        try {
            const canvas = document.createElement('canvas')
            const scale = Math.min(1, 600 / Math.max(image.width, image.height))
            canvas.width = Math.max(1, Math.round(image.width * scale))
            canvas.height = Math.max(1, Math.round(image.height * scale))
            canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
            resolve(canvas.toDataURL('image/png'))
        } catch {resolve(null)}
    }
    image.onerror = () => resolve(null)
    image.src = source
})

export const buildReglamentPdf = async reglament => {
    const logo = await prepareLogo(reglament.logoUrl)
    return pdf(<ReglamentPdf reglament={reglament} logo={logo}/>).toBlob()
}
