import {spearheadFaction} from './SpearheadArmies'

test('Sunblooded Prowlers resolve to Seraphon via the publication ability groups', () => {
    const {data} = require('../dataBase.json')
    const army = data.publication.find(p => p.spearheadName === 'Sunblooded Prowlers')
    expect(spearheadFaction(army, data)).toBe(data.faction_keyword.find(f => f.name === 'Seraphon').id)
    expect(spearheadFaction({...army, factionKeywordId: 'explicit'}, data)).toBe('explicit')
})
