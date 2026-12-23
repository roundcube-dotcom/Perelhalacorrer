import React, { useState, useEffect } from 'react'
import './App.css'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { useFrontpageConfig } from './hooks/useFrontpageConfig'
import GenealogyTree from './components/GenealogyTree'
import DataManagement from './components/DataManagement'
import AdminPanel from './components/AdminPanel'
import EditPersonModal from './components/EditPersonModal'
import FreguesiaHistory from './components/FreguesiaHistory'
import FreguesiaStories from './components/FreguesiaStories'
import NoteablePeople from './components/NoteablePeople'
import Heritage from './components/Heritage'
import PhotoGallery from './components/PhotoGallery'
import News from './components/News'
import LoginModal from './components/LoginModal'
import BackofficeModal from './components/BackofficeModal'
import { apiService } from './services/apiService'
import {
  ExclamationTriangleIcon,
  TreeIcon,
  ArrowUturnLeftIcon,
  Cog6ToothIcon,
  PencilIcon,
} from './components/Icons'

const NAV_ITEMS = [
  { id: 'home', label: 'Início' },
  { id: 'genealogy', label: 'Genealogia' },
  { id: 'history', label: 'História' },
  { id: 'stories', label: 'Contos' },
  { id: 'notable', label: 'Personalidades' },
  { id: 'heritage', label: 'Património' },
  { id: 'gallery', label: 'Galeria de Fotos' },
  { id: 'news', label: 'Notícias' }
]

