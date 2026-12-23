import React, { useState, useEffect } from 'react'
import { apiService } from '../services/apiService'
import { useAuth } from '../contexts/AuthContext'
import { formatMarkdown, handleTextareaFormatting, FormattingToolbar } from '../utils/format'
import '../styles/Heritage.css'
import {
  XMarkIcon,
  PlusIcon,
  PencilIcon,
  TrashIcon,
  ArchiveBoxIcon,
  BuildingLibraryIcon,
  ShareIcon,
} from './Icons'

export default function Heritage() {
  const { isAdmin } = useAuth()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [uploadingImage, setUploadingImage] = useState(false)
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    location: '',
    category: 'igreja',
    image: ''
  })
  const [editingId, setEditingId] = useState(null)
  const [expandedItems, setExpandedItems] = useState({})
  const [copiedLink, setCopiedLink] = useState(null)

  const toggleExpand = (id) => {
    setExpandedItems(prev => ({ ...prev, [id]: !prev[id] }))
  }

  const categories = [
    { value: 'igreja', label: 'Igreja / Capela' },
    { value: 'ponte', label: 'Ponte' },
    { value: 'monumento', label: 'Monumento' },
    { value: 'fonte', label: 'Fonte / Fontanário' },
    { value: 'moinho', label: 'Moinho' },
    { value: 'casa', label: 'Casa Senhorial' },
    { value: 'outro', label: 'Outro' },
  ]

  useEffect(() => {
    loadItems()
  }, [])

  const loadItems = async () => {
    setLoading(true)
    try {
      const data = await apiService.getHeritage()
      setItems(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('Erro ao carregar património:', err)
      setItems([])
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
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
        await apiService.updateHeritage(editingId, formData)
      } else {
        await apiService.createHeritage(formData)
      }
      await loadItems()
      setFormData({ title: '', description: '', location: '', category: 'igreja', image: '' })
      setShowForm(false)
      setEditingId(null)
    } catch (err) {
      alert('Erro ao guardar: ' + err.message)
    }
  }

  const handleDelete = async (id) => {
    if (window.confirm('Tem certeza que deseja eliminar?')) {
      try {
        await apiService.deleteHeritage(id)
        await loadItems()
      } catch (err) {
        alert('Erro ao eliminar: ' + err.message)
      }
    }
  }

  const handleEdit = (item) => {
    setFormData(item)
    setEditingId(item.id)
    setShowForm(true)
  }

  const getCategoryLabel = (value) => {
    return categories.find(c => c.value === value)?.label || value
  }

  const handleShare = async (e, item) => {
    e.stopPropagation();
    // Use the share.php endpoint for Open Graph preview
    const shareUrl = `https://www.perelhalhistoria.pt/share.php?type=heritage&id=${item.id}`;
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: item.title,
          text: `Conheça este património: ${item.title}`,
          url: shareUrl,
        });
      } catch (err) {
        console.log('Partilha cancelada ou falhou.', err);
      }
    } else {
      // Fallback: copy to clipboard
      try {
        await navigator.clipboard.writeText(shareUrl);
        setCopiedLink(item.id);
        setTimeout(() => setCopiedLink(null), 2000);
      } catch (err) {
        alert("Não foi possível copiar o link.");
      }
    }
  }

  return (
    <div className="heritage-page">
      <div className="heritage-header">
        <h2><BuildingLibraryIcon className="icon-inline" /> Património de Perelhal</h2>
        <p className="heritage-subtitle">Conheça os marcos históricos e culturais da nossa freguesia</p>
      </div>
      
      {isAdmin && (
        <button className="btn-add-heritage" onClick={() => setShowForm(!showForm)}>
          {showForm
            ? <><XMarkIcon className="icon-inline" /> Fechar</>
            : <><PlusIcon className="icon-inline" /> Adicionar Património</>
          }
        </button>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="heritage-form">
          <div className="form-row-2">
            <div className="form-group">
              <label>Título *</label>
              <input
                type="text"
                name="title"
                value={formData.title}
                onChange={handleChange}
                placeholder="Ex: Igreja de São Pedro"
                required
              />
            </div>
            <div className="form-group">
              <label>Categoria</label>
              <select name="category" value={formData.category} onChange={handleChange}>
                {categories.map(cat => (
                  <option key={cat.value} value={cat.value}>{cat.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label>Localização</label>
            <input
              type="text"
              name="location"
              value={formData.location}
              onChange={handleChange}
              placeholder="Ex: Largo da Igreja, Perelhal"
            />
          </div>

          <div className="form-group">
            <label>Descrição *</label>
            <FormattingToolbar 
              fieldId="description" 
              onFormat={(type) => handleTextareaFormatting('description', type, setFormData)} 
            />
            <textarea
              id="description"
              name="description"
              value={formData.description}
              onChange={handleChange}
              placeholder="Descreva este património..."
              rows="5"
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
      ) : items.length === 0 ? (
        <div className="heritage-empty">
          <BuildingLibraryIcon className="empty-icon" />
          <p>Nenhum património adicionado ainda.</p>
          <span>Partilhe os marcos históricos de Perelhal!</span>
        </div>
      ) : (
        <div className="heritage-grid">
          {items.map(item => (
            <div key={item.id} className="heritage-card">
              {item.image && (
                <div className="heritage-card-gallery">
                  {item.image.split(',').map((url, i) => (
                    <img key={i} src={url.trim()} alt={`${item.title} - foto ${i+1}`} loading="lazy" />
                  ))}
                </div>
              )}
              <div className="heritage-card-body">
                <span className="heritage-category-badge">{getCategoryLabel(item.category)}</span>
                <h3>{item.title}</h3>
                {item.location && <p className="heritage-location">📍 {item.location}</p>}
                <p className="heritage-description">
                  {expandedItems[item.id] 
                    ? formatMarkdown(item.description) 
                    : formatMarkdown(item.description, 400)
                  }
                  {item.description && item.description.length > 400 && (
                    <button 
                      type="button" 
                      className="btn-read-more-inline"
                      onClick={() => toggleExpand(item.id)}
                    >
                      {expandedItems[item.id] ? ' Ler menos' : '... Ler mais'}
                    </button>
                  )}
                </p>
                <div className="heritage-footer" style={{ marginTop: '1.25rem', paddingTop: '1.25rem', borderTop: '1px solid var(--border-color)', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <button onClick={(e) => handleShare(e, item)} className="btn-outline" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.45rem 1rem', fontSize: '0.82rem', borderRadius: '24px', border: '1px solid var(--border-color)', background: 'var(--bg-grouped)', color: 'var(--text-dark)', cursor: 'pointer', fontWeight: '600', transition: 'background 0.2s' }}>
                      <ShareIcon className="icon-inline" style={{ width: '1rem', height: '1rem' }} /> Partilhar
                    </button>
                    {copiedLink === item.id && <span style={{ color: 'var(--primary-color)', fontSize: '0.85rem' }}>Link copiado!</span>}
                  </div>
                  {isAdmin && (
                    <div className="heritage-actions" style={{ marginTop: 0, paddingTop: 0, borderTop: 'none' }}>
                      <button onClick={() => handleEdit(item)} className="btn-edit"><PencilIcon className="icon-inline" /> Editar</button>
                      <button onClick={() => handleDelete(item.id)} className="btn-delete"><TrashIcon className="icon-inline" /> Eliminar</button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
