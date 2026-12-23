import React, { useState, useEffect } from 'react'
import { apiService } from '../services/apiService'
import { useAuth } from '../contexts/AuthContext'
import { formatMarkdown, handleTextareaFormatting, FormattingToolbar } from '../utils/format'
import '../styles/FreguesiaHistory.css'
import {
  BookOpenIcon,
  XMarkIcon,
  PlusIcon,
  PencilIcon,
  TrashIcon,
  ArchiveBoxIcon,
} from './Icons'

export default function FreguesiaHistory() {
  const { isAdmin } = useAuth()
  const [historyItems, setHistoryItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [uploadingImage, setUploadingImage] = useState(false)
  const [formData, setFormData] = useState({
    title: '',
    year: new Date().getFullYear(),
    content: '',
    image: '' // We will store comma-separated URLs here
  })
  const [editingId, setEditingId] = useState(null)
  const [selectedItem, setSelectedItem] = useState(null)

  useEffect(() => {
    loadHistory()
  }, [])

  const loadHistory = async () => {
    setLoading(true)
    try {
      const data = await apiService.getFreguesiaHistory()
      setHistoryItems(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('Erro ao carregar história:', err)
      setHistoryItems([])
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: name === 'year' ? parseInt(value) : value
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
    try {
      if (editingId) {
        await apiService.updateFreguesiaHistory(editingId, formData)
      } else {
        await apiService.createFreguesiaHistory(formData)
      }
      await loadHistory()
      setFormData({ title: '', year: new Date().getFullYear(), content: '', image: '' })
      setShowForm(false)
      setEditingId(null)
    } catch (err) {
      alert('Erro ao guardar: ' + err.message)
    }
  }

  const handleDelete = async (id) => {
    if (window.confirm('Tem certeza?')) {
      try {
        await apiService.deleteFreguesiaHistory(id)
        await loadHistory()
      } catch (err) {
        alert('Erro ao eliminar: ' + err.message)
      }
    }
  }

  const handleEdit = (item) => {
    const unescapedContent = item.content ? item.content.replace(/\\+n/g, '\n') : '';
    setFormData({ ...item, content: unescapedContent })
    setEditingId(item.id)
    setShowForm(true)
  }

  const renderFormattedText = (text, maxLength = null) => {
    return formatMarkdown(text, maxLength);
  }

  return (
    <div className="freguesia-history">
      <h2><BookOpenIcon className="icon-inline" /> História de Perelhal</h2>
      
      {isAdmin && (
        <button className="btn-add-history" onClick={() => setShowForm(!showForm)}>
          {showForm
            ? <><XMarkIcon className="icon-inline" /> Fechar</>
            : <><PlusIcon className="icon-inline" /> Adicionar Período Histórico</>
          }
        </button>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="history-form">
          <div className="form-row">
            <div className="form-group">
              <label>Título</label>
              <input
                type="text"
                name="title"
                value={formData.title}
                onChange={handleChange}
                placeholder="Ex: Fundação da Freguesia"
                required
              />
            </div>
            <div className="form-group">
              <label>Ano</label>
              <input
                type="number"
                name="year"
                value={formData.year}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label>Descrição</label>
            <FormattingToolbar 
              fieldId="content" 
              onFormat={(type) => handleTextareaFormatting('content', type, setFormData)} 
            />
            <textarea
              id="content"
              name="content"
              value={formData.content}
              onChange={handleChange}
              placeholder="Conte-nos sobre este período..."
              rows="6"
              required
            />
          </div>

          <div className="form-group">
            <label>Imagens Fotográficas (pode selecionar várias)</label>
            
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
      ) : historyItems.length === 0 ? (
        <p className="empty-state">Nenhum período histórico adicionado ainda.</p>
      ) : (
        <div className="history-timeline">
          {historyItems.sort((a, b) => b.year - a.year).map(item => (
            <div key={item.id} className="history-event">
              <div className="event-year">{item.year}</div>
              <div className="event-content">
                <h3>{item.title}</h3>
                {item.image && (
                  <div className="event-gallery">
                    {item.image.split(',').map((url, i) => (
                      <img key={i} src={url.trim()} alt={`${item.title} - foto ${i+1}`} className="event-image" loading="lazy" />
                    ))}
                  </div>
                )}
                <p className="history-content-text">
                  {renderFormattedText(item.content, 400)}
                  {item.content && item.content.length > 400 && (
                    <button 
                      className="btn-read-more" 
                      style={{marginLeft: '8px', background: 'none', border: 'none', color: 'var(--primary-color)', cursor: 'pointer', fontWeight: 'bold', textDecoration: 'underline'}} 
                      onClick={() => setSelectedItem(item)}
                    >
                      Ler mais
                    </button>
                  )}
                </p>
                {isAdmin && (
                  <div className="event-actions">
                    <button onClick={() => handleEdit(item)} className="btn-edit"><PencilIcon className="icon-inline" /> Editar</button>
                    <button onClick={() => handleDelete(item.id)} className="btn-delete"><TrashIcon className="icon-inline" /> Eliminar</button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ═══ FULL HISTORY MODAL ═══ */}
      {selectedItem && (
        <div className="story-modal-overlay" onClick={() => setSelectedItem(null)}>
          <div className="story-modal" onClick={e => e.stopPropagation()}>
            <button className="story-modal-close" onClick={() => setSelectedItem(null)}>
              <XMarkIcon className="icon-inline" />
            </button>
            
            <div className="story-modal-content-wrap">
              <div style={{color: 'var(--primary-color)', fontWeight: 'bold', marginBottom: '10px', fontSize: '1.2rem'}}>{selectedItem.year}</div>
              <h2>{selectedItem.title}</h2>
              {selectedItem.image && (
                <div className="event-gallery" style={{marginTop: '20px', marginBottom: '20px'}}>
                  {selectedItem.image.split(',').map((url, i) => (
                    <img key={i} src={url.trim()} alt={`${selectedItem.title} - foto ${i+1}`} style={{maxWidth: '100%', height: 'auto', borderRadius: '8px', marginBottom: '10px'}} loading="lazy" />
                  ))}
                </div>
              )}
              <div className="story-modal-text" style={{lineHeight: 1.6}}>
                {renderFormattedText(selectedItem.content)}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
