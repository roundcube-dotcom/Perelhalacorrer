import React, { useState, useMemo } from 'react'
import '../styles/RelationshipForm.css'
import {
  CheckCircleIcon,
  ExclamationTriangleIcon,
  LinkIcon,
  TrashIcon,
  DocumentTextIcon,
  UserGroupIcon,
} from './Icons'

function RelationshipForm({ people, relationships, onAddRelationship, onDeleteRelationship }) {
  const [formData, setFormData] = useState({
    personId: '',
    relatedId: '',
    type: 'parent'
  })

  const [submitted, setSubmitted] = useState(false)

  // Helper to display full name with birth year
  const displayName = (person) => {
    if (!person) return ''
    const parts = [person.name, person.surname].filter(Boolean).join(' ')
    const year = person.birthDate ? ` (nasc. ${new Date(person.birthDate).getFullYear()})` : ''
    return parts + year
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
  }

  const handleSubmit = (e) => {
    e.preventDefault()

    if (!formData.personId || !formData.relatedId) {
      alert('Por favor, selecione ambas as pessoas')
      return
    }

    if (formData.personId === formData.relatedId) {
      alert('Uma pessoa não pode ser relacionada consigo mesma')
      return
    }

    // Verificar se a relação já existe
    const exists = relationships.some(r => 
      r.personId === formData.personId && 
      r.relatedId === formData.relatedId && 
      r.type === formData.type
    )

    if (exists) {
      alert('Esta relação já existe')
      return
    }

    onAddRelationship({
      ...formData,
      id: Date.now().toString()
    })

    setSubmitted(true)
    setFormData({
      personId: '',
      relatedId: '',
      type: 'parent'
    })

    setTimeout(() => setSubmitted(false), 2000)
  }

  const relationshipLabels = {
    parent: 'Pai/Mãe de',
    child: 'Filho/a de',
    spouse: 'Cônjuge de',
    sibling: 'Irmão/ã de'
  }

  // Calcular todas as relações: da tabela + dos campos da pessoa
  const getAllPersonRelationships = (personId) => {
    if (!personId) return []

    const allRels = [...relationships]
    const person = people.find(p => p.id === personId)

    if (!person) return allRels

    // Adicionar relações baseadas nos campos da pessoa
    if (person.spouseId && person.spouseId !== '') {
      const spouseRel = {
        id: `spouse-${personId}`,
        personId: personId,
        relatedId: person.spouseId,
        type: 'spouse',
        isFromField: true // Marca como vindo de um campo
      }
      
      // Verificar se já existe na tabela
      const exists = allRels.some(r =>
        r.personId === person.id && 
        r.relatedId === person.spouseId && 
        r.type === 'spouse'
      )
      
      if (!exists) {
        allRels.push(spouseRel)
      }
    }

    if (person.fatherId && person.fatherId !== '') {
      const fatherRel = {
        id: `father-${personId}`,
        personId: personId,
        relatedId: person.fatherId,
        type: 'parent',
        isFromField: true
      }
      
      const exists = allRels.some(r =>
        r.personId === person.id && 
        r.relatedId === person.fatherId && 
        r.type === 'parent'
      )
      
      if (!exists) {
        allRels.push(fatherRel)
      }
    }

    if (person.motherId && person.motherId !== '') {
      const motherRel = {
        id: `mother-${personId}`,
        personId: personId,
        relatedId: person.motherId,
        type: 'parent',
        isFromField: true
      }
      
      const exists = allRels.some(r =>
        r.personId === person.id && 
        r.relatedId === person.motherId && 
        r.type === 'parent'
      )
      
      if (!exists) {
        allRels.push(motherRel)
      }
    }

    return allRels.filter(r => r.personId === personId)
  }

  const personRelationships = useMemo(() => {
    return getAllPersonRelationships(formData.personId)
  }, [formData.personId, relationships, people])

  return (
    <div className="relationship-form">
      <div className="form-header">
        <h2>Gerenciar Relações Familiares</h2>
        <p>Crie ligações entre membros da família</p>
      </div>

      {submitted && (
        <div className="success-message">
          <CheckCircleIcon className="icon-inline" /> Relação adicionada com sucesso!
        </div>
      )}

      {people.length < 2 && (
        <div className="warning-message">
          <ExclamationTriangleIcon className="icon-inline" /> Precisa de pelo menos 2 pessoas para criar relações. {people.length}/{2}
        </div>
      )}

      {people.length >= 2 && (
        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="personId">Pessoa principal</label>
              <select
                id="personId"
                name="personId"
                value={formData.personId}
                onChange={handleChange}
                required
              >
                <option value="">Selecione uma pessoa...</option>
                {people.map(person => (
                  <option key={person.id} value={person.id}>
                    {displayName(person)}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="type">Tipo de Relação</label>
              <select
                id="type"
                name="type"
                value={formData.type}
                onChange={handleChange}
              >
                <option value="parent">Pai/Mãe</option>
                <option value="child">Filho/a</option>
                <option value="spouse">Cônjuge</option>
                <option value="sibling">Irmão/ã</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="relatedId">Outra pessoa</label>
              <select
                id="relatedId"
                name="relatedId"
                value={formData.relatedId}
                onChange={handleChange}
                required
              >
                <option value="">Selecione uma pessoa...</option>
                {people
                  .filter(p => p.id !== formData.personId)
                  .map(person => (
                    <option key={person.id} value={person.id}>
                      {displayName(person)}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <button type="submit" className="btn-submit">
            <LinkIcon className="icon-inline" /> Adicionar Relação
          </button>
        </form>
      )}

      {formData.personId && (
        <div className="relationships-list">
          <h3><UserGroupIcon className="icon-inline" /> Relações de {displayName(people.find(p => p.id === formData.personId))}</h3>
          
          {personRelationships.length === 0 ? (
            <p className="empty-text">Nenhuma relação registada</p>
          ) : (
            <div className="relationships-items">
              {personRelationships.map((rel) => {
                const relatedPerson = people.find(p => p.id === rel.relatedId)
                return (
                  <div key={rel.id} className="relationship-item">
                    <div className="rel-info">
                      <span className="rel-type">{relationshipLabels[rel.type]}</span>
                      <span className="rel-name">{displayName(relatedPerson)}</span>
                      {rel.isFromField && (
                        <span className="rel-source" title="Definido no formulário da pessoa"><DocumentTextIcon className="icon-inline" /> Formulário</span>
                      )}
                    </div>
                    {!rel.isFromField && (
                      <button
                        className="btn-delete-rel"
                        onClick={() => onDeleteRelationship(rel.personId, rel.relatedId, rel.type)}
                        title="Remover relação"
                      >
                        <TrashIcon className="icon-inline" />
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      <div className="form-info">
        <h3>Tipos de Relações:</h3>
        <ul>
          <li><strong>Pai/Mãe:</strong> Pais biológicos</li>
          <li><strong>Filho/a:</strong> Descendentes diretos</li>
          <li><strong>Cônjuge:</strong> Marido ou esposa</li>
          <li><strong>Irmão/ã:</strong> Irmãos e irmãs</li>
        </ul>
      </div>
    </div>
  )
}

export default RelationshipForm
