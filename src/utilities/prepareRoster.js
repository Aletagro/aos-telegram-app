// Подготавливаем отдельную копию ростера для просмотра, не загружая её в состояние билдера.
// Сохранённые очки и состав остаются прежними; из базы добавляем изображения и характеристики.
const readJson = (value, fallback) => {
    if (value === undefined || value === null || value === '') return fallback
    if (typeof value !== 'string') return value
    try { return JSON.parse(value) ?? fallback } catch { return fallback }
}

export const selectedLore = (data, name, factionId) => name && (
    data.lore?.find(item => item.name === name && item.factionId === factionId) ||
    data.lore?.find(item => item.name === name && !item.factionId)
)

export const prepareRoster = (source, data) => {
    const saved = JSON.parse(JSON.stringify(source))
    const units = (items) => (readJson(items, []) || []).filter(Boolean).map(unit => ({
        ...data.warscroll?.find(item => item.id === unit.id),
        ...unit,
    }))
    const regimentOfRenown = readJson(saved.regiment_of_renown ?? saved.regimentOfRenown, null)
    const generalIndex = saved.general_regiment_index ?? saved.generalRegimentIndex
    const result = {
        ...saved,
        allegianceId: saved.allegiance_id ?? saved.allegianceId,
        grandAlliance: saved.grand_alliance ?? saved.grandAlliance,
        battleFormation: saved.battle_formation ?? saved.battleFormation,
        factionTerrain: saved.faction_terrain ?? saved.factionTerrain,
        generalRegimentIndex: generalIndex === undefined || generalIndex === null || generalIndex === '' ? null : Number(generalIndex),
        manifestationLore: saved.manifestation_lore ?? saved.manifestationLore,
        spellsLore: saved.spells_lore ?? saved.spellsLore,
        prayersLore: saved.prayers_lore ?? saved.prayersLore,
        pointsLimit: saved.points_limit ?? saved.pointsLimit,
        points: readJson(saved.points, {}),
        note: readJson(saved.note, {}),
        greatPlanStages: saved.greatPlanStages || readJson(saved.note, {}).greatPlanStages || [],
        tactics: readJson(saved.tactics, []).filter(Boolean).map(card => typeof card === 'string' ? card : card.name),
        regiments: readJson(saved.regiments, []).map(item => {
            const regiment = readJson(item, {})
            return {...regiment, units: units(regiment.units)}
        }),
        auxiliaryUnits: units(saved.auxiliary_units ?? saved.auxiliaryUnits),
        regimentOfRenown: regimentOfRenown ? {
            ...data.ability_group?.find(item => item.id === regimentOfRenown.id),
            ...regimentOfRenown,
        } : null,
        regimentsOfRenownUnits: units(saved.regiments_of_renown_units ?? saved.regimentsOfRenownUnits),
        manifestationsList: units(saved.manifestations_list ?? saved.manifestationsList),
    }
    if (!result.manifestationsList.length && result.manifestationLore) {
        const lore = selectedLore(data, result.manifestationLore, result.allegianceId)
        const abilities = lore ? data.lore_ability?.filter(item => item.loreId === lore.id) || [] : []
        const ids = new Set(abilities.flatMap(ability => (data.lore_ability_linked_warscroll || [])
            .filter(link => link.loreAbilityId === ability.id).map(link => link.warscrollId)))
        result.manifestationsList = (data.warscroll || []).filter(unit => ids.has(unit.id)).map(unit => ({...unit}))
    }
    return result
}
