import React, { useState, useEffect } from 'react'
import { apiService } from '../services/apiService'
import { useAuth } from '../contexts/AuthContext'
import { formatMarkdown, handleTextareaFormatting, FormattingToolbar } from '../utils/format'
import '../styles/FreguesiaStories.css'
import {
  BookOpenIcon,
  XMarkIcon,
  PlusIcon,
  PencilIcon,
  TrashIcon,
  ArchiveBoxIcon,
  BuildingLibraryIcon,
  SparklesIcon,
  ChatBubbleBottomCenterTextIcon,
  StarIcon,
  ShareIcon,
  VideoCameraIcon,
  ArrowsPointingOutIcon,
} from './Icons'

export default function FreguesiaStories() {
  const { isAdmin } = useAuth()
  const [stories, setStories] = useState([])
  const [loading, setLoading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [uploadingImage, setUploadingImage] = useState(false)
  const [formData, setFormData] = useState({
    title: '',
    author: '',
    content: '',
    category: 'tradição',
    image: '',
    video_url: ''
  })
  const [editingId, setEditingId] = useState(null)
  const [selectedStory, setSelectedStory] = useState(null)
  const [copiedLink, setCopiedLink] = useState(null)
  const [isolatedVideo, setIsolatedVideo] = useState(null)

  const categories = ['tradição', 'lenda', 'conto popular', 'memória', 'outro']

  // Handle keyboard events (e.g. Escape to close isolated video)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isolatedVideo) {
        setIsolatedVideo(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isolatedVideo])

  // Helper to parse video links (YouTube, Vimeo, MP4/direct)
  const getEmbedVideoInfo = (url) => {
    if (!url || typeof url !== 'string') return null
    const trimmed = url.trim()
    if (!trimmed) return null

    // YouTube regex (watch, embed, shorts, youtu.be)
    const ytMatch = trimmed.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/i)
    if (ytMatch && ytMatch[1]) {
      return { 
        type: 'iframe', 
        src: `https://www.youtube.com/embed/${ytMatch[1]}?rel=0&playsinline=1&enablejsapi=1` 
      }
    }

    // Vimeo regex
    const vimeoMatch = trimmed.match(/(?:vimeo\.com\/|player\.vimeo\.com\/video\/)(\d+)/i)
    if (vimeoMatch && vimeoMatch[1]) {
      return { 
        type: 'iframe', 
        src: `https://player.vimeo.com/video/${vimeoMatch[1]}?title=0&byline=0&portrait=0&badge=0` 
      }
    }

    // Direct MP4/WebM/OGG file extension
    if (/\.(mp4|webm|ogg)($|\?)/i.test(trimmed)) {
      return { type: 'video', src: trimmed }
    }

    // Default iframe fallback for embed URLs
    return { type: 'iframe', src: trimmed }
  }

  const renderVideoPlayer = (url, storyTitle = '', isIsolated = false) => {
    const videoInfo = getEmbedVideoInfo(url)
    if (!videoInfo) return null

    return (
      <div className={`story-video-container ${isIsolated ? 'story-video-container-isolated' : ''}`}>
        {videoInfo.type === 'video' ? (
          <video controls src={videoInfo.src} className="story-video-element" preload="metadata" />
        ) : (
          <iframe
            src={videoInfo.src}
            title={storyTitle || "Vídeo do conto"}
            className="story-video-iframe"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
            allowFullScreen
          />
        )}
        {!isIsolated && (
          <button
            type="button"
            className="btn-isolated-video-trigger"
            onClick={(e) => {
              e.stopPropagation()
              setIsolatedVideo({ url, title: storyTitle })
            }}
            title="Ver vídeo em ecrã isolado"
          >
            <ArrowsPointingOutIcon className="icon-inline" /> Ecrã Isolado
          </button>
        )}
      </div>
    )
  }

  // Sync state with URL on load or when data changes
  useEffect(() => {
    const syncWithUrl = () => {
      const hashStr = window.location.hash.replace('#', '')
      const [path, query] = hashStr.split('?')
      if (path === 'stories') {
        if (query) {
          const params = new URLSearchParams(query)
          const itemId = params.get('item')

          if (itemId && stories.length > 0 && !selectedStory) {
            const item = stories.find(n => String(n.id) === String(itemId))
            if (item) setSelectedStory(item)
          }
        } else {
          if (selectedStory) setSelectedStory(null)
        }
      }
    }
    syncWithUrl()
  }, [stories]) // Intentional omission of selectedStory

  // Handle browser Back/Forward navigation
  useEffect(() => {
    const handlePopState = () => {
      const hashStr = window.location.hash.replace('#', '')
      const [path, query] = hashStr.split('?')
      if (path === 'stories') {
        if (!query) {
          setSelectedStory(null)
        } else {
          const params = new URLSearchParams(query)
          const itemId = params.get('item')
          
          if (!itemId) {
            setSelectedStory(null)
          } else if (stories.length > 0) {
            const item = stories.find(n => String(n.id) === String(itemId))
            if (item) setSelectedStory(item)
          }
        }
      }
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [stories])

  useEffect(() => {
    loadStories()
  }, [])

  const loadStories = async () => {
    setLoading(true)
    try {
      const data = await apiService.getFreguesiaStories()
      setStories(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('Erro ao carregar contos:', err)
      setStories([])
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
    const file = e.target.files[0]
    if (!file) return

    setUploadingImage(true)
    try {
      const filename = await apiService.uploadGenericImage(file)
      setFormData(prev => ({ ...prev, image: `https://www.perelhalhistoria.pt/foto/${filename}` }))
    } catch (err) {
      console.error(err)
      alert("Erro ao enviar imagem.")
    } finally {
      setUploadingImage(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      if (editingId) {
        await apiService.updateFreguesiaStory(editingId, formData)
      } else {
        await apiService.createFreguesiaStory(formData)
      }
      await loadStories()
      setFormData({ title: '', author: '', content: '', category: 'tradição', image: '', video_url: '' })
      setShowForm(false)
      setEditingId(null)
    } catch (err) {
      alert('Erro ao guardar: ' + err.message)
    }
  }

  const handleDelete = async (id) => {
    if (window.confirm('Tem certeza?')) {
      try {
        await apiService.deleteFreguesiaStory(id)
        await loadStories()
      } catch (err) {
        alert('Erro ao eliminar: ' + err.message)
      }
    }
  }

  const handleEdit = (story) => {
    // Un-escape any potential backslashes before putting it back into the textarea
    const unescapedContent = story.content ? story.content.replace(/\\+n/g, '\n') : '';
    setFormData({ ...story, content: unescapedContent, video_url: story.video_url || '' })
    setEditingId(story.id)
    setShowForm(true)
  }

  const getCategoryIcon = (category) => {
    const iconClass = "icon-inline"
    switch (category) {
      case 'tradição': return <BuildingLibraryIcon className={iconClass} />
      case 'lenda': return <StarIcon className={iconClass} />
      case 'conto popular': return <BookOpenIcon className={iconClass} />
      case 'memória': return <ChatBubbleBottomCenterTextIcon className={iconClass} />
      case 'outro': return <SparklesIcon className={iconClass} />
      default: return <BookOpenIcon className={iconClass} />
    }
  }

  const renderFormattedText = (text, maxLength = null) => {
    return formatMarkdown(text, maxLength);
  }

  const handleShare = async (e, story) => {
    e.stopPropagation();
    // Use the share.php endpoint for Open Graph preview
    const shareUrl = `https://www.perelhalhistoria.pt/share.php?type=stories&id=${story.id}`;
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: story.title,
          text: `Leia este conto/tradição: ${story.title}`,
          url: shareUrl,
        });
      } catch (err) {
        console.log('Partilha cancelada ou falhou.', err);
      }
    } else {
      // Fallback: copy to clipboard
      try {
        await navigator.clipboard.writeText(shareUrl);
        setCopiedLink(story.id);
        setTimeout(() => setCopiedLink(null), 2000);
      } catch (err) {
        alert("Não foi possível copiar o link.");
      }
    }
  }

  return (
    <div className="freguesia-stories">
      <h2><BookOpenIcon className="icon-inline" /> Contos e Tradições</h2>
      
      {isAdmin && (
        <button className="btn-add-story" onClick={() => {
          if (showForm) {
            setShowForm(false)
            setEditingId(null)
            setFormData({ title: '', author: '', content: '', category: 'tradição', image: '', video_url: '' })
          } else {
            setShowForm(true)
          }
        }}>
          {showForm
            ? <><XMarkIcon className="icon-inline" /> Fechar</>
            : <><PlusIcon className="icon-inline" /> Adicionar Conto ou Tradição</>
          }
        </button>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="story-form">
          <div className="form-row">
            <div className="form-group">
              <label>Título</label>
              <input
                type="text"
                name="title"
                value={formData.title}
                onChange={handleChange}
                placeholder="Título do conto ou tradição"
                required
              />
            </div>
            <div className="form-group">
              <label>Autor/Narrador</label>
              <input
                type="text"
                name="author"
                value={formData.author}
                onChange={handleChange}
                placeholder="De quem ouviu esta história?"
              />
            </div>
          </div>

          <div className="form-group">
            <label>Categoria</label>
            <select name="category" value={formData.category} onChange={handleChange}>
              {categories.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>História</label>
            <FormattingToolbar 
              fieldId="content" 
              onFormat={(type) => handleTextareaFormatting('content', type, setFormData)} 
            />
            <textarea
              id="content"
              name="content"
              value={formData.content}
              onChange={handleChange}
              placeholder="Conte a história aqui..."
              rows="8"
              required
            />
          </div>

          <div className="form-group">
            <label><VideoCameraIcon className="icon-inline" /> Link do Vídeo (YouTube, Vimeo, MP4) - Opcional</label>
            <input
              type="url"
              name="video_url"
              value={formData.video_url || ''}
              onChange={handleChange}
              placeholder="https://www.youtube.com/watch?v=... ou link de vídeo"
            />
          </div>

          <div className="form-group">
            <label>Imagem de Destaque (opcional)</label>
            <div className="upload-row">
              {formData.image && <img src={formData.image.startsWith('http') ? formData.image : `https://www.perelhalhistoria.pt/foto/${formData.image}`} alt="Destaque" className="story-img-preview-small" />}
              <input
                type="file"
                accept="image/*"
                disabled={uploadingImage}
                onChange={handleImageUpload}
              />
              {uploadingImage && <span className="upload-status">A carregar...</span>}
            </div>
          </div>

          <button type="submit" className="btn-submit">
            <ArchiveBoxIcon className="icon-inline" /> {editingId ? 'Atualizar' : 'Guardar'}
          </button>
        </form>
      )}

      {loading ? (
        <p className="loading">Carregando...</p>
      ) : stories.length === 0 ? (
        <p className="empty-state">Nenhuma história adicionada ainda. Partilhe as tradições de Perelhal!</p>
      ) : (
        <div className="stories-grid">
          {stories.map(story => (
            <div key={story.id} className="story-card">
              <div className="story-card-body-clickable" onClick={() => {
                setSelectedStory(story)
                window.history.pushState(null, null, `#stories?item=${story.id}`)
              }}>
                {story.video_url ? (
                  <div className="story-card-video" onClick={(e) => e.stopPropagation()}>
                    {renderVideoPlayer(story.video_url, story.title)}
                  </div>
                ) : story.image && (
                  <div className="story-card-image">
                    <img src={story.image.startsWith('http') ? story.image : `https://www.perelhalhistoria.pt/foto/${story.image}`} alt={story.title} loading="lazy" />
                  </div>
                )}
                <div className="story-header">
                  <h3>{story.title}</h3>
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <span className="story-category">{getCategoryIcon(story.category)} {story.category}</span>
                    {story.video_url && (
                      <span className="story-video-badge"><VideoCameraIcon className="icon-inline" /> Vídeo</span>
                    )}
                  </div>
                </div>
                {story.author && <p className="story-author">Por: {story.author}</p>}
                <p className="story-content">
                  {renderFormattedText(story.content, 200)}
                  {story.content.length > 200 && (
                    <button className="btn-read-more">Ler mais</button>
                  )}
                </p>
              </div>
              <div className="story-footer" style={{ padding: '0 1.5rem 1.5rem', display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                {copiedLink === story.id && <span style={{ color: 'var(--primary-color)', fontSize: '0.85rem', alignSelf: 'center', marginRight: 'auto' }}>Link copiado!</span>}
                <button onClick={(e) => handleShare(e, story)} className="btn-outline" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.4rem 0.8rem', fontSize: '0.85rem', borderRadius: '4px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#475569', cursor: 'pointer' }}>
                  <ShareIcon className="icon-inline" style={{ width: '1rem', height: '1rem' }} /> Partilhar
                </button>
              </div>
              {isAdmin && (
                <div className="story-actions">
                  <button onClick={() => handleEdit(story)} className="btn-edit"><PencilIcon className="icon-inline" /> Editar</button>
                  <button onClick={() => handleDelete(story.id)} className="btn-delete"><TrashIcon className="icon-inline" /> Eliminar</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ═══ FULL STORY MODAL ═══ */}
      {selectedStory && (
        <div className="story-modal-overlay" onClick={() => {
          setSelectedStory(null)
          window.history.pushState(null, null, '#stories')
        }}>
          <div className="story-modal" onClick={e => e.stopPropagation()}>
            <button className="story-modal-close" onClick={() => {
              setSelectedStory(null)
              window.history.pushState(null, null, '#stories')
            }}>
              <XMarkIcon className="icon-inline" />
            </button>
            
            <div className="story-modal-content-wrap">
              {/* VIDEO RIGHT AT THE TOP OF THE STORY MODAL */}
              {selectedStory.video_url && (
                <div className="story-modal-video-top">
                  {renderVideoPlayer(selectedStory.video_url, selectedStory.title)}
                </div>
              )}
              {selectedStory.image && !selectedStory.video_url && (
                <div className="story-modal-image-top">
                  <img src={selectedStory.image.startsWith('http') ? selectedStory.image : `https://www.perelhalhistoria.pt/foto/${selectedStory.image}`} alt={selectedStory.title} />
                </div>
              )}

              <div className="story-category">
                {getCategoryIcon(selectedStory.category)} {selectedStory.category}
              </div>
              <h2>{selectedStory.title}</h2>
              {selectedStory.author && (
                <p className="story-author">Por: {selectedStory.author}</p>
              )}
              
              <div style={{ marginBottom: '1.5rem' }}>
                <button onClick={(e) => handleShare(e, selectedStory)} className="btn-outline" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.4rem 0.8rem', fontSize: '0.9rem', borderRadius: '4px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#475569', cursor: 'pointer' }}>
                  <ShareIcon className="icon-inline" style={{ width: '1.1rem', height: '1.1rem' }} /> Partilhar
                </button>
                {copiedLink === selectedStory.id && <span style={{ color: 'var(--primary-color)', fontSize: '0.85rem', marginLeft: '1rem' }}>Link copiado!</span>}
              </div>

              <div className="story-modal-text">
                {renderFormattedText(selectedStory.content)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══ ISOLATED VIDEO LIGHTBOX MODAL ═══ */}
      {isolatedVideo && (
        <div className="isolated-video-overlay" onClick={() => setIsolatedVideo(null)}>
          <div className="isolated-video-modal" onClick={e => e.stopPropagation()}>
            <button className="isolated-video-close" onClick={() => setIsolatedVideo(null)} title="Fechar ecrã isolado">
              <XMarkIcon className="icon-inline" /> Fechar
            </button>
            {isolatedVideo.title && <h3 className="isolated-video-title">{isolatedVideo.title}</h3>}
            <div className="isolated-video-wrapper">
              {renderVideoPlayer(isolatedVideo.url, isolatedVideo.title, true)}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

