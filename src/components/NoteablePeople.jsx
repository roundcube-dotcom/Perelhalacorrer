import React, { useState, useEffect } from 'react'
import { apiService } from '../services/apiService'
import { useAuth } from '../contexts/AuthContext'
import { handleTextareaFormatting, FormattingToolbar } from '../utils/format'
import PersonSelect from './PersonSelect'
import NotablePersonModal from './NotablePersonModal'
import '../styles/NoteablePeople.css'
import {
  StarIcon,
  XMarkIcon,
  PlusIcon,
  PencilIcon,
  TrashIcon,
  ArchiveBoxIcon,
} from './Icons'

export default function NoteablePeople({ people, onViewInTree }) {
  const { isAdmin } = useAuth()
  const [notablePeople, setNotablePeople] = useState([])
  const [loading, setLoading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [uploadingImage, setUploadingImage] = useState(false)
  const [formData, setFormData] = useState({
    personId: '',
    title: '',
    description: '',
    achievements: '',
    image: ''
  })
  const [editingId, setEditingId] = useState(null)
  const [selectedNotable, setSelectedNotable] = useState(null)

  useEffect(() => {
    loadNotablePeople()
  }, [])

  const loadNotablePeople = async () => {
    setLoading(true)
    try {
      const data = await apiService.getNotablePeople()
      // Normalize snake_case keys from DB to camelCase used in frontend
      const normalized = (Array.isArray(data) ? data : []).map(row => ({
        ...row,
        personId: String(row.personId ?? row.person_id ?? '')
      }))
      setNotablePeople(normalized)
    } catch (err) {
      console.error('Erro ao carregar personalidades:', err)
      setNotablePeople([])
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
  }

  const handleImageUpload = async (e) => {
    const files = Array.from(e.target.files)
    if (!files || files.length === 0) return

    setUploadingImage(true)
    try {
      const newUrls = []
      for (const file of files) {
        const filename = await apiService.uploadGenericImage(file)
        newUrls.push(`https://www.perelhalhistoria.pt/foto/${filename}`)
      }
      
      setFormData(prev => {
        const currentUrls = prev.image ? prev.image.split(',').map(u => u.trim()).filter(Boolean) : []
        const combined = [...currentUrls, ...newUrls].join(',')
        return { ...prev, image: combined }
      })
    } catch (err) {
      console.error(err)
      alert("Erro ao enviar imagens.")
    } finally {
      setUploadingImage(false)
      // reset file input
      e.target.value = null
    }
  }

  const removeImage = (indexToRemove) => {
    setFormData(prev => {
      const urls = prev.image ? prev.image.split(',').map(u => u.trim()).filter(Boolean) : []
      urls.splice(indexToRemove, 1)
      return { ...prev, image: urls.join(',') }
    })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!formData.personId) {
      alert('Por favor, selecione uma pessoa da árvore genealógica.')
      return
    }
    if (!formData.title.trim()) {
      alert('Por favor, preencha o Título/Cargo.')
      return
    }
    try {
      if (editingId) {
        await apiService.updateNotablePerson(editingId, formData)
      } else {
        await apiService.createNotablePerson(formData)
      }
      await loadNotablePeople()
      setFormData({ personId: '', title: '', description: '', achievements: '', image: '' })
      setShowForm(false)
      setEditingId(null)
    } catch (err) {
      alert('Erro ao guardar: ' + err.message)
    }
  }

  const handleDelete = async (id) => {
    if (window.confirm('Tem certeza?')) {
      try {
        await apiService.deleteNotablePerson(id)
        await loadNotablePeople()
      } catch (err) {
        alert('Erro ao eliminar: ' + err.message)
      }
    }
  }

  const handleEdit = (notable) => {
    setFormData(notable)
    setEditingId(notable.id)
    setShowForm(true)
  }

  const getPersonData = (personId) => {
    if (!personId) return null
    return people.find(p => String(p.id) === String(personId)) || null
  }

  const getPersonName = (personId) => {
    const person = getPersonData(personId)
    return person ? `${person.name} ${person.surname || ''}` : 'Pessoa desconhecida'
  }

  const selectedPersonPreview = formData.personId ? getPersonData(formData.personId) : null;

  return (
    <div className="notable-people">
      <h2><StarIcon className="icon-inline" /> Personalidades Notáveis</h2>
      
      {isAdmin && (
        <button className="btn-add-notable" onClick={() => setShowForm(!showForm)}>
          {showForm
            ? <><XMarkIcon className="icon-inline" /> Fechar</>
            : <><PlusIcon className="icon-inline" /> Adicionar Personalidade</>
          }
        </button>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="notable-form">
          <div className="form-group">
            <label>1. Pessoa da Árvore Genealógica</label>
            <PersonSelect
              name="personId"
              value={formData.personId}
              onChange={handleChange}
              people={people}
              placeholder="Pesquise o nome da pessoa na árvore..."
            />
            {selectedPersonPreview && (
              <div className="notable-preview-box">
                <div className="notable-preview-content">
                  {selectedPersonPreview.photo && <img src={`https://www.perelhalhistoria.pt/pessoas/${selectedPersonPreview.photo}`} alt="Preview" />}
                  <div>
                    <strong>{selectedPersonPreview.name} {selectedPersonPreview.surname}</strong>
                    <p className="preview-dates">
                      {selectedPersonPreview.birthDate ? selectedPersonPreview.birthDate.split('-')[0] : '?'} - {selectedPersonPreview.deathDate ? selectedPersonPreview.deathDate.split('-')[0] : '?'}
                    </p>
                    {selectedPersonPreview.biography && (
                      <p className="preview-bio">
                        <StarIcon className="icon-inline" style={{color: '#e8643c', marginRight: '4px'}}/> 
                        Biografia Detetada (será importada automaticamente)
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="form-group">
            <label>2. Título/Cargo</label>
            <input
              type="text"
              name="title"
              value={formData.title}
              onChange={handleChange}
              placeholder="Ex: Presidente da Junta, Proprietário de Moinho, etc"
              required
            />
          </div>

          <div className="form-group">
            <label>3. Breve Introdução (Opcional)</label>
            <FormattingToolbar 
              fieldId="description" 
              onFormat={(type) => handleTextareaFormatting('description', type, setFormData)} 
            />
            <textarea
              id="description"
              name="description"
              value={formData.description}
              onChange={handleChange}
              placeholder="Descreva qual foi a importância desta pessoa para a freguesia"
              rows="4"
            />
          </div>

          <div className="form-group">
            <label>4. Principais Realizações (Opcional)</label>
            <FormattingToolbar 
              fieldId="achievements" 
              onFormat={(type) => handleTextareaFormatting('achievements', type, setFormData)} 
            />
            <textarea
              id="achievements"
              name="achievements"
              value={formData.achievements}
              onChange={handleChange}
              placeholder="Principais realizações (separadas por quebras de linha)"
              rows="4"
            />
          </div>

          <div className="form-group">
            <label>5. Galeria de Fotos Adicionais (Opcional)</label>

            {formData.image && (
              <div className="upload-preview-grid">
                {formData.image.split(',').map((url, idx) => {
                  const tUrl = url.trim()
                  if (!tUrl) return null
                  return (
                    <div key={idx} className="upload-preview-item">
                      <img src={tUrl} alt={`Preview ${idx}`} />
                      <button type="button" onClick={() => removeImage(idx)} className="btn-remove-preview">
                        <XMarkIcon className="icon-inline" />
                      </button>
                    </div>
                  )
                })}
              </div>
            )}

            <div className="upload-row">
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={uploadingImage}
                onChange={handleImageUpload}
              />
              {uploadingImage && <span className="upload-status">A carregar {uploadingImage ? 'imagens' : ''}...</span>}
            </div>
          </div>

          <button type="submit" className="btn-submit">
            <ArchiveBoxIcon className="icon-inline" /> {editingId ? 'Atualizar' : 'Guardar'}
          </button>
        </form>
      )}

      {loading ? (
        <p className="loading">Carregando...</p>
      ) : notablePeople.length === 0 ? (
        <p className="empty-state">Nenhuma personalidade adicionada ainda.</p>
      ) : (
        <div className="notable-grid">
          {notablePeople.map(notable => {
            const linkedPerson = getPersonData(notable.personId)
            const personName = linkedPerson ? `${linkedPerson.name} ${linkedPerson.surname || ''}`.trim() : 'Pessoa desconhecida'
            const personPhoto = linkedPerson?.photo ? `https://www.perelhalhistoria.pt/pessoas/${linkedPerson.photo}` : null
            const personBiography = linkedPerson?.biography || ''
            
            const birthYear = linkedPerson?.birthDate ? linkedPerson.birthDate.split('-')[0] : '?'
            const deathYear = linkedPerson?.deathDate ? linkedPerson.deathDate.split('-')[0] : (linkedPerson?.deathDate === '' ? '' : '?')
            const dateString = deathYear === '' ? `n. ${birthYear}` : `${birthYear} - ${deathYear}`

            return (
              <div 
                key={notable.id} 
                className="notable-card summary-card"
                onClick={() => setSelectedNotable(notable)}
              >
                {personPhoto && (
                  <div className="notable-photo">
                    <img src={personPhoto} alt={personName} loading="lazy" />
                  </div>
                )}
                
                <div className="notable-card-content">
                  <div className="notable-header">
                    <h3>{personName}</h3>
                    <div className="notable-meta">
                      <p className="notable-title"><StarIcon className="icon-inline" /> {notable.title}</p>
                      <span className="notable-badge-date">{dateString}</span>
                    </div>
                  </div>

                  {personBiography && (
                    <div className="notable-biography-snippet">
                      <p>{personBiography.length > 140 ? personBiography.substring(0, 140) + '...' : personBiography}</p>
                    </div>
                  )}
                  
                  <div className="notable-card-footer">
                    <span className="read-more-text">Ver Perfil Completo &rarr;</span>
                  </div>
                </div>

                {isAdmin && (
                  <div className="notable-actions-overlay" onClick={e => e.stopPropagation()}>
                    <button onClick={() => handleEdit(notable)} className="btn-edit-icon" title="Editar"><PencilIcon /></button>
                    <button onClick={() => handleDelete(notable.id)} className="btn-delete-icon" title="Eliminar"><TrashIcon /></button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {selectedNotable && (
        <NotablePersonModal
          notableData={selectedNotable}
          personData={getPersonData(selectedNotable.personId)}
          people={people}
          onClose={() => setSelectedNotable(null)}
          onViewInTree={(id) => {
            setSelectedNotable(null)
            onViewInTree(id)
          }}
        />
      )}
    </div>
  )
}