function AppContent() {
  const { isAdmin, logout } = useAuth()
  const { config, updateConfig } = useFrontpageConfig()
  const [menuOpen, setMenuOpen] = useState(false)
  const [people, setPeople] = useState([])
  const [relationships, setRelationships] = useState([])
  const getInitialTab = () => {
    const hashStr = window.location.hash.replace('#', '')
    const hash = hashStr.split('?')[0]
    return NAV_ITEMS.find(item => item.id === hash) || hash === 'manage' ? hash : 'home'
  }
  const [activeTab, setActiveTab] = useState(getInitialTab)
  const [selectedPerson, setSelectedPerson] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [showEditModal, setShowEditModal] = useState(false)
  const [personToEdit, setPersonToEdit] = useState(null)
  const [showLoginModal, setShowLoginModal] = useState(false)
  const [showBackoffice, setShowBackoffice] = useState(false)

  useEffect(() => {
    loadData()
  }, [])

  // Handle Browser Back/Forward navigation
  useEffect(() => {
    const handleHashChange = () => {
      const hashStr = window.location.hash.replace('#', '')
      const hash = hashStr.split('?')[0]
      if (NAV_ITEMS.find(item => item.id === hash) || hash === 'manage') {
        setActiveTab(hash)
      } else if (!hash) {
        setActiveTab('home')
      }
    }
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  // Update URL hash when tab changes
  useEffect(() => {
    const hashStr = window.location.hash.replace('#', '')
    const currentHash = hashStr.split('?')[0]
    if (activeTab === 'home') {
      if (currentHash) window.history.pushState(null, null, ' ')
    } else if (currentHash !== activeTab) {
      window.history.pushState(null, null, `#${activeTab}`)
    }
  }, [activeTab])

  const loadData = async () => {
    setLoading(true); setError(null)
    try {
      const [peopleData, relationshipsData] = await Promise.all([
        apiService.getAllPeople(), apiService.getAllRelationships()
      ])
      const transformedPeople = (Array.isArray(peopleData) ? peopleData : []).map(p => ({
        id: p.id?.toString(), name: p.nome, surname: p.apelido, alcunha: p.alcunha || '',
        gender: p.genero || 'M',
        birthDate: p.data_nascimento || '', birthPlace: p.local_nascimento || '',
        baptismDate: p.data_batismo || '',
        marriageDate: p.data_casamento || '', marriagePlace: p.local_casamento || '',
        spouseId: p.conjuge_id?.toString(),
        spouseId_2: p.conjuge_id_2?.toString(),
        marriageDate_2: p.data_casamento_2 || '', marriagePlace_2: p.local_casamento_2 || '',
        spouseId_3: p.conjuge_id_3?.toString(),
        marriageDate_3: p.data_casamento_3 || '', marriagePlace_3: p.local_casamento_3 || '',
        deathDate: p.data_falecimento || '', deathPlace: p.local_falecimento || '',
        deathCause: p.causa_morte || '',
        fatherId: p.pai_id?.toString(), motherId: p.mae_id?.toString(),
        paternal_grandfatherId: p.avo_paterno_id?.toString(),
        paternal_grandmotherId: p.ava_paterna_id?.toString(),
        maternal_grandfatherId: p.avo_materno_id?.toString(),
        maternal_grandmotherId: p.ava_materna_id?.toString(),
        godFatherId: p.padrinho_id?.toString(), godMotherId: p.madrinha_id?.toString(),
        notes: p.notas || '', photo: p.foto || null,
        biography: p.biografia || ''
      }))
      const transformedRelationships = (Array.isArray(relationshipsData) ? relationshipsData : []).map(r => ({
        id: r.id?.toString(), personId: r.pessoa1_id?.toString(),
        relatedId: r.pessoa2_id?.toString(), type: r.tipo || 'spouse'
      }))
      setPeople(transformedPeople); setRelationships(transformedRelationships)

      // Handle deep linking for person
      const hashStr = window.location.hash.replace('#', '')
      const [path, query] = hashStr.split('?')
      if (path === 'genealogy' && query) {
        const params = new URLSearchParams(query)
        const personId = params.get('person')
        if (personId) {
          const personToSelect = transformedPeople.find(p => p.id === personId)
          if (personToSelect) {
            setSelectedPerson(personToSelect)
          }
        }
      }
    } catch (err) {
      console.error('Erro ao carregar dados:', err)
      setError('Erro ao carregar dados. Verifique a conexão com o servidor.')
    } finally { setLoading(false) }
  }

  // --- helpers for automatic relationship propagation ---
  const propagateRelationships = async (personData, createdPersonId) => {
    try {
      // Buscar dados frescos para evitar stale closures
      const [freshPeopleRaw, freshRelsRaw] = await Promise.all([
        apiService.getAllPeople(), apiService.getAllRelationships()
      ])
      const freshPeople = (Array.isArray(freshPeopleRaw) ? freshPeopleRaw : []).map(p => ({
        id: p.id?.toString(), name: p.nome, surname: p.apelido,
        spouseId: p.conjuge_id?.toString(),
        marriageDate: p.data_casamento || '', marriagePlace: p.local_casamento || '',
        fatherId: p.pai_id?.toString(), motherId: p.mae_id?.toString(),
      }))
      const freshRels = (Array.isArray(freshRelsRaw) ? freshRelsRaw : []).map(r => ({
        id: r.id?.toString(), personId: r.pessoa1_id?.toString(),
        relatedId: r.pessoa2_id?.toString(), type: r.tipo || 'spouse'
      }))

      const fId = personData.fatherId || personData.fatherId === 0 ? String(personData.fatherId) : ''
      const mId = personData.motherId || personData.motherId === 0 ? String(personData.motherId) : ''
      const sId = personData.spouseId || personData.spouseId === 0 ? String(personData.spouseId) : ''

      // 1) Auto-marry parents: if both father and mother are set, ensure they are spouses
      if (fId && mId) {
        const existingSpouse = freshRels.find(r =>
          r.type === 'spouse' && (
            (String(r.personId) === fId && String(r.relatedId) === mId) ||
            (String(r.personId) === mId && String(r.relatedId) === fId)
          )
        )
        if (!existingSpouse) {
          try {
            await apiService.createRelationship({
              person1Id: parseInt(fId),
              person2Id: parseInt(mId),
              type: 'spouse'
            })
          } catch (e) { console.warn('Relação cônjuge entre pais já pode existir:', e) }
        }

        // Update father's spouseId → mother (if not already set)
        const father = freshPeople.find(p => String(p.id) === fId)
        if (father && String(father.spouseId || '') !== mId) {
          try {
            await apiService.updatePerson(parseInt(fId), {
              ...father,
              spouseId: mId
            })
          } catch (e) { console.warn('Erro ao atualizar spouseId do pai:', e) }
        }

        // Update mother's spouseId → father (if not already set)
        const mother = freshPeople.find(p => String(p.id) === mId)
        if (mother && String(mother.spouseId || '') !== fId) {
          try {
            await apiService.updatePerson(parseInt(mId), {
              ...mother,
              spouseId: fId
            })
          } catch (e) { console.warn('Erro ao atualizar spouseId da mãe:', e) }
        }
      }

      // 2) Propagate marriage info and spouseId to spouse
      if (sId) {
        const personId = createdPersonId ? String(createdPersonId) : null
        const spouse = freshPeople.find(p => String(p.id) === sId)
        if (spouse) {
          const needsUpdate = (
            (personId && String(spouse.spouseId || '') !== personId) ||
            (personData.marriageDate && !spouse.marriageDate) ||
            (personData.marriagePlace && !spouse.marriagePlace)
          )
          if (needsUpdate) {
            try {
              await apiService.updatePerson(parseInt(sId), {
                ...spouse,
                spouseId: personId || spouse.spouseId || '',
                marriageDate: spouse.marriageDate || personData.marriageDate || '',
                marriagePlace: spouse.marriagePlace || personData.marriagePlace || ''
              })
            } catch (e) { console.warn('Erro ao atualizar cônjuge:', e) }
          }
        }

        // Also create spouse relationship if not existing
        if (personId) {
          const existingSpouseRel = freshRels.find(r =>
            r.type === 'spouse' && (
              (String(r.personId) === personId && String(r.relatedId) === sId) ||
              (String(r.personId) === sId && String(r.relatedId) === personId)
            )
          )
          if (!existingSpouseRel) {
            try {
              await apiService.createRelationship({
                person1Id: parseInt(personId),
                person2Id: parseInt(sId),
                type: 'spouse'
              })
            } catch (e) { console.warn('Relação cônjuge já pode existir:', e) }
          }
        }
      }
    } catch (err) {
      console.error('Erro na propagação automática de relações:', err)
    }
  }

  // --- handlers ---
  const handleAddPerson = async (d) => {
    try {
      const result = await apiService.createPerson(d)
      const newPersonId = result?.id || result?.pessoa_id
      // Propagate relationships automatically
      if (newPersonId) {
        await propagateRelationships(d, newPersonId)
      }
      await loadData()
      return result // Return so PersonForm can use the new person's ID
    } catch(e) { alert('Erro'); console.error(e) }
  }
  const handleDeletePerson = async (id) => { try { await apiService.deletePerson(parseInt(id)); setPeople(people.filter(p=>p.id!==id)); setRelationships(relationships.filter(r=>r.personId!==id&&r.relatedId!==id)); setSelectedPerson(null) } catch(e){ alert('Erro'); console.error(e) } }
  const handleOpenEditPerson = (p) => { setPersonToEdit(p); setShowEditModal(true) }
  const handlePersonUpdated = async (updatedPerson, formData) => {
    // Propagate relationships if formData was passed from EditPersonModal
    if (formData && updatedPerson?.id) {
      await propagateRelationships(formData, updatedPerson.id)
    }
    // Reload all data
    await loadData()
    setShowEditModal(false)
  }
  const handleCloseEditModal = () => { setShowEditModal(false); setPersonToEdit(null) }
  const handleAddRelationship = async (d) => { try { const r = await apiService.createRelationship(d); setRelationships([...relationships,{id:r.id?.toString(),...d}]) } catch(e){ alert('Erro'); console.error(e) } }
  const handleDeleteRelationship = (pId,rId,t) => { setRelationships(relationships.filter(r=>!(r.personId===pId&&r.relatedId===rId&&r.type===t))) }
  const handleExportData = () => { const d={people,relationships,exportDate:new Date().toISOString(),freguesia:'Perelhal'}; const j=JSON.stringify(d,null,2); const b=new Blob([j],{type:'application/json'}); const u=URL.createObjectURL(b); const l=document.createElement('a'); l.href=u; l.download=`genealogia-${new Date().toISOString().split('T')[0]}.json`; l.click() }
  const handleImportData = (d) => { setPeople(d.people||[]); setRelationships(d.relationships||[]) }
  const handleImportExcelData = (p,r) => { setPeople(prev=>[...prev,...p]); setRelationships(prev=>[...prev,...r]) }

  const navigateTo = (tab, clearPerson = false) => { 
    if (clearPerson) setSelectedPerson(null);
    setActiveTab(tab); 
    setMenuOpen(false); 
    window.scrollTo({ top: 0, behavior: 'smooth' }); 
  }
  const isSubpage = activeTab !== 'home'

  const hp = config.highlightPersonality || {}
  const hb = config.highlightBirthday || {}
  const hh = config.highlightHeritage || {}
  const hasHighlights = hp.name || hb.name || hh.title

  return (
    <div className="app">
      {/* ═══ TOP BAR (thin links — hidden on mobile) ═══ */}
      <div className="iea-topbar">
        <div className="iea-topbar-inner">
          {isAdmin && (
            <>
              <button onClick={() => setShowBackoffice(true)}>Backoffice</button>
              <button onClick={() => navigateTo('manage')}>Gestão de Dados</button>
              <button className="iea-topbar-logout" onClick={logout}>Sair</button>
            </>
          )}
          {!isAdmin && (
            <button onClick={() => setShowLoginModal(true)}>Administração</button>
          )}
        </div>
      </div>

      {/* ═══ MAIN NAV ═══ */}
      <nav className="iea-nav">
        <div className="iea-nav-inner">
          <button className="iea-nav-brand" onClick={() => navigateTo('home')}>
            <TreeIcon className="icon-inline" />
            <span>Perelhal</span>
          </button>

          {/* Hamburger toggle (mobile only) */}
          <button
            className="iea-hamburger"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Menu"
          >
            {menuOpen ? '\u2715' : '\u2630'}
          </button>

          {/* Nav pills + right actions — collapse on mobile */}
          <div className={`iea-nav-collapse ${menuOpen ? 'open' : ''}`}>
            <div className="iea-nav-pills">
              {NAV_ITEMS.map(item => (
                <button
                  key={item.id}
                  className={`iea-pill ${activeTab === item.id ? 'active' : ''}`}
                  onClick={() => navigateTo(item.id, item.id === 'genealogy')}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="iea-nav-right">
              {isAdmin && (
                <>
                  <button className="iea-pill-outline" onClick={() => { setShowBackoffice(true); setMenuOpen(false) }}>
                    <PencilIcon className="icon-inline" /> Editar
                  </button>
                  <button className="iea-pill-outline" onClick={() => { navigateTo('manage') }}>
                    <Cog6ToothIcon className="icon-inline" /> Gestão
                  </button>
                </>
              )}
              <button
                className="iea-pill-accent"
                onClick={() => { isAdmin ? logout() : setShowLoginModal(true); setMenuOpen(false) }}
              >
                {isAdmin ? 'Sair' : 'Admin'}
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Overlay to close menu */}
      {menuOpen && <div className="iea-nav-overlay" onClick={() => setMenuOpen(false)} />}

      {error && (
        <div className="error-banner">
          <p><ExclamationTriangleIcon className="icon-inline" /> {error}</p>
          <button onClick={loadData}>Tentar Novamente</button>
        </div>
      )}

      {loading ? (
        <div className="loading-container">
          <div className="loading-spinner" />
          <p>Carregando dados...</p>
        </div>
      ) : (
        <main className="app-main">
          {/* ═══ FRONTPAGE ═══ */}
          {activeTab === 'home' && (
            <div className="iea-frontpage">
              {/* HERO — Title left + text right */}
              <section className="iea-hero">
                <div className="iea-hero-inner">
                  <h1 className="iea-hero-title">{config.heroSubtitle || 'História e Genealogia de Perelhal'}</h1>
                  <div className="iea-hero-desc">
                    <p>{config.heroDescription}</p>
                  </div>
                </div>
              </section>

              {/* BIG IMAGE with rounded corners */}
              <section className="iea-hero-image">
                <div className="iea-hero-image-inner">
                  <div className="iea-big-image">
                    <img src={config.heroImage} alt="Perelhal" />
                    <span className="iea-image-label">{config.heroTitle || 'Perelhal'}</span>
                  </div>
                </div>
              </section>

              {/* TAB ROW (Overview / Tracking / Programmes style) */}
              <div className="iea-tab-row">
                <div className="iea-tab-row-inner">
                  {NAV_ITEMS.filter(i => i.id !== 'home').map((item, idx) => (
                    <button
                      key={item.id}
                      className={`iea-tab ${idx === 0 ? 'active' : ''}`}
                      onClick={() => navigateTo(item.id, item.id === 'genealogy')}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* QUESTION SECTION — big title left + text right */}
              <section className="iea-question">
                <div className="iea-question-inner">
                  <h2 className="iea-question-title">Descubra as raízes de Perelhal</h2>
                  <div className="iea-question-text">
                    <p>Explore a árvore genealógica das famílias de Perelhal, conheça a história da freguesia, leia contos e tradições transmitidos ao longo de gerações, e descubra o rico património cultural que define a nossa identidade.</p>
                    <button className="iea-learn-more" onClick={() => navigateTo('genealogy', true)}>
                      Ver Genealogia
                    </button>
                  </div>
                </div>
              </section>

              {/* 5 SECTION IMAGE CARDS (rounded corners) */}
              <section className="iea-cards">
                <div className="iea-cards-inner">
                  {config.sectionCards?.map((card) => (
                    <div key={card.id} className="iea-card" onClick={() => navigateTo(card.id, card.id === 'genealogy')}>
                      <div className="iea-card-img">
                        <img src={card.image} alt={card.title} loading="lazy" />
                      </div>
                      <p className="iea-card-label">{card.title}</p>
                    </div>
                  ))}
                </div>
              </section>

              {/* HIGHLIGHTS */}
              {hasHighlights && (
                <section className="iea-highlights">
                  <div className="iea-highlights-inner">
                    {hp.name && (
                      <div className="iea-hl-card">
                        {hp.image && <div className="iea-hl-img"><img src={hp.image} alt={hp.name} /></div>}
                        <div className="iea-hl-body">
                          <span className="iea-hl-tag">Personalidade do Mês</span>
                          <h4>{hp.name}</h4>
                          <p>{hp.description}</p>
                        </div>
                      </div>
                    )}
                    {hb.name && (
                      <div className="iea-hl-card">
                        {hb.image && <div className="iea-hl-img"><img src={hb.image} alt={hb.name} /></div>}
                        <div className="iea-hl-body">
                          <span className="iea-hl-tag">Quem Nasceu Neste Dia</span>
                          <h4>{hb.name}</h4>
                          <p>{hb.description}</p>
                        </div>
                      </div>
                    )}
                    {hh.title && (
                      <div className="iea-hl-card">
                        {hh.image && <div className="iea-hl-img"><img src={hh.image} alt={hh.title} /></div>}
                        <div className="iea-hl-body">
                          <span className="iea-hl-tag">Património do Dia</span>
                          <h4>{hh.title}</h4>
                          <p>{hh.description}</p>
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* ═══ SUBPAGES ═══ */}
          {isSubpage && activeTab !== 'manage' && (
            <div className="subpage-back">
              <button className="btn-go-back" onClick={() => navigateTo('home')}>
                <ArrowUturnLeftIcon className="icon-inline" /> Voltar à Página Inicial
              </button>
            </div>
          )}

          <div className="subpage-body">
            {activeTab === 'genealogy' && (
              <GenealogyTree
                people={people} relationships={relationships}
                selectedPerson={selectedPerson} onSelectPerson={setSelectedPerson}
                onDeletePerson={handleDeletePerson} onEditPerson={handleOpenEditPerson}
                onAddPerson={handleAddPerson} onAddRelationship={handleAddRelationship}
                onDeleteRelationship={handleDeleteRelationship}
              />
            )}
            {activeTab === 'history' && <FreguesiaHistory />}
            {activeTab === 'stories' && <FreguesiaStories />}
            {activeTab === 'notable' && (
              <NoteablePeople 
                people={people} 
                onViewInTree={(personId) => {
                  const p = people.find(x => x.id === personId || x.id === personId.toString())
                  if (p) {
                    setSelectedPerson(p)
                    navigateTo('genealogy')
                  }
                }} 
              />
            )}
            {activeTab === 'heritage' && <Heritage />}
            {activeTab === 'gallery' && <PhotoGallery />}
            {activeTab === 'news' && <News />}
          </div>
          {activeTab === 'manage' && (
            <>
              <div className="subpage-back">
                <button className="btn-go-back" onClick={() => navigateTo('home')}>
                  <ArrowUturnLeftIcon className="icon-inline" /> Voltar
                </button>
              </div>
              <div className="subpage-body">
                <DataManagement
                  peopleCount={people.length} relationshipCount={relationships.length}
                  onExport={handleExportData} onImport={handleImportData} onImportExcel={handleImportExcelData}
                  onReloadData={loadData}
                />
                <AdminPanel people={people} onReload={loadData} />
              </div>
            </>
          )}
        </main>
      )}

      <footer className="app-footer">
        <p>© 2026 · Perelhal, Barcelos — Preservando a memória da nossa freguesia</p>
      </footer>

      {showEditModal && personToEdit && (
        <EditPersonModal person={personToEdit} allPeople={people} onPersonUpdated={handlePersonUpdated} onClose={handleCloseEditModal} />
      )}
      {showLoginModal && <LoginModal onClose={() => setShowLoginModal(false)} />}
      {showBackoffice && <BackofficeModal config={config} onSave={updateConfig} onClose={() => setShowBackoffice(false)} />}
    </div>
  )
}

function App() {
  return <AuthProvider><AppContent /></AuthProvider>
}

export default App
