import React, { useState, useEffect } from 'react'
import { apiService } from '../services/apiService'
import DuplicateCheckModal from './DuplicateCheckModal'
import QuickAddPersonModal from './QuickAddPersonModal'
import PersonSelect from './PersonSelect'
import '../styles/PersonForm.css'
import {
  PencilSquareIcon,
  CameraIcon,
  FolderIcon,
  CheckIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  PlusIcon,
  ArchiveBoxIcon,
  CakeIcon,
  ChurchIcon,
  CrossIcon,
  FamilyIcon,
  EldersIcon,
  CoupleIcon,
} from './Icons'

function PersonForm({ onAddPerson, existingPeople }) {
  const [formData, setFormData] = useState({
    name: '',
    surname: '',
    alcunha: '',
    gender: 'M',
    birthDate: '',
    birthPlace: '',
    baptismDate: '',
    marriageDate: '',
    marriagePlace: '',
    deathDate: '',
    deathPlace: '',
    deathCause: '',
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

  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreview, setPhotoPreview] = useState(null)
  const [submitted, setSubmitted] = useState(false)
  const [submittedPerson, setSubmittedPerson] = useState(null)
  const [similarPerson, setSimilarPerson] = useState(null)
  const [showDuplicateModal, setShowDuplicateModal] = useState(false)
  const [pendingFormData, setPendingFormData] = useState(null)
  const [isSearching, setIsSearching] = useState(false)
  
  // Quick Add Modal states
  const [showQuickAddModal, setShowQuickAddModal] = useState(false)
  const [quickAddType, setQuickAddType] = useState(null)
  const [localPeople, setLocalPeople] = useState(existingPeople || [])
  
  // Múltiplos casamentos toggles
  const [showSpouse2, setShowSpouse2] = useState(false)
  const [showSpouse3, setShowSpouse3] = useState(false)

  // Detectar possíveis duplicatas quando nome ou data de nascimento mudam
  useEffect(() => {
    const debounceTimer = setTimeout(() => {
      if (formData.name && formData.name.length > 2) {
        checkForSimilarPeople()
      }
    }, 1000) // Aguardar 1 segundo após o utilizador parar de digitar

    return () => clearTimeout(debounceTimer)
  }, [formData.name, formData.birthDate])

  // Atualizar pessoas locais quando prop muda
  useEffect(() => {
    if (existingPeople && Array.isArray(existingPeople)) {
      setLocalPeople(existingPeople)
    }
  }, [existingPeople])

  const checkForSimilarPeople = async () => {
    if (isSearching) return
    setIsSearching(true)

    try {
      const similar = await apiService.searchSimilarPeople(
        formData.name,
        formData.birthDate
      )

      if (similar && similar.length > 0) {
        // Mostrar a primeira correspondência mais relevante
        setSimilarPerson(similar[0])
      } else {
        setSimilarPerson(null)
      }
    } catch (error) {
      console.error('Erro ao procurar pessoas similares:', error)
      setSimilarPerson(null)
    } finally {
      setIsSearching(false)
    }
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
      [name]: value === '' ? '' : value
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

  const handleUseExistingPerson = (personId) => {
    // Fechar modal e não adicionar nova pessoa
    setShowDuplicateModal(false)
    setSimilarPerson(null)
    setPendingFormData(null)
    
    // Mostrar mensagem de info ao utilizador
    alert(`Pessoa com ID ${personId} já existe na base de dados. Pode editar esta pessoa com os novos dados se necessário.`)
  }

  const handleCreateNewPerson = () => {
    // Fechar modal e continuar com a criação
    setShowDuplicateModal(false)
    setSimilarPerson(null)
    
    if (pendingFormData) {
      submitFormData(pendingFormData)
    }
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

    // Mostrar feedback
    alert(`${newPerson.name} ${newPerson.surname || ''} criado(a) com sucesso! (ID: ${newPerson.id})`)
  }

  const submitFormData = async (dataToSubmit) => {
    try {
      // 1. Adicionar pessoa
      const response = await onAddPerson(dataToSubmit)
      
      // 2. Se houver foto e a pessoa foi criada, fazer upload
      if (photoFile && response && response.id) {
        try {
          await apiService.uploadPhoto(response.id, photoFile)
          console.log('Foto enviada com sucesso')
        } catch (photoError) {
          console.error('Erro ao enviar foto:', photoError)
          // Não falhar a operação se o upload de foto falhar
        }
      }

      // 3. Mostrar mensagem de sucesso
      setSubmittedPerson(dataToSubmit.name)
      setSubmitted(true)
      
      // 4. Resetar formulário
      resetForm()
      
      setTimeout(() => setSubmitted(false), 3000)
    } catch (error) {
      console.error('Erro ao criar pessoa:', error)
      alert('Erro ao adicionar pessoa: ' + error.message)
    }
  }

  const resetForm = () => {
    setFormData({
      name: '',
      surname: '',
      alcunha: '',
      gender: 'M',
      birthDate: '',
      birthPlace: '',
      baptismDate: '',
      marriageDate: '',
      marriagePlace: '',
      deathDate: '',
      deathPlace: '',
      deathCause: '',
      notes: '',
      biography: '',
      fatherId: '',
      motherId: '',
      paternal_grandfatherId: '',
      paternal_grandmotherId: '',
      maternal_grandfatherId: '',
      maternal_grandmotherId: '',
      godFatherId: '',
      godMotherId: '',
      spouseId: ''
    })
    setPhotoFile(null)
    setPhotoPreview(null)
    setSimilarPerson(null)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    
    // Validar apenas o nome (obrigatório)
    if (!formData.name.trim()) {
      alert('Por favor, insira o nome da pessoa')
      return
    }

    // Se encontrou uma pessoa similar, mostrar modal
    if (similarPerson) {
      setPendingFormData(formData)
      setShowDuplicateModal(true)
      return
    }

    // Caso contrário, submeter diretamente
    submitFormData(formData)
  }

  // Função para renderizar opções de pessoas
  const renderPersonOptions = () => {
    return localPeople.map(person => {
      const year = person.birthDate ? ` (nasc. ${new Date(person.birthDate).getFullYear()})` : ''
      return (
        <option key={person.id} value={person.id}>
          {person.name} {person.surname || ''}{year}
        </option>
      )
    })
  }

  return (
    <div className="person-form-container">
      <div className="form-header">
        <h2>Adicionar Nova Pessoa</h2>
        <p>Preencha os dados. Os campos em branco podem ser completados posteriormente.</p>
      </div>

      {submitted && (
        <div className="success-message">
          <CheckCircleIcon className="icon-inline" /> Pessoa "{submittedPerson}" adicionada com sucesso!
          <br />
          <small>Total de pessoas: {existingPeople.length + 1}</small>
        </div>
      )}

      {similarPerson && !showDuplicateModal && (
        <div style={{
          background: '#fff3cd',
          border: '1px solid #ffc107',
          color: '#856404',
          padding: '1rem',
          borderRadius: '6px',
          marginBottom: '1rem'
        }}>
          <strong><ExclamationTriangleIcon className="icon-inline" /> Aviso:</strong> Encontradas pessoas com nome similar. Clique em "Guardar Pessoa" para ver os detalhes.
        </div>
      )}

      <DuplicateCheckModal
        similarPerson={showDuplicateModal ? similarPerson : null}
        formData={formData}
        onUseExisting={handleUseExistingPerson}
        onCreateNew={handleCreateNewPerson}
        onClose={() => {
          setShowDuplicateModal(false)
          setSimilarPerson(null)
          setPendingFormData(null)
        }}
      />

      <form onSubmit={handleSubmit} className="person-form">
        
        {/* SEÇÃO 1: IDENTIFICAÇÃO + FOTO */}
        <div className="form-section">
          <h3><PencilSquareIcon className="icon-inline" /> Identificação</h3>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', alignItems: 'start' }}>
            <div>
              <div className="form-row-2">
                <div className="form-group">
                  <label htmlFor="name">Nome Próprio *</label>
                  <input
                    type="text"
                    id="name"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="Ex: João"
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="surname">Apelido</label>
                  <input
                    type="text"
                    id="surname"
                    name="surname"
                    value={formData.surname}
                    onChange={handleChange}
                    placeholder="Ex: Silva Santos"
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="alcunha">Alcunha</label>
                <input
                  type="text"
                  id="alcunha"
                  name="alcunha"
                  value={formData.alcunha}
                  onChange={handleChange}
                  placeholder="Ex: o Ferreiro"
                />
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label htmlFor="gender">Género</label>
                  <select
                    id="gender"
                    name="gender"
                    value={formData.gender}
                    onChange={handleChange}
                  >
                    <option value="M">Masculino</option>
                    <option value="F">Feminino</option>
                    <option value="">Não especificado</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="notes">Notas</label>
                  <textarea
                    id="notes"
                    name="notes"
                    value={formData.notes}
                    onChange={handleChange}
                    placeholder="Observações gerais..."
                    rows="2"
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="biography">Biografia</label>
                  <textarea
                    id="biography"
                    name="biography"
                    value={formData.biography}
                    onChange={handleChange}
                    placeholder="Breve biografia desta pessoa (aparecerá na página Personalidades se for adicionada como personalidade notável)..."
                    rows="5"
                  />
                </div>
              </div>
            </div>

            {/* Foto */}
            <div className="form-group photo-upload">
              <label htmlFor="photo"><CameraIcon className="icon-inline" /> Foto da Pessoa</label>
              <input
                type="file"
                id="photo"
                accept="image/*"
                onChange={handlePhotoChange}
                className="photo-upload-input"
              />
              <label htmlFor="photo" className="photo-upload-button">
                {photoFile ? <><CheckIcon className="icon-inline" /> Foto selecionada</> : <><FolderIcon className="icon-inline" /> Clique para selecionar foto</>}
              </label>
              {photoPreview && (
                <div className="photo-preview">
                  <img src={photoPreview} alt="Preview" />
                  <small style={{ display: 'block', marginTop: '0.5rem', color: '#666' }}>
                    {photoFile.name}
                  </small>
                </div>
              )}
              <small>Máximo 5 MB. Formatos: JPG, PNG, etc.</small>
            </div>
          </div>
        </div>

        {/* SEÇÃO 2: NASCIMENTO */}
        <div className="form-section">
          <h3><CakeIcon className="icon-inline" /> Nascimento</h3>
          
          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="birthDate">Data de Nascimento</label>
              <input
                type="date"
                id="birthDate"
                name="birthDate"
                value={formData.birthDate}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label htmlFor="birthPlace">Local de Nascimento</label>
              <input
                type="text"
                id="birthPlace"
                name="birthPlace"
                value={formData.birthPlace}
                onChange={handleChange}
                placeholder="Ex: Barcelos"
              />
            </div>
          </div>
        </div>

        {/* SEÇÃO 3: EVENTOS RELIGIOSOS */}
        <div className="form-section">
          <h3><ChurchIcon className="icon-inline" /> Eventos Religiosos</h3>
          
          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="baptismDate">Data do Batismo</label>
              <input
                type="date"
                id="baptismDate"
                name="baptismDate"
                value={formData.baptismDate}
                onChange={handleChange}
              />
            </div>
          </div>
        </div>

        {/* SEÇÃO 4: FALECIMENTO */}
        <div className="form-section">
          <h3><CrossIcon className="icon-inline" /> Falecimento</h3>
          
          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="deathDate">Data de Falecimento</label>
              <input
                type="date"
                id="deathDate"
                name="deathDate"
                value={formData.deathDate}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label htmlFor="deathPlace">Local de Falecimento</label>
              <input
                type="text"
                id="deathPlace"
                name="deathPlace"
                value={formData.deathPlace}
                onChange={handleChange}
                placeholder="Ex: Barcelos"
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="deathCause">Causa de Falecimento</label>
            <textarea
              id="deathCause"
              name="deathCause"
              value={formData.deathCause}
              onChange={handleChange}
              placeholder="Ex: Doença, acidente, etc..."
              rows="2"
            />
          </div>
        </div>

        {/* SEÇÃO 5: ÁRVORE GENEALÓGICA - PAIS */}
        <div className="form-section">
          <h3><FamilyIcon className="icon-inline" /> Pais</h3>
          
          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="fatherId">Pai</label>
              <div className="input-with-button">
                <PersonSelect
                  id="fatherId"
                  name="fatherId"
                  value={formData.fatherId}
                  onChange={handleChange}
                  people={localPeople}
                  placeholder="-- Selecione o Pai --"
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
              <small>Se o pai não está listado, use o botão + para criar</small>
            </div>

            <div className="form-group">
              <label htmlFor="motherId">Mãe</label>
              <div className="input-with-button">
                <PersonSelect
                  id="motherId"
                  name="motherId"
                  value={formData.motherId}
                  onChange={handleChange}
                  people={localPeople}
                  placeholder="-- Selecione a Mãe --"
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
              <small>Se a mãe não está listada, use o botão + para criar</small>
            </div>
          </div>
        </div>

        {/* SEÇÃO 6: ÁRVORE GENEALÓGICA - AVÓS PATERNOS */}
        <div className="form-section">
          <h3><EldersIcon className="icon-inline" /> Avós Paternos</h3>
          
          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="paternal_grandfatherId">Avô Paterno</label>
              <div className="input-with-button">
                <PersonSelect
                  id="paternal_grandfatherId"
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
              <label htmlFor="paternal_grandmotherId">Avó Paterna</label>
              <div className="input-with-button">
                <PersonSelect
                  id="paternal_grandmotherId"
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

        {/* SEÇÃO 7: ÁRVORE GENEALÓGICA - AVÓS MATERNOS */}
        <div className="form-section">
          <h3><EldersIcon className="icon-inline" /> Avós Maternos</h3>
          
          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="maternal_grandfatherId">Avô Materno</label>
              <div className="input-with-button">
                <PersonSelect
                  id="maternal_grandfatherId"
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
              <label htmlFor="maternal_grandmotherId">Avó Materna</label>
              <div className="input-with-button">
                <PersonSelect
                  id="maternal_grandmotherId"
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

        {/* SEÇÃO 8: PADRINHOS */}
        <div className="form-section">
          <h3><ChurchIcon className="icon-inline" /> Padrinhos</h3>
          
          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="godFatherId">Padrinho</label>
              <div className="input-with-button">
                <PersonSelect
                  id="godFatherId"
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
              <label htmlFor="godMotherId">Madrinha</label>
              <div className="input-with-button">
                <PersonSelect
                  id="godMotherId"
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

        {/* SEÇÃO 9: CÔNJUGE */}
        <div className="form-section">
          <h3><CoupleIcon className="icon-inline" /> Casamentos</h3>
          
          <div className="marriage-block">
            <h4>1º Casamento</h4>
            <div className="form-group">
              <label htmlFor="spouseId">Cônjuge</label>
              <div className="input-with-button">
                <PersonSelect
                  id="spouseId"
                  name="spouseId"
                  value={formData.spouseId}
                  onChange={handleChange}
                  people={localPeople}
                  placeholder="-- Selecione o Cônjuge --"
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
                <label htmlFor="marriageDate">Data do Casamento</label>
                <input type="date" id="marriageDate" name="marriageDate" value={formData.marriageDate} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label htmlFor="marriagePlace">Local do Casamento</label>
                <input type="text" id="marriagePlace" name="marriagePlace" value={formData.marriagePlace} onChange={handleChange} placeholder="Ex: Igreja de Barcelos" />
              </div>
            </div>
          </div>

          {(showSpouse2 || formData.spouseId_2) && (
            <div className="marriage-block" style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #e2e8f0' }}>
              <h4>2º Casamento</h4>
              <div className="form-group">
                <label htmlFor="spouseId_2">Cônjuge</label>
                <div className="input-with-button">
                  <PersonSelect
                    id="spouseId_2"
                    name="spouseId_2"
                    value={formData.spouseId_2}
                    onChange={handleChange}
                    people={localPeople}
                    placeholder="-- Selecione o Cônjuge --"
                  />
                  <button type="button" className="btn-quick-add" onClick={() => handleOpenQuickAdd('spouseId_2')} title="Criar novo Cônjuge">
                    <PlusIcon className="icon-inline" />
                  </button>
                </div>
              </div>
              <div className="form-row-2">
                <div className="form-group">
                  <label htmlFor="marriageDate_2">Data do Casamento</label>
                  <input type="date" id="marriageDate_2" name="marriageDate_2" value={formData.marriageDate_2} onChange={handleChange} />
                </div>
                <div className="form-group">
                  <label htmlFor="marriagePlace_2">Local do Casamento</label>
                  <input type="text" id="marriagePlace_2" name="marriagePlace_2" value={formData.marriagePlace_2} onChange={handleChange} placeholder="Ex: Conservatória" />
                </div>
              </div>
            </div>
          )}

          {(showSpouse3 || formData.spouseId_3) && (
            <div className="marriage-block" style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #e2e8f0' }}>
              <h4>3º Casamento</h4>
              <div className="form-group">
                <label htmlFor="spouseId_3">Cônjuge</label>
                <div className="input-with-button">
                  <PersonSelect
                    id="spouseId_3"
                    name="spouseId_3"
                    value={formData.spouseId_3}
                    onChange={handleChange}
                    people={localPeople}
                    placeholder="-- Selecione o Cônjuge --"
                  />
                  <button type="button" className="btn-quick-add" onClick={() => handleOpenQuickAdd('spouseId_3')} title="Criar novo Cônjuge">
                    <PlusIcon className="icon-inline" />
                  </button>
                </div>
              </div>
              <div className="form-row-2">
                <div className="form-group">
                  <label htmlFor="marriageDate_3">Data do Casamento</label>
                  <input type="date" id="marriageDate_3" name="marriageDate_3" value={formData.marriageDate_3} onChange={handleChange} />
                </div>
                <div className="form-group">
                  <label htmlFor="marriagePlace_3">Local do Casamento</label>
                  <input type="text" id="marriagePlace_3" name="marriagePlace_3" value={formData.marriagePlace_3} onChange={handleChange} placeholder="Ex: Conservatória" />
                </div>
              </div>
            </div>
          )}

          {(!showSpouse3 && !formData.spouseId_3) && (
            <button 
              type="button" 
              className="btn-outline-small" 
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

        {/* BOTÃO SUBMIT */}
        <div className="form-actions">
          <button type="submit" className="btn-submit">
            <ArchiveBoxIcon className="icon-inline" /> Guardar Pessoa
          </button>
          <p className="form-info">
            * Campo obrigatório: Nome  
            <br />
            Todos os outros campos são opcionais e podem ser preenchidos depois.
            <br />
            A foto será enviada após a criação da pessoa.
          </p>
        </div>

        {/* Quick Add Modal */}
        {showQuickAddModal && (
          <QuickAddPersonModal
            relationshipType={quickAddType}
            onPersonCreated={handleQuickAddPersonCreated}
            onClose={() => setShowQuickAddModal(false)}
            allPeople={localPeople}
          />
        )}
      </form>
    </div>
  )
}

export default PersonForm
