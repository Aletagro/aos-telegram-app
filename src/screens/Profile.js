import React, {useState} from 'react'
import {ToastContainer, toast} from 'react-toastify'
import {t} from '../utilities/i18n'
import {main} from '../utilities/appState'
import Constants from '../Constants'
import {encodePlayerCode} from '../utilities/playerCode'
import {copyText} from '../utilities/rosterCode'
import countries from '../utilities/countries'
import TextField from '../components/TextField'
import SelectField from '../components/SelectField'
import Button from '../components/Button'
import {Group} from '../components/RosterParts'
import map from 'lodash/map'
import some from 'lodash/some'
import includes from 'lodash/includes'

import Styles from './styles/Profile.module.css'

const Profile = () => {
    const [profile, setProfile] = useState({
        firstname: main.user.firstname || '',
        lastname: main.user.lastname || '',
        country: main.user.country || '',
        city: main.user.city || ''
    })
    const [savedProfile, setSavedProfile] = useState(profile)
    const [saving, setSaving] = useState(false)

    const code = encodePlayerCode({tgId: main.user.tgId || main.tgId, vkId: main.user.vkId || main.vkId})
    const shareProfile = async () => {
        const copied = await copyText(code)
        toast[copied ? 'success' : 'error'](t(copied ? 'Player code copied' : 'Could not copy the player code'), Constants.toastParams)
    }

    const hasChanges = some(profile, (value, key) => value.trim() !== savedProfile[key])

    const changeField = (field, value) => {
        setProfile(current => ({...current, [field]: value}))
    }

    const saveProfile = async () => {
        setSaving(true)
        try {
            const results = await Promise.allSettled(map(profile, async (fieldValue, column) => {
                const value = fieldValue.trim()
                if (value === savedProfile[column]) {
                    return
                }
                const params = new URLSearchParams({id: main.user.id, column, value})
                const response = await fetch(`${Constants.domain}/users/something?${params}`, {
                    method: 'PUT'
                })
                if (!response.ok) {
                    throw new Error('Could not save profile')
                }
                main.user = {...main.user, [column]: value}
                setSavedProfile(current => ({...current, [column]: value}))
            }))

            if (some(results, {status: 'rejected'})) {
                throw new Error('Could not save profile')
            }

            toast.success(t('Profile saved'), Constants.toastParams)
        } catch (err) {
            console.error(err.message)
        } finally {
            setSaving(false)
        }
    }

    const countryOptions = map(countries, country => ({value: country, label: country}))
    if (profile.country && !includes(countries, profile.country)) {
        countryOptions.unshift({value: profile.country, label: profile.country})
    }
    countryOptions.unshift({value: '', label: t('Not specified')})

    return <div id='column' className='Chapter'>
        <Group title={t('Personal details')}>
            <div className={Styles.fields}>
                <fieldset disabled={saving} className={Styles.fields}>
                    <TextField
                        label={t('Name')}
                        value={profile.firstname}
                        onChange={event => changeField('firstname', event.target.value)}
                    />
                    <TextField
                        label={t('Surname')}
                        value={profile.lastname}
                        onChange={event => changeField('lastname', event.target.value)}
                    />
                    <SelectField
                        label={t('Country')}
                        options={countryOptions}
                        value={profile.country}
                        onChange={value => changeField('country', value)}
                    />
                    <TextField
                        label={t('City')}
                        value={profile.city}
                        onChange={event => changeField('city', event.target.value)}
                    />
                </fieldset>
                <Button
                    disabled={saving || !hasChanges || !profile.firstname.trim()}
                    onClick={saveProfile}
                >
                    {t(saving ? 'Saving…' : 'Save changes')}
                </Button>
                <Button type='secondary' disabled={!code} onClick={shareProfile}>{t('Share profile')}</Button>
            </div>
        </Group>
        <ToastContainer/>
    </div>
}

export default Profile
