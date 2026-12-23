import React, { useState, useEffect } from 'react'
import { apiService } from '../services/apiService'
import { useAuth } from '../contexts/AuthContext'
import { formatMarkdown, handleTextareaFormatting, FormattingToolbar } from '../utils/format'
import '../styles/News.css'
import {
  NewspaperIcon,
  PlusIcon,
  PencilIcon,
  TrashIcon,
  ArchiveBoxIcon,
  XMarkIcon,
  ArrowUturnLeftIcon
} from './Icons'

export default function News() {
  const { isAdmin } = useAuth()
  const [categories, setCategories] = useState([])
  const [newsItems, setNewsItems] = useState([])
  const [activeCategory, setActiveCategory] = useState(null)
  
  const [loading, setLoading] = useState(false)
  const [uploadingImage, setUploadingImage] = useState(false)
  
  // Modals
  const [showCatModal, setShowCatModal] = useState(false)
  const [showNewsModal, setShowNewsModal] = useState(false)
  const [readingNews, setReadingNews] = useState(null)

  // Forms
  const [catForm, setCatForm] = useState({ id: null, title: '', image: '' })
  const [newsForm, setNewsForm] = useState({
    id: null,
    category_id: '',
    title: '',
    year: new Date().getFullYear(),
    publication_date: new Date().toISOString().split('T')[0],
    content: ''
  })

  useEffect(() => {
    loadCategories()
  }, [])

  useEffect(() => {
    if (activeCategory) {
      loadNewsItems(activeCategory.id)
    }
  }, [activeCategory])

  // Sync state with URL on load or when data changes
  useEffect(() => {
    const syncWithUrl = () => {
      const hashStr = window.location.hash.replace('#', '')
      const [path, query] = hashStr.split('?')
      if (path === 'news') {
        if (query) {
          const params = new URLSearchParams(query)
          const catId = params.get('category')
          const itemId = params.get('item')

          if (catId && categories.length > 0 && !activeCategory) {
            const cat = categories.find(c => String(c.id) === String(catId))
            if (cat) setActiveCategory(cat)
          }
          if (itemId && newsItems.length > 0 && !readingNews) {
            const item = newsItems.find(n => String(n.id) === String(itemId))
            if (item) setReadingNews(item)
          }
        } else {
          if (activeCategory) setActiveCategory(null)
          if (readingNews) setReadingNews(null)
        }
      }
    }
    syncWithUrl()
  }, [categories, newsItems]) // Intentionally omitting activeCategory and readingNews

  // Handle browser Back/Forward navigation
  useEffect(() => {
    const handlePopState = () => {
      const hashStr = window.location.hash.replace('#', '')
      const [path, query] = hashStr.split('?')
      if (path === 'news') {
        if (!query) {
          setActiveCategory(null)
          setReadingNews(null)
        } else {
          const params = new URLSearchParams(query)
          const catId = params.get('category')
          const itemId = params.get('item')
          
          if (!catId) {
            setActiveCategory(null)
          } else if (categories.length > 0) {
            const cat = categories.find(c => String(c.id) === String(catId))
            if (cat) setActiveCategory(cat)
          }

          if (!itemId) {
            setReadingNews(null)
          } else if (newsItems.length > 0) {
            const item = newsItems.find(n => String(n.id) === String(itemId))
            if (item) setReadingNews(item)
          }
        }
      }
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [categories, newsItems])

  const loadCategories = async () => {
    setLoading(true)
    try {
      const data = await apiService.getNewsCategories()
      setCategories(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error(err)
      setCategories([])
    } finally {
      setLoading(false)
    }
  }

  const loadNewsItems = async (catId) => {
    setLoading(true)
    try {
      const data = await apiService.getNewsItems(catId)
      setNewsItems(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error(err)
      setNewsItems([])
    } finally {
      setLoading(false)
    }
  }

  // --- Category Actions ---
  const handleCatImageUpload = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    setUploadingImage(true)
    try {
      const filename = await apiService.uploadGenericImage(file)
      setCatForm(prev => ({ ...prev, image: `https://www.perelhalhistoria.pt/foto/${filename}` }))
    } catch (err) {
      alert("Erro ao enviar imagem.")
    } finally {
      setUploadingImage(false)
    }
  }

  const saveCategory = async (e) => {
    e.preventDefault()
    try {
      if (catForm.id) {
        await apiService.updateNewsCategory(catForm.id, catForm)
      } else {
        await apiService.createNewsCategory(catForm)
      }
      setShowCatModal(false)
      loadCategories()
    } catch (err) {
      alert("Erro ao guardar categoria: " + err.message)
    }
  }

  const deleteCategory = async (e, id) => {
    e.stopPropagation()
    if (window.confirm("Atenção: Eliminar este separador irá apagar todas as notícias dentro dele! Tem certeza?")) {
      try {
        await apiService.deleteNewsCategory(id)
        loadCategories()
        if (activeCategory?.id === id) setActiveCategory(null)
      } catch (err) {
        alert("Erro ao eliminar categoria: " + err.message)
      }
    }
  }

  const openCatModal = (cat = null) => {
    if (cat) setCatForm(cat)
    else setCatForm({ id: null, title: '', image: '' })
    setShowCatModal(true)
  }

  // --- News Items Actions ---
  const saveNewsItem = async (e) => {
    e.preventDefault()
    try {
      if (newsForm.id) {
        await apiService.updateNewsItem(newsForm.id, newsForm)
      } else {
        await apiService.createNewsItem(newsForm)
      }
      setShowNewsModal(false)
      if (activeCategory) loadNewsItems(activeCategory.id)
    } catch (err) {
      alert("Erro ao guardar notícia: " + err.message)
    }
  }

  const deleteNewsItem = async (id) => {
    if (window.confirm("Eliminar esta notícia?")) {
      try {
        await apiService.deleteNewsItem(id)
        if (activeCategory) loadNewsItems(activeCategory.id)
      } catch (err) {
        alert("Erro ao eliminar notícia: " + err.message)
      }
    }
  }

  const openNewsModal = (item = null) => {
    if (item) {
      // Clean double escaped newlines just in case
      const unescapedContent = item.content ? item.content.replace(/\\+n/g, '\n') : '';
      setNewsForm({ ...item, content: unescapedContent })
    } else {
      setNewsForm({
        id: null,
        category_id: activeCategory ? activeCategory.id : (categories[0]?.id || ''),
        title: '',
        year: new Date().getFullYear(),
        publication_date: new Date().toISOString().split('T')[0],
        content: ''
      })
    }
    setShowNewsModal(true)
  }

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleDateString('pt-PT');
  }

  const renderSummary = (text) => {
    if (!text) return '';
    // Strip markdown chars, and convert double-escaped newlines to spaces
    let plainText = text.replace(/(\*\*|__|\*|_|#)/g, '');
    plainText = plainText.replace(/\\+n/g, ' ');
    if (plainText.length > 180) return plainText.substring(0, 180) + '...';
    return plainText;
  }

  return (
    <div className="news-container">
      <div className="news-header">
        <h2><NewspaperIcon className="icon-inline" /> Notícias</h2>
        {isAdmin && (
          <div className="news-admin-actions">
            <button className="btn-admin btn-manage-cats" onClick={() => openCatModal()}>
              <PlusIcon className="icon-inline" /> Novo Separador
            </button>
            <button className="btn-admin btn-add-news" onClick={() => openNewsModal()}>
              <PlusIcon className="icon-inline" /> Adicionar Notícia
            </button>
          </div>
        )}
      </div>

      {!activeCategory ? (
        // CATEGORIES VIEW
        loading ? <div className="loading-spinner"></div> : (
          categories.length === 0 ? (
            <div className="empty-state">Sem separadores de notícias criados.</div>
          ) : (
            <div className="categories-grid">
              {categories.map(cat => (
                <div key={cat.id} className="category-card" onClick={() => {
                  setActiveCategory(cat)
                  window.history.pushState(null, null, `#news?category=${cat.id}`)
                }}>
                  {cat.image ? (
                    <img src={cat.image} alt={cat.title} className="category-img" />
                  ) : (
                    <div className="category-placeholder">Sem Imagem</div>
                  )}
                  <div className="category-info">
                    <h3 className="category-title">{cat.title}</h3>
                  </div>
                  {isAdmin && (
                    <button className="category-delete-btn" onClick={(e) => deleteCategory(e, cat.id)} title="Eliminar Separador">
                      <TrashIcon className="icon-inline" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )
        )
      ) : (
        // NEWS ITEMS VIEW
        <div>
          <div className="news-breadcrumb">
            <button className="btn-back-cats" onClick={() => {
              setActiveCategory(null)
              window.history.pushState(null, null, '#news')
            }}>
              <ArrowUturnLeftIcon className="icon-inline" /> Voltar aos Separadores
            </button>
          </div>
          
          <h3 style={{ marginBottom: '1.5rem', color: '#475569' }}>
            A ler notícias em: <strong style={{ color: 'var(--primary-color)' }}>{activeCategory.title}</strong>
          </h3>

          {loading ? <div className="loading-spinner"></div> : (
            newsItems.length === 0 ? (
              <div className="empty-state">Sem notícias neste separador.</div>
            ) : (
              <div className="news-grid">
                {newsItems.map(item => (
                  <div key={item.id} className="news-card">
                    <div className="news-card-meta">
                      <span>{formatDate(item.publication_date)}</span>
                      <span className="news-card-year">Ano: {item.year}</span>
                    </div>
                    <h3 className="news-card-title">{item.title}</h3>
                    <div className="news-card-summary">
                      {renderSummary(item.content)}
                    </div>
                    <div className="news-card-footer">
                      <button className="btn-read-more" onClick={() => {
                        setReadingNews(item)
                        window.history.pushState(null, null, `#news?category=${activeCategory.id}&item=${item.id}`)
                      }}>Ler mais</button>
                      {isAdmin && (
                        <div className="news-card-admin">
                          <button className="btn-edit" onClick={() => openNewsModal(item)}><PencilIcon className="icon-inline" /></button>
                          <button className="btn-delete" onClick={() => deleteNewsItem(item.id)}><TrashIcon className="icon-inline" /></button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )
          )}
        </div>
      )}

      {/* --- MODAL: CATEGORY FORM --- */}
      {showCatModal && (
        <div className="news-form-overlay" onClick={() => setShowCatModal(false)}>
          <div className="news-form-modal" onClick={e => e.stopPropagation()}>
            <button className="news-form-close" onClick={() => setShowCatModal(false)}>
              <XMarkIcon className="icon-inline" />
            </button>
            <h2 style={{marginTop: 0}}>{catForm.id ? 'Editar Separador' : 'Novo Separador'}</h2>
            <form onSubmit={saveCategory} className="news-form">
              <div className="form-group">
                <label>Título</label>
                <input required value={catForm.title} onChange={e => setCatForm({...catForm, title: e.target.value})} placeholder="Ex: Desporto" />
              </div>
              <div className="form-group">
                <label>Imagem</label>
                {catForm.image && <img src={catForm.image} alt="Preview" style={{maxHeight: '150px', objectFit: 'cover', borderRadius: '8px', marginBottom: '10px'}} />}
                <input type="file" accept="image/*" disabled={uploadingImage} onChange={handleCatImageUpload} />
                {uploadingImage && <small style={{color: 'var(--primary-color)'}}>A fazer upload...</small>}
              </div>
              <button type="submit" className="btn-submit" style={{marginTop: '1rem'}}>
                <ArchiveBoxIcon className="icon-inline" /> Guardar
              </button>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL: NEWS ITEM FORM --- */}
      {showNewsModal && (
        <div className="news-form-overlay" onClick={() => setShowNewsModal(false)}>
          <div className="news-form-modal" onClick={e => e.stopPropagation()} style={{maxWidth: '800px'}}>
            <button className="news-form-close" onClick={() => setShowNewsModal(false)}>
              <XMarkIcon className="icon-inline" />
            </button>
            <h2 style={{marginTop: 0}}>{newsForm.id ? 'Editar Notícia' : 'Nova Notícia'}</h2>
            <form onSubmit={saveNewsItem} className="news-form">
              <div className="form-group">
                <label>Separador (Categoria)</label>
                <select required value={newsForm.category_id} onChange={e => setNewsForm({...newsForm, category_id: e.target.value})}>
                  <option value="">Selecione um separador</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label>Título da Notícia</label>
                <input required value={newsForm.title} onChange={e => setNewsForm({...newsForm, title: e.target.value})} />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Ano do Evento</label>
                  <input type="number" required value={newsForm.year} onChange={e => setNewsForm({...newsForm, year: parseInt(e.target.value)})} />
                </div>
                <div className="form-group">
                  <label>Data de Publicação</label>
                  <input type="date" required value={newsForm.publication_date} onChange={e => setNewsForm({...newsForm, publication_date: e.target.value})} />
                </div>
              </div>
              <div className="form-group">
                <label>Texto da Notícia</label>
                <FormattingToolbar 
                  fieldId="content" 
                  onFormat={(type) => handleTextareaFormatting('content', type, setNewsForm)} 
                />
                <textarea 
                  id="content"
                  name="content" // Added for consistency
                  required 
                  value={newsForm.content} 
                  onChange={e => setNewsForm({...newsForm, content: e.target.value})}
                  placeholder="Escreva aqui o conteúdo da notícia..."
                />
              </div>
              <button type="submit" className="btn-submit" style={{marginTop: '1rem'}}>
                <ArchiveBoxIcon className="icon-inline" /> Guardar Notícia
              </button>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL: READING NEWS FULL --- */}
      {readingNews && (
        <div className="news-form-overlay" onClick={() => {
          setReadingNews(null)
          window.history.pushState(null, null, `#news?category=${activeCategory ? activeCategory.id : ''}`)
        }}>
          <div className="news-form-modal news-read-modal" onClick={e => e.stopPropagation()}>
            <button className="news-form-close" onClick={() => {
              setReadingNews(null)
              window.history.pushState(null, null, `#news?category=${activeCategory ? activeCategory.id : ''}`)
            }}>
              <XMarkIcon className="icon-inline" />
            </button>
            <div className="news-read-header">
              <h2>{readingNews.title}</h2>
              <div className="news-read-meta">
                <span>Publicado a {formatDate(readingNews.publication_date)}</span>
                <span className="news-card-year" style={{ marginLeft: '1rem' }}>Ano: {readingNews.year}</span>
              </div>
            </div>
            <div className="news-read-content">
              {formatMarkdown(readingNews.content)}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
