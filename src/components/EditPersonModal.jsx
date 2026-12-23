import React, { useState, useEffect } from 'react'
import { apiService } from '../services/apiService'
import QuickAddPersonModal from './QuickAddPersonModal'
import PersonSelect from './PersonSelect' // Added import for PersonSelect
import '../styles/EditPersonModal.css'
import {
  PencilIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  PlusIcon,
  ArchiveBoxIcon,
  ClockIcon,
  FolderIcon,
  CheckIcon,
  FamilyIcon,
  EldersIcon,
  ChurchIcon,
  RingIcon,
  CoffinIcon,
  DocumentTextIcon,
} from './Icons'

export default function EditPersonModal({ person, allPeople, onPersonUpdated, onClose }) {
  const [formData, setFormData] = useState({
    name: '',
    surname: '',
    alcunha: '',
    birthDate: '',
    birthPlace: '',
    baptismDate: '',
    marriageDate: '',
    marriagePlace: '',
    deathDate: '',
    deathPlace: '',
    deathCause: '',
    gender: 'M',
    notes: '',
    fatherId: '',
    motherId: '',
    paternal_grandfatherId: '',
    paternal_grandmotherId: '',
    maternal_grandfatherId: '',
    maternal_grandmotherId: '',
    godFatherId: '',
    godMotherId: '',
    spouseId: '',
    spouseId_2: '',
    marriageDate_2: '',
    marriagePlace_2: '',
    spouseId_3: '',
    marriageDate_3: '',
    marriagePlace_3: '',
    biography: ''
  })

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(false)
  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreview, setPhotoPreview] = useState(null)
  const [existingPhoto, setExistingPhoto] = useState(null)
  
  // Quick Add Modal states
  const [showQuickAddModal, setShowQuickAddModal] = useState(false)
  const [quickAddType, setQuickAddType] = useState(null)
  const [localPeople, setLocalPeople] = useState(allPeople || [])
  
  const [showSpouse2, setShowSpouse2] = useState(false)
  const [showSpouse3, setShowSpouse3] = useState(false)

  // Sincronizar localPeople quando allPeople muda
  useEffect(() => {
    setLocalPeople(allPeople || [])
  }, [allPeople])

  useEffect(() => {
    if (person) {
      setFormData({
        name: person.name || '',
        surname: person.surname || '',
        alcunha: person.alcunha || '',
        birthDate: person.birthDate || '',
        birthPlace: person.birthPlace || '',
        baptismDate: person.baptismDate || '',
        marriageDate: person.marriageDate || '',
        marriagePlace: person.marriagePlace || '',
        deathDate: person.deathDate || '',
        deathPlace: person.deathPlace || '',
        deathCause: person.deathCause || '',
        gender: person.gender || 'M',
        notes: person.notes || '',
        fatherId: person.fatherId || '',
        motherId: person.motherId || '',
        paternal_grandfatherId: person.paternal_grandfatherId || '',
        paternal_grandmotherId: person.paternal_grandmotherId || '',
        maternal_grandfatherId: person.maternal_grandfatherId || '',
        maternal_grandmotherId: person.maternal_grandmotherId || '',
        godFatherId: person.godFatherId || '',
        godMotherId: person.godMotherId || '',
        spouseId: person.spouseId || '',
        spouseId_2: person.spouseId_2 || '',
        marriageDate_2: person.marriageDate_2 || '',
        marriagePlace_2: person.marriagePlace_2 || '',
        spouseId_3: person.spouseId_3 || '',
        marriageDate_3: person.marriageDate_3 || '',
        marriagePlace_3: person.marriagePlace_3 || '',
        biography: person.biography || ''
      })
      if (person.spouseId_2) setShowSpouse2(true)
      if (person.spouseId_3) setShowSpouse3(true)
      // Carregar foto existente
      if (person.photo) {
        setExistingPhoto(`https://www.perelhalhistoria.pt/pessoas/${person.photo}`)
      } else {
        setExistingPhoto(null)
      }
    }
  }, [person])

  // Função auxiliar para deduzir avós baseado no pai/mãe selecionado
  const deduceGrandparents = (parentId, isPaternal) => {
    const updatedData = {}
    
    if (parentId && parentId !== '') {
      const parentPerson = localPeople.find(p => String(p.id) === String(parentId))
      
      if (parentPerson) {
        if (isPaternal) {
          // Deduzir avós paternos do pai selecionado
          if (parentPerson.fatherId && parentPerson.fatherId !== '') {
            updatedData.paternal_grandfatherId = parentPerson.fatherId
          }
          if (parentPerson.motherId && parentPerson.motherId !== '') {
            updatedData.paternal_grandmotherId = parentPerson.motherId
          }
          
          // Se o pai tem cônjuge e não há mãe selecionada, sugerir a mãe automaticamente
          if (!formData.motherId) {
            let deducedSpouse = parentPerson.spouseId
            if (!deducedSpouse) {
              const spouse = localPeople.find(p => String(p.spouseId) === String(parentId) && p.gender === 'F')
              if (spouse) deducedSpouse = spouse.id
            }
            if (!deducedSpouse) {
              const child = localPeople.find(p => String(p.fatherId) === String(parentId) && p.motherId)
              if (child) deducedSpouse = child.motherId
            }
            if (deducedSpouse && deducedSpouse !== '') {
              updatedData.motherId = String(deducedSpouse)
            }
          }
        } else {
          // Deduzir avós maternos da mãe selecionada
          if (parentPerson.fatherId && parentPerson.fatherId !== '') {
            updatedData.maternal_grandfatherId = parentPerson.fatherId
          }
          if (parentPerson.motherId && parentPerson.motherId !== '') {
            updatedData.maternal_grandmotherId = parentPerson.motherId
          }
          
          // Se a mãe tem cônjuge e não há pai selecionado, sugerir o pai automaticamente
          if (!formData.fatherId) {
            let deducedSpouse = parentPerson.spouseId
            if (!deducedSpouse) {
              const spouse = localPeople.find(p => String(p.spouseId) === String(parentId) && p.gender === 'M')
              if (spouse) deducedSpouse = spouse.id
            }
            if (!deducedSpouse) {
              const child = localPeople.find(p => String(p.motherId) === String(parentId) && p.fatherId)
              if (child) deducedSpouse = child.fatherId
            }
            if (deducedSpouse && deducedSpouse !== '') {
              updatedData.fatherId = String(deducedSpouse)
            }
          }
        }
      }
    }
    
    return updatedData
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    let newFormData = {
      ...formData,
      [name]: value
    }

    // Se mudou o pai, deduzir avós paternos e sugerir mãe
    if (name === 'fatherId') {
      const deducedPaternal = deduceGrandparents(value, true)
      newFormData = { ...newFormData, ...deducedPaternal }
      
      // Se mãe foi automaticamente sugerida, também deduzir seus avós
      if (deducedPaternal.motherId) {
        const deducedMaternal = deduceGrandparents(deducedPaternal.motherId, false)
        newFormData = { ...newFormData, ...deducedMaternal }
      }
    }

    // Se mudou a mãe, deduzir avós maternos e sugerir pai
    if (name === 'motherId') {
      const deducedMaternal = deduceGrandparents(value, false)
      newFormData = { ...newFormData, ...deducedMaternal }
      
      // Se pai foi automaticamente sugerido, também deduzir seus avós
      if (deducedMaternal.fatherId) {
        const deducedPaternal = deduceGrandparents(deducedMaternal.fatherId, true)
        newFormData = { ...newFormData, ...deducedPaternal }
      }
    }

    // Função auxiliar para procurar o cônjuge de uma pessoa nos dados locais
    const getSpouseOf = (personId, targetGender) => {
      if (!personId) return null;
      const person = localPeople.find(p => String(p.id) === String(personId));
      if (!person) return null;

      let deducedSpouse = person.spouseId;
      if (!deducedSpouse) {
        const spouse = localPeople.find(p => String(p.spouseId) === String(personId) && p.gender === targetGender);
        if (spouse) deducedSpouse = spouse.id;
      }
      if (!deducedSpouse) {
        if (targetGender === 'F') {
          const child = localPeople.find(p => String(p.fatherId) === String(personId) && p.motherId);
          if (child) deducedSpouse = child.motherId;
        } else {
          const child = localPeople.find(p => String(p.motherId) === String(personId) && p.fatherId);
          if (child) deducedSpouse = child.fatherId;
        }
      }
      return deducedSpouse ? String(deducedSpouse) : null;
    };

    // Lógica para avós: se selecionou um e o outro está vazio, tentar encontrar o cônjuge
    if (name === 'paternal_grandfatherId') {
      if (!newFormData.paternal_grandmotherId && value) {
        const spouseId = getSpouseOf(value, 'F');
        if (spouseId) newFormData.paternal_grandmotherId = spouseId;
      }
    }
    if (name === 'paternal_grandmotherId') {
      if (!newFormData.paternal_grandfatherId && value) {
        const spouseId = getSpouseOf(value, 'M');
        if (spouseId) newFormData.paternal_grandfatherId = spouseId;
      }
    }
    if (name === 'maternal_grandfatherId') {
      if (!newFormData.maternal_grandmotherId && value) {
        const spouseId = getSpouseOf(value, 'F');
        if (spouseId) newFormData.maternal_grandmotherId = spouseId;
      }
    }
    if (name === 'maternal_grandmotherId') {
      if (!newFormData.maternal_grandfatherId && value) {
        const spouseId = getSpouseOf(value, 'M');
        if (spouseId) newFormData.maternal_grandfatherId = spouseId;
      }
    }

    setFormData(newFormData)
  }

  const handlePhotoChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      // Validar tamanho (máx 5MB)
      if (file.size > 5 * 1024 * 1024) {
        alert('A foto deve ter menos de 5 MB')
        return
      }
      // Validar tipo
      if (!file.type.startsWith('image/')) {
        alert('Por favor, selecione uma imagem válida')
        return
      }
      setPhotoFile(file)
      // Criar preview
      const reader = new FileReader()
      reader.onloadend = () => {
        setPhotoPreview(reader.result)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    setSuccess(false)
    setLoading(true)

    if (!formData.name.trim()) {
      setError('Por favor, insira o nome')
      setLoading(false)
      return
    }

    try {
      await apiService.updatePerson(person.id, formData)
      
      // Se houver nova foto, fazer upload
      if (photoFile) {
        try {
          await apiService.uploadPhoto(person.id, photoFile)
          console.log('Foto enviada com sucesso')
        } catch (photoError) {
          console.error('Erro ao enviar foto:', photoError)
          // Não falhar se o upload falhar
        }
      }
      
      setSuccess(true)
      
      // Chamar callback com dados atualizados (inclui formData para propagação)
      onPersonUpdated({
        ...person,
        ...formData
      }, formData)

      // Fechar após sucesso
      setTimeout(() => {
        onClose()
      }, 1000)
    } catch (err) {
      console.error('Erro ao atualizar pessoa:', err)
      setError('Erro ao atualizar pessoa: ' + err.message)
    } finally {
      setLoading(false)
    }
  }

  const renderPersonOptions = () => {
    return (localPeople || [])
      .filter(p => p.id !== person.id)
      .map(p => (
        <option key={p.id} value={p.id}>
          {p.name} {p.surname ? p.surname : ''}
        </option>
      ))
  }

  const handleOpenQuickAdd = (relationshipType) => {
    setQuickAddType(relationshipType)
    setShowQuickAddModal(true)
  }

  const handleQuickAddPersonCreated = (newPerson) => {
    // Adicionar pessoa criada à lista local
    const personWithId = {
      ...newPerson,
      id: newPerson.id.toString()
    }
    
    setLocalPeople(prev => [...prev, personWithId])

    // Selecionar automaticamente a nova pessoa no formulário
    // e aplicar lógica de dedução (avós, cônjuge dos pais)
    const newId = newPerson.id.toString()
    
    setFormData(prev => {
      let updated = { ...prev, [quickAddType]: newId }

      // Se foi criado um pai, deduzir avós paternos e sugerir mãe
      if (quickAddType === 'fatherId') {
        const updatedPeople = [...localPeople, personWithId]
        const father = updatedPeople.find(p => String(p.id) === newId)
        if (father) {
          if (father.fatherId) updated.paternal_grandfatherId = String(father.fatherId)
          if (father.motherId) updated.paternal_grandmotherId = String(father.motherId)
          if (father.spouseId && !prev.motherId) updated.motherId = String(father.spouseId)
        }
      }

      // Se foi criada uma mãe, deduzir avós maternos e sugerir pai
      if (quickAddType === 'motherId') {
        const updatedPeople = [...localPeople, personWithId]
        const mother = updatedPeople.find(p => String(p.id) === newId)
        if (mother) {
          if (mother.fatherId) updated.maternal_grandfatherId = String(mother.fatherId)
          if (mother.motherId) updated.maternal_grandmotherId = String(mother.motherId)
          if (mother.spouseId && !prev.fatherId) updated.fatherId = String(mother.spouseId)
        }
      }

      return updated
    })

    // Fechar modal
    setShowQuickAddModal(false)
    setQuickAddType(null)
  }

  return (
    <div className="edit-person-overlay">
      <div className="edit-person-modal">
        <div className="edit-person-header">
          <h3><PencilIcon className="icon-inline" /> Editar Pessoa</h3>
          <button className="edit-person-close" onClick={onClose}>&times;</button>
        </div>

        {error && (
          <div className="edit-person-error">
            <ExclamationTriangleIcon className="icon-inline" /> {error}
          </div>
        )}

        {success && (
          <div className="edit-person-success">
            <CheckCircleIcon className="icon-inline" /> Pessoa atualizada com sucesso!
          </div>
        )}

        <form onSubmit={handleSubmit} className="edit-person-form">
          {/* SEÇÃO 1: Dados Pessoais Básicos */}
          <div className="form-section">
            <h4>Dados Pessoais</h4>

            {/* Foto */}
            <div className="form-group photo-upload">
              <label>Foto da Pessoa</label>
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="photo-upload-input"
                id="photo-upload-input"
              />
              <label htmlFor="photo-upload-input" className="photo-upload-button">
                {photoFile ? <><CheckIcon className="icon-inline" /> Foto selecionada</> : <><FolderIcon className="icon-inline" /> Clique para fazer upload de uma foto</>}
              </label>
              {(photoPreview || existingPhoto) && (
                <div className="photo-preview">
                  <img src={photoPreview || existingPhoto} alt="Preview" />
                  {photoFile && (
                    <small style={{ display: 'block', marginTop: '0.5rem', color: '#666' }}>
                      {photoFile.name}
                    </small>
                  )}
                </div>
              )}
              {!photoPreview && !existingPhoto && (
                <small>Máximo 5 MB. Formatos: JPG, PNG, etc.</small>
              )}
            </div>

            <div className="form-row-2">
              <div className="form-group">
                <label>Nome *</label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="Nome completo"
                  required
                />
              </div>

              <div className="form-group">
                <label>Apelido</label>
                <input
                  type="text"
                  name="surname"
                  value={formData.surname}
                  onChange={handleChange}
                  placeholder="Apelido"
                />
              </div>
            </div>

            <div className="form-group">
              <label>Alcunha</label>
              <input
                type="text"
                name="alcunha"
                value={formData.alcunha}
                onChange={handleChange}
                placeholder="Alcunha (ex: o Ferreiro)"
              />
            </div>

            <div className="form-row-2">
              <div className="form-group">
                <label>Género</label>
                <select name="gender" value={formData.gender} onChange={handleChange}>
                  <option value="M">Masculino</option>
                  <option value="F">Feminino</option>
                </select>
              </div>

              <div className="form-group">
                <label>Data de Nascimento</label>
                <input
                  type="date"
                  name="birthDate"
                  value={formData.birthDate}
                  onChange={handleChange}
                />
              </div>
            </div>

            <div className="form-group">
              <label>Local de Nascimento</label>
              <input
                type="text"
                name="birthPlace"
                value={formData.birthPlace}
                onChange={handleChange}
                placeholder="Localidade/Freguesia"
              />
            </div>
          </div>

          {/* SEÇÃO 2: Árvore Genealógica - Pais */}
          <div className="form-section">
            <h4><FamilyIcon className="icon-inline" /> Pais</h4>
            <div className="form-row-2">
              <div className="form-group">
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
                    onClick={() => handleOpenQuickAdd('fatherId')}
                    title="Criar novo Pai"
                  >
                    <PlusIcon className="icon-inline" />
                  </button>
                </div>
              </div>

              <div className="form-group">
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
                    onClick={() => handleOpenQuickAdd('motherId')}
                    title="Criar nova Mãe"
                  >
                    <PlusIcon className="icon-inline" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* SEÇÃO 3: Árvore Genealógica - Avós Paternos */}
          <div className="form-section">
            <h4><EldersIcon className="icon-inline" /> Avós Paternos</h4>
            <div className="form-row-2">
              <div className="form-group">
                <label>Avô Paterno</label>
                <div className="input-with-button">
                  <PersonSelect
                    name="paternal_grandfatherId"
                    value={formData.paternal_grandfatherId}
                    onChange={handleChange}
                    people={localPeople}
                    placeholder="-- Selecione --"
                  />
                  <button
                    type="button"
                    className="btn-quick-add"
                    onClick={() => handleOpenQuickAdd('paternal_grandfatherId')}
                    title="Criar novo Avô Paterno"
                  >
                    <PlusIcon className="icon-inline" />
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label>Avó Paterna</label>
                <div className="input-with-button">
                  <PersonSelect
                    name="paternal_grandmotherId"
                    value={formData.paternal_grandmotherId}
                    onChange={handleChange}
                    people={localPeople}
                    placeholder="-- Selecione --"
                  />
                  <button
                    type="button"
                    className="btn-quick-add"
                    onClick={() => handleOpenQuickAdd('paternal_grandmotherId')}
                    title="Criar nova Avó Paterna"
                  >
                    <PlusIcon className="icon-inline" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* SEÇÃO 4: Árvore Genealógica - Avós Maternos */}
          <div className="form-section">
            <h4><EldersIcon className="icon-inline" /> Avós Maternos</h4>
            <div className="form-row-2">
              <div className="form-group">
                <label>Avô Materno</label>
                <div className="input-with-button">
                  <PersonSelect
                    name="maternal_grandfatherId"
                    value={formData.maternal_grandfatherId}
                    onChange={handleChange}
                    people={localPeople}
                    placeholder="-- Selecione --"
                  />
                  <button
                    type="button"
                    className="btn-quick-add"
                    onClick={() => handleOpenQuickAdd('maternal_grandfatherId')}
                    title="Criar novo Avô Materno"
                  >
                    <PlusIcon className="icon-inline" />
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label>Avó Materna</label>
                <div className="input-with-button">
                  <PersonSelect
                    name="maternal_grandmotherId"
                    value={formData.maternal_grandmotherId}
                    onChange={handleChange}
                    people={localPeople}
                    placeholder="-- Selecione --"
                  />
                  <button
                    type="button"
                    className="btn-quick-add"
                    onClick={() => handleOpenQuickAdd('maternal_grandmotherId')}
                    title="Criar nova Avó Materna"
                  >
                    <PlusIcon className="icon-inline" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* SEÇÃO 5: Padrinhos */}
          <div className="form-section">
            <h4><ChurchIcon className="icon-inline" /> Padrinhos</h4>
            <div className="form-row-2">
              <div className="form-group">
                <label>Padrinho</label>
                <div className="input-with-button">
                  <PersonSelect
                    name="godFatherId"
                    value={formData.godFatherId}
                    onChange={handleChange}
                    people={localPeople}
                    placeholder="-- Selecione --"
                  />
                  <button
                    type="button"
                    className="btn-quick-add"
                    onClick={() => handleOpenQuickAdd('godFatherId')}
                    title="Criar novo Padrinho"
                  >
                    <PlusIcon className="icon-inline" />
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label>Madrinha</label>
                <div className="input-with-button">
                  <PersonSelect
                    name="godMotherId"
                    value={formData.godMotherId}
                    onChange={handleChange}
                    people={localPeople}
                    placeholder="-- Selecione --"
                  />
                  <button
                    type="button"
                    className="btn-quick-add"
                    onClick={() => handleOpenQuickAdd('godMotherId')}
                    title="Criar nova Madrinha"
                  >
                    <PlusIcon className="icon-inline" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* SEÇÃO 6: Casamentos */}
          <div className="form-section">
            <h4><RingIcon className="icon-inline" /> Casamentos</h4>
            
            <div className="marriage-block">
              <h5 style={{ margin: '0 0 0.5rem', fontSize: '0.85rem', color: '#64748b' }}>1º Casamento</h5>
              <div className="form-group">
                <label>Cônjuge</label>
                <div className="input-with-button">
                  <PersonSelect
                    name="spouseId"
                    value={formData.spouseId}
                    onChange={handleChange}
                    people={localPeople}
                    placeholder="-- Selecione --"
                  />
                  <button
                    type="button"
                    className="btn-quick-add"
                    onClick={() => handleOpenQuickAdd('spouseId')}
                    title="Criar novo Cônjuge"
                  >
                    <PlusIcon className="icon-inline" />
                  </button>
                </div>
              </div>
              <div className="form-row-2">
                <div className="form-group">
                  <label>Data de Casamento</label>
                  <input type="date" name="marriageDate" value={formData.marriageDate} onChange={handleChange} />
                </div>
                <div className="form-group">
                  <label>Local de Casamento</label>
                  <input type="text" name="marriagePlace" value={formData.marriagePlace} onChange={handleChange} placeholder="Localidade/Freguesia" />
                </div>
              </div>
            </div>

            {(showSpouse2 || formData.spouseId_2) && (
              <div className="marriage-block" style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #e2e8f0' }}>
                <h5 style={{ margin: '0 0 0.5rem', fontSize: '0.85rem', color: '#64748b' }}>2º Casamento</h5>
                <div className="form-group">
                  <label>Cônjuge</label>
                  <div className="input-with-button">
                    <PersonSelect
                      name="spouseId_2"
                      value={formData.spouseId_2}
                      onChange={handleChange}
                      people={localPeople}
                      placeholder="-- Selecione --"
                    />
                    <button type="button" className="btn-quick-add" onClick={() => handleOpenQuickAdd('spouseId_2')} title="Criar novo Cônjuge">
                      <PlusIcon className="icon-inline" />
                    </button>
                  </div>
                </div>
                <div className="form-row-2">
                  <div className="form-group">
                    <label>Data de Casamento</label>
                    <input type="date" name="marriageDate_2" value={formData.marriageDate_2} onChange={handleChange} />
                  </div>
                  <div className="form-group">
                    <label>Local de Casamento</label>
                    <input type="text" name="marriagePlace_2" value={formData.marriagePlace_2} onChange={handleChange} placeholder="Localidade/Freguesia" />
                  </div>
                </div>
              </div>
            )}

            {(showSpouse3 || formData.spouseId_3) && (
              <div className="marriage-block" style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #e2e8f0' }}>
                <h5 style={{ margin: '0 0 0.5rem', fontSize: '0.85rem', color: '#64748b' }}>3º Casamento</h5>
                <div className="form-group">
                  <label>Cônjuge</label>
                  <div className="input-with-button">
                    <PersonSelect
                      name="spouseId_3"
                      value={formData.spouseId_3}
                      onChange={handleChange}
                      people={localPeople}
                      placeholder="-- Selecione --"
                    />
                    <button type="button" className="btn-quick-add" onClick={() => handleOpenQuickAdd('spouseId_3')} title="Criar novo Cônjuge">
                      <PlusIcon className="icon-inline" />
                    </button>
                  </div>
                </div>
                <div className="form-row-2">
                  <div className="form-group">
                    <label>Data de Casamento</label>
                    <input type="date" name="marriageDate_3" value={formData.marriageDate_3} onChange={handleChange} />
                  </div>
                  <div className="form-group">
                    <label>Local de Casamento</label>
                    <input type="text" name="marriagePlace_3" value={formData.marriagePlace_3} onChange={handleChange} placeholder="Localidade/Freguesia" />
                  </div>
                </div>
              </div>
            )}

            {(!showSpouse3 && !formData.spouseId_3) && (
              <button 
                type="button"
                style={{ marginTop: '1rem', background: '#f8fafc', border: '1px dashed #cbd5e1', padding: '0.5rem 1rem', borderRadius: '6px', color: '#64748b', cursor: 'pointer', fontWeight: 500 }}
                onClick={() => {
                  if (!showSpouse2 && !formData.spouseId_2) setShowSpouse2(true)
                  else setShowSpouse3(true)
                }}
              >
                + Adicionar outro Casamento
              </button>
            )}
          </div>

          {/* SEÇÃO 7: Batismo */}
          <div className="form-section">
            <h4><ChurchIcon className="icon-inline" /> Batismo</h4>
            <div className="form-group">
              <label>Data de Batismo</label>
              <input
                type="date"
                name="baptismDate"
                value={formData.baptismDate}
                onChange={handleChange}
              />
            </div>
          </div>

          {/* SEÇÃO 8: Falecimento */}
          <div className="form-section">
            <h4><CoffinIcon className="icon-inline" /> Falecimento</h4>
            <div className="form-row-2">
              <div className="form-group">
                <label>Data de Falecimento</label>
                <input
                  type="date"
                  name="deathDate"
                  value={formData.deathDate}
                  onChange={handleChange}
                />
              </div>

              <div className="form-group">
                <label>Local de Falecimento</label>
                <input
                  type="text"
                  name="deathPlace"
                  value={formData.deathPlace}
                  onChange={handleChange}
                  placeholder="Localidade"
                />
              </div>
            </div>

            <div className="form-group">
              <label>Causa de Morte</label>
              <input
                type="text"
                name="deathCause"
                value={formData.deathCause}
                onChange={handleChange}
                placeholder="Causa de morte"
              />
            </div>
          </div>

          {/* SEÇÃO 9: Notas */}
          <div className="form-section">
            <h4><DocumentTextIcon className="icon-inline" /> Anotações</h4>
            <div className="form-group">
              <label>Notas</label>
              <textarea
                name="notes"
                value={formData.notes}
                onChange={handleChange}
                placeholder="Anotações adicionais..."
                rows={3}
              />
            </div>
            <div className="form-group">
              <label>Biografia</label>
              <textarea
                name="biography"
                value={formData.biography}
                onChange={handleChange}
                placeholder="Breve biografia desta pessoa (aparece na página Personalidades se for adicionada como personalidade notável)..."
                rows={6}
              />
            </div>
          </div>

          {/* Botões de ação */}
          <div className="edit-person-actions">
            <button
              type="button"
              className="btn-cancel"
              onClick={onClose}
              disabled={loading}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn-save"
              disabled={loading}
            >
              {loading
                ? <><ClockIcon className="icon-inline" /> Guardando...</>
                : <><ArchiveBoxIcon className="icon-inline" /> Guardar Alterações</>
              }
            </button>
          </div>
        </form>

        {/* Quick Add Modal */}
        {showQuickAddModal && (
          <QuickAddPersonModal
            relationshipType={quickAddType}
            onPersonCreated={handleQuickAddPersonCreated}
            onClose={() => setShowQuickAddModal(false)}
            allPeople={localPeople}
          />
        )}
      </div>
    </div>
  )
}
