import React, { useState, useEffect, useRef } from 'react'
import { apiService } from '../services/apiService'
import { useAuth } from '../contexts/AuthContext'
import '../styles/PhotoGallery.css'
import { TrashIcon, PlusIcon, ArrowUpTrayIcon, XMarkIcon } from './Icons'

function PhotoGallery() {
  const [photos, setPhotos] = useState([])
  const [loading, setLoading] = useState(true)
  const { isAdmin } = useAuth()
  const [showAddForm, setShowAddForm] = useState(false)
  const fileInputRef = useRef(null)

  const [formData, setFormData] = useState({
    caption: ''
  })
  const [selectedFile, setSelectedFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [saving, setSaving] = useState(false)
  const [selectedPhoto, setSelectedPhoto] = useState(null)

  useEffect(() => {
    loadPhotos()
  }, [])

  const loadPhotos = async () => {
    try {
      setLoading(true)
      const data = await apiService.getGalleryPhotos()
      setPhotos(data)
    } catch (error) {
      console.error('Erro ao carregar galeria:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleFileChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      setSelectedFile(file)
      
      const reader = new FileReader()
      reader.onloadend = () => {
        setPreview(reader.result)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!selectedFile) {
      alert("Por favor selecione uma imagem para fazer upload.")
      return
    }
    
    setSaving(true)
    try {
      await apiService.uploadGalleryPhoto(selectedFile, formData.caption)
      setFormData({ caption: '' })
      setSelectedFile(null)
      setPreview(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      setShowAddForm(false)
      loadPhotos()
    } catch (error) {
      console.error('Erro ao guardar imagem:', error)
      alert("Erro ao fazer upload da imagem.")
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id, filename) => {
    if (window.confirm('Tem a certeza que deseja eliminar esta foto?')) {
      try {
        await apiService.deleteGalleryPhoto(id)
        loadPhotos()
      } catch (error) {
        console.error('Erro ao eliminar:', error)
      }
    }
  }

  return (
    <div className="photo-gallery-page">
      <div className="gallery-header">
        <h2>Galeria de Fotos</h2>
        <p className="gallery-subtitle">Recordações em imagem que marcam a nossa história.</p>
      </div>

      {isAdmin && !showAddForm && (
        <button className="btn-add-photo" onClick={() => setShowAddForm(true)}>
          <PlusIcon className="icon-inline" /> Adicionar Foto
        </button>
      )}

      {isAdmin && showAddForm && (
        <div className="gallery-form">
          <form onSubmit={handleSubmit}>
            <div className="form-group upload-area">
              <label>Fotografia</label>
              <div 
                className={`upload-box ${preview ? 'has-preview' : ''}`}
                onClick={() => fileInputRef.current && fileInputRef.current.click()}
              >
                {preview ? (
                  <img src={preview} alt="Pré-visualização" className="image-preview" />
                ) : (
                  <div className="upload-placeholder">
                    <ArrowUpTrayIcon className="upload-icon" />
                    <p>Clique para selecionar uma foto do seu computador</p>
                  </div>
                )}
                <input 
                  type="file" 
                  ref={fileInputRef}
                  accept="image/*"
                  onChange={handleFileChange}
                  style={{ display: 'none' }}
                />
              </div>
            </div>
            <div className="form-group">
              <label>Legenda (Opcional)</label>
              <textarea
                value={formData.caption}
                onChange={e => setFormData({ ...formData, caption: e.target.value })}
                placeholder="Descrição da fotografia..."
                rows="3"
              />
            </div>
            
            <div className="form-actions-inline">
              <button type="submit" className="btn-submit" disabled={saving || !selectedFile}>
                {saving ? 'A Guardar...' : 'Fazer Upload'}
              </button>
              <button type="button" className="btn-cancel" onClick={() => {
                setShowAddForm(false)
                setSelectedFile(null)
                setPreview(null)
                setFormData({caption: ''})
              }}>
                Cancelar
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div className="loading">A carregar galeria...</div>
      ) : photos.length === 0 ? (
        <div className="gallery-empty">
          <p>Ainda não existem fotografias na galeria.</p>
        </div>
      ) : (
        <div className="gallery-grid">
          {photos.map(photo => (
            <div key={photo.id} className="gallery-card">
              <div className="gallery-card-image" onClick={() => setSelectedPhoto(photo)}>
                <img src={`https://www.perelhalhistoria.pt/foto/${photo.filename}`} alt={photo.caption || 'Foto'} loading="lazy" />
              </div>
              {photo.caption && (
                <div className="gallery-card-body">
                  <p className="gallery-caption">{photo.caption}</p>
                </div>
              )}
              {isAdmin && (
                <div className="gallery-actions">
                  <button className="btn-delete" onClick={() => handleDelete(photo.id, photo.filename)}>
                    <TrashIcon className="icon-inline" /> Eliminar
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ═══ PHOTO MODAL ═══ */}
      {selectedPhoto && (
        <div className="gallery-modal-overlay" onClick={() => setSelectedPhoto(null)}>
          <div className="gallery-modal" onClick={e => e.stopPropagation()}>
            <button className="gallery-modal-close" onClick={() => setSelectedPhoto(null)}>
              <XMarkIcon className="icon-inline" />
            </button>
            <div className="gallery-modal-img-container">
              <img 
                src={`https://www.perelhalhistoria.pt/foto/${selectedPhoto.filename}`} 
                alt={selectedPhoto.caption || 'Foto'} 
              />
            </div>
            {selectedPhoto.caption && (
              <div className="gallery-modal-caption">
                <p>{selectedPhoto.caption}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default PhotoGallery
