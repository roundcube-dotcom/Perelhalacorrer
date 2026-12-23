import React, { useState } from 'react'
import { apiService } from '../services/apiService'
import PersonSelect from './PersonSelect'
import '../styles/QuickAddPersonModal.css'
import {
  PencilIcon,
  ExclamationTriangleIcon,
  ClockIcon,
  CheckCircleIcon,
  InformationCircleIcon,
  PlusIcon,
} from './Icons'

export default function QuickAddPersonModal({ relationshipType, onPersonCreated, onClose, allPeople, nested }) {
  const isSpouse = relationshipType === 'spouseId'
  const isParentType = [
    'fatherId', 'motherId',
    'paternal_grandfatherId', 'paternal_grandmotherId',
    'maternal_grandfatherId', 'maternal_grandmotherId',
    'spouse_fatherId', 'spouse_motherId'
  ].includes(relationshipType)

  const inferGender = () => {
    if (relationshipType.includes('mother') || relationshipType.includes('mae') ||
        relationshipType.includes('ava') || relationshipType.includes('madrinha') ||
        relationshipType.includes('grandmother')) return 'F'
    return 'M'
  }

  const [formData, setFormData] = useState({
    name: '',
    surname: '',
    gender: inferGender(),
    birthDate: '',
    birthPlace: '',
    fatherId: '',
    motherId: '',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  // Nested quick-add for spouse's parents
  const [showNestedModal, setShowNestedModal] = useState(false)
  const [nestedType, setNestedType] = useState(null)
  const [localPeople, setLocalPeople] = useState(allPeople || [])

  const getTitle = () => {
    const titles = {
      'fatherId': 'Novo Pai',
      'motherId': 'Nova Mãe',
      'paternal_grandfatherId': 'Novo Avô Paterno',
      'paternal_grandmotherId': 'Nova Avó Paterna',
      'maternal_grandfatherId': 'Novo Avô Materno',
      'maternal_grandmotherId': 'Nova Avó Materna',
      'godFatherId': 'Novo Padrinho',
      'godMotherId': 'Nova Madrinha',
      'spouseId': 'Novo Cônjuge',
      'spouse_fatherId': 'Novo Pai do Cônjuge',
      'spouse_motherId': 'Nova Mãe do Cônjuge',
    }
    return titles[relationshipType] || 'Nova Pessoa'
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    let newFormData = {
      ...formData,
      [name]: value
    }

    // Auto-deduzir cônjuge dos pais quando estamos a criar um cônjuge
    if (isSpouse) {
      if (name === 'fatherId' && value) {
        const father = localPeople.find(p => String(p.id) === String(value))
        if (father && father.spouseId && father.spouseId !== '' && !formData.motherId) {
          newFormData.motherId = String(father.spouseId)
        }
      }
      if (name === 'motherId' && value) {
        const mother = localPeople.find(p => String(p.id) === String(value))
        if (mother && mother.spouseId && mother.spouseId !== '' && !formData.fatherId) {
          newFormData.fatherId = String(mother.spouseId)
        }
      }
    }

    setFormData(newFormData)
  }

  const handleOpenNestedAdd = (type) => {
    setNestedType(type)
    setShowNestedModal(true)
  }

  const handleNestedPersonCreated = (newPerson) => {
    const personWithId = {
      ...newPerson,
      id: newPerson.id.toString()
    }
    setLocalPeople(prev => [...prev, personWithId])

    // Map nested type to formData field
    const fieldMap = {
      'spouse_fatherId': 'fatherId',
      'spouse_motherId': 'motherId',
    }
    const field = fieldMap[nestedType] || nestedType
    setFormData(prev => ({
      ...prev,
      [field]: newPerson.id.toString()
    }))

    setShowNestedModal(false)
    setNestedType(null)
  }

  const handleSubmit = async (e) => {
    if (e && e.preventDefault) {
      e.preventDefault()
    }
    setError(null)
    setLoading(true)

    if (!formData.name.trim()) {
      setError('Por favor, insira o nome')
      setLoading(false)
      return
    }

    try {
      const personData = {
        name: formData.name,
        surname: formData.surname || '',
        gender: formData.gender,
        birthDate: (isSpouse || isParentType) ? (formData.birthDate || '') : '',
        birthPlace: (isSpouse || isParentType) ? (formData.birthPlace || '') : '',
        baptismDate: '',
        marriageDate: '',
        marriagePlace: '',
        deathDate: '',
        deathPlace: '',
        deathCause: '',
        notes: `Criado rapidamente como ${getTitle()}`,
        fatherId: isSpouse ? (formData.fatherId || '') : '',
        motherId: isSpouse ? (formData.motherId || '') : '',
        paternal_grandfatherId: '',
        paternal_grandmotherId: '',
        maternal_grandfatherId: '',
        maternal_grandmotherId: '',
        godFatherId: '',
        godMotherId: '',
        spouseId: ''
      }

      const result = await apiService.createPerson(personData)

      if (result && result.id) {
        // For the caller, map spouse_fatherId/spouse_motherId back to the actual type
        const callbackType = relationshipType.startsWith('spouse_')
          ? relationshipType.replace('spouse_', '')
          : relationshipType

        onPersonCreated({
          id: result.id,
          name: formData.name,
          surname: formData.surname,
          gender: formData.gender,
          birthDate: formData.birthDate || '',
          birthPlace: formData.birthPlace || '',
        })

        setFormData({
          name: '',
          surname: '',
          gender: inferGender(),
          birthDate: '',
          birthPlace: '',
          fatherId: '',
          motherId: '',
        })
      } else {
        setError('Erro ao criar pessoa. Tente novamente.')
      }
    } catch (err) {
      console.error('Erro:', err)
      setError('Erro ao criar pessoa: ' + err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={`quick-add-overlay ${nested ? 'nested' : ''}`}>
      <div className={`quick-add-modal ${isSpouse ? 'quick-add-modal-spouse' : ''}`}>
        <div className="quick-add-header">
          <h3><PencilIcon className="icon-inline" /> {getTitle()}</h3>
          <button className="quick-add-close" onClick={onClose}>&times;</button>
        </div>

        {error && (
          <div className="quick-add-error">
            <ExclamationTriangleIcon className="icon-inline" /> {error}
          </div>
        )}

        <div className="quick-add-form">
          {/* Nome e Apelido */}
          <div className="quick-add-group">
            <label htmlFor={`qa-name-${relationshipType}`}>Nome *</label>
            <input
              type="text"
              id={`qa-name-${relationshipType}`}
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="Ex: João"
              autoFocus
              required
            />
          </div>

          <div className="quick-add-group">
            <label htmlFor={`qa-surname-${relationshipType}`}>Apelido</label>
            <input
              type="text"
              id={`qa-surname-${relationshipType}`}
              name="surname"
              value={formData.surname}
              onChange={handleChange}
              placeholder="Ex: Silva"
            />
          </div>

          <div className="quick-add-group">
            <label htmlFor={`qa-gender-${relationshipType}`}>Género</label>
            <select
              id={`qa-gender-${relationshipType}`}
              name="gender"
              value={formData.gender}
              onChange={handleChange}
            >
              <option value="M">Masculino</option>
              <option value="F">Feminino</option>
            </select>
          </div>

          {/* Localidade — shown for parents AND spouse */}
          {(isParentType || isSpouse) && (
            <>
              {isSpouse && (
                <div className="quick-add-group">
                  <label htmlFor={`qa-birthDate-${relationshipType}`}>Data de Nascimento</label>
                  <input
                    type="date"
                    id={`qa-birthDate-${relationshipType}`}
                    name="birthDate"
                    value={formData.birthDate}
                    onChange={handleChange}
                  />
                </div>
              )}

              <div className="quick-add-group">
                <label htmlFor={`qa-birthPlace-${relationshipType}`}>Localidade de Nascimento</label>
                <input
                  type="text"
                  id={`qa-birthPlace-${relationshipType}`}
                  name="birthPlace"
                  value={formData.birthPlace}
                  onChange={handleChange}
                  placeholder="Ex: Barcelos"
                />
              </div>
            </>
          )}

          {/* Spouse-specific: parents of the spouse */}
          {isSpouse && (
            <>
              <div className="quick-add-section-title">Pais do Cônjuge</div>

              <div className="quick-add-row-2">
                <div className="quick-add-group">
                  <label>Pai</label>
                  <div className="input-with-button">
                    <PersonSelect
                      name="fatherId"
                      value={formData.fatherId}
                      onChange={handleChange}
                      people={localPeople}
                      placeholder="-- Selecione --"
                    />
                    <button
                      type="button"
                      className="btn-quick-add"
                      onClick={() => handleOpenNestedAdd('spouse_fatherId')}
                      title="Criar Pai do Cônjuge"
                    >
                      <PlusIcon className="icon-inline" />
                    </button>
                  </div>
                </div>

                <div className="quick-add-group">
                  <label>Mãe</label>
                  <div className="input-with-button">
                    <PersonSelect
                      name="motherId"
                      value={formData.motherId}
                      onChange={handleChange}
                      people={localPeople}
                      placeholder="-- Selecione --"
                    />
                    <button
                      type="button"
                      className="btn-quick-add"
                      onClick={() => handleOpenNestedAdd('spouse_motherId')}
                      title="Criar Mãe do Cônjuge"
                    >
                      <PlusIcon className="icon-inline" />
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          {!isSpouse && !isParentType && (
            <p className="quick-add-info">
              <InformationCircleIcon className="icon-inline" /> Pode completar os dados (data de nascimento, etc) depois ao editar a pessoa.
            </p>
          )}

          {(isParentType && !isSpouse) && (
            <p className="quick-add-info">
              <InformationCircleIcon className="icon-inline" /> Pode completar mais dados depois ao editar a pessoa.
            </p>
          )}

          <div className="quick-add-actions">
            <button
              type="button"
              className="quick-add-btn-cancel"
              onClick={onClose}
              disabled={loading}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="quick-add-btn-submit"
              onClick={handleSubmit}
              disabled={loading}
            >
              {loading
                ? <><ClockIcon className="icon-inline" /> Criando...</>
                : <><CheckCircleIcon className="icon-inline" /> Criar Pessoa</>
              }
            </button>
          </div>
        </div>

        {/* Nested Quick Add Modal for spouse's parents */}
        {showNestedModal && (
          <QuickAddPersonModal
            relationshipType={nestedType}
            onPersonCreated={handleNestedPersonCreated}
            onClose={() => setShowNestedModal(false)}
            allPeople={localPeople}
            nested={true}
          />
        )}
      </div>
    </div>
  )
}
