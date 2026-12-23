import React, { useState, useEffect } from 'react'
import '../styles/BackofficeModal.css'
import { XMarkIcon, ArchiveBoxIcon, PencilIcon, ArrowUpTrayIcon } from './Icons'
import { apiService } from '../services/apiService'

export default function BackofficeModal({ config, onSave, onClose }) {
  const [form, setForm] = useState({ ...config })
  const [uploadingPos, setUploadingPos] = useState(null)

  useEffect(() => { setForm({ ...config }) }, [config])

  const set = (key, val) => setForm(prev => ({ ...prev, [key]: val }))

  const setCard = (idx, key, val) => {
    setForm(prev => {
      const cards = [...prev.sectionCards]
      cards[idx] = { ...cards[idx], [key]: val }
      return { ...prev, sectionCards: cards }
    })
  }

  const setHighlight = (section, key, val) => {
    setForm(prev => ({
      ...prev,
      [section]: { ...prev[section], [key]: val }
    }))
  }

  const handleImageUpload = async (e, setUrlCb, positionId) => {
    const file = e.target.files[0]
    if (!file) return
    
    setUploadingPos(positionId)
    try {
      const filename = await apiService.uploadGenericImage(file)
      setUrlCb(`https://www.perelhalhistoria.pt/foto/${filename}`)
    } catch (err) {
      console.error(err)
      alert("Erro ao enviar imagem.")
    } finally {
      setUploadingPos(null)
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    onSave(form)
    onClose()
  }

  return (
    <div className="bo-overlay" onClick={onClose}>
      <div className="bo-modal" onClick={e => e.stopPropagation()}>
        <div className="bo-header">
          <h2><PencilIcon className="icon-inline" /> Backoffice — Gerir Frontpage</h2>
          <button className="bo-close" onClick={onClose}><XMarkIcon className="icon-inline" /></button>
        </div>

        <form onSubmit={handleSubmit} className="bo-form">
          {/* HERO */}
          <fieldset className="bo-section">
            <legend>Banner Principal</legend>
            <label>Imagem do Banner</label>
            <div className="upload-row">
              {form.heroImage && <img src={form.heroImage} alt="Hero" className="bo-img-preview" />}
              <input 
                type="file" 
                accept="image/*" 
                disabled={uploadingPos === 'hero'}
                onChange={e => handleImageUpload(e, url => set('heroImage', url), 'hero')} 
              />
              {uploadingPos === 'hero' && <span className="upload-status">A carregar...</span>}
            </div>
            <div className="bo-row">
              <div>
                <label>Título</label>
                <input value={form.heroTitle} onChange={e => set('heroTitle', e.target.value)} />
              </div>
              <div>
                <label>Subtítulo</label>
                <input value={form.heroSubtitle} onChange={e => set('heroSubtitle', e.target.value)} />
              </div>
            </div>
            <label>Texto Descritivo</label>
            <textarea value={form.heroDescription} onChange={e => set('heroDescription', e.target.value)} rows={3} />
          </fieldset>

          {/* SECTION CARDS */}
          <fieldset className="bo-section">
            <legend>Cartões de Secção (4 imagens)</legend>
            {form.sectionCards?.map((card, idx) => (
              <div key={card.id} className="bo-card-row">
                <span className="bo-card-label">{card.title}</span>
                <div className="upload-row">
                  {card.image && <img src={card.image} alt={card.title} className="bo-img-preview-small" />}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingPos === `card_${idx}`}
                    onChange={e => handleImageUpload(e, url => setCard(idx, 'image', url), `card_${idx}`)}
                  />
                  {uploadingPos === `card_${idx}` && <span className="upload-status">A carregar...</span>}
                </div>
              </div>
            ))}
          </fieldset>

          {/* HIGHLIGHTS */}
          <fieldset className="bo-section">
            <legend>Personalidade do Mês</legend>
            <div className="bo-row">
              <div>
                <label>Nome</label>
                <input value={form.highlightPersonality?.name || ''} onChange={e => setHighlight('highlightPersonality', 'name', e.target.value)} />
              </div>
              <div>
                <label>Imagem de Destaque</label>
                <div className="upload-row">
                  {form.highlightPersonality?.image && <img src={form.highlightPersonality.image} alt="Destaque" className="bo-img-preview-small" />}
                  <input 
                    type="file" 
                    accept="image/*"
                    disabled={uploadingPos === 'hl_person'}
                    onChange={e => handleImageUpload(e, url => setHighlight('highlightPersonality', 'image', url), 'hl_person')} 
                  />
                  {uploadingPos === 'hl_person' && <span className="upload-status">A carregar...</span>}
                </div>
              </div>
            </div>
            <label>Descrição</label>
            <textarea value={form.highlightPersonality?.description || ''} onChange={e => setHighlight('highlightPersonality', 'description', e.target.value)} rows={2} />
          </fieldset>

          <fieldset className="bo-section">
            <legend>Quem Nasceu Neste Dia</legend>
            <div className="bo-row">
              <div>
                <label>Nome</label>
                <input value={form.highlightBirthday?.name || ''} onChange={e => setHighlight('highlightBirthday', 'name', e.target.value)} />
              </div>
              <div>
                <label>Imagem de Destaque</label>
                <div className="upload-row">
                  {form.highlightBirthday?.image && <img src={form.highlightBirthday.image} alt="Destaque" className="bo-img-preview-small" />}
                  <input 
                    type="file" 
                    accept="image/*"
                    disabled={uploadingPos === 'hl_bday'}
                    onChange={e => handleImageUpload(e, url => setHighlight('highlightBirthday', 'image', url), 'hl_bday')} 
                  />
                  {uploadingPos === 'hl_bday' && <span className="upload-status">A carregar...</span>}
                </div>
              </div>
            </div>
            <label>Descrição</label>
            <textarea value={form.highlightBirthday?.description || ''} onChange={e => setHighlight('highlightBirthday', 'description', e.target.value)} rows={2} />
          </fieldset>

          <fieldset className="bo-section">
            <legend>Património do Dia</legend>
            <div className="bo-row">
              <div>
                <label>Título</label>
                <input value={form.highlightHeritage?.title || ''} onChange={e => setHighlight('highlightHeritage', 'title', e.target.value)} />
              </div>
              <div>
                <label>Imagem de Destaque</label>
                <div className="upload-row">
                  {form.highlightHeritage?.image && <img src={form.highlightHeritage.image} alt="Destaque" className="bo-img-preview-small" />}
                  <input 
                    type="file" 
                    accept="image/*"
                    disabled={uploadingPos === 'hl_heritage'}
                    onChange={e => handleImageUpload(e, url => setHighlight('highlightHeritage', 'image', url), 'hl_heritage')} 
                  />
                  {uploadingPos === 'hl_heritage' && <span className="upload-status">A carregar...</span>}
                </div>
              </div>
            </div>
            <label>Descrição</label>
            <textarea value={form.highlightHeritage?.description || ''} onChange={e => setHighlight('highlightHeritage', 'description', e.target.value)} rows={2} />
          </fieldset>

          <div className="bo-actions">
            <button type="button" className="bo-btn-cancel" onClick={onClose}>Cancelar</button>
            <button type="submit" className="bo-btn-save"><ArchiveBoxIcon className="icon-inline" /> Guardar Alterações</button>
          </div>
        </form>
      </div>
    </div>
  )
}
