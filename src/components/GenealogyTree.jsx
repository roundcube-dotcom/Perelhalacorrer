import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react'
import { useAuth } from '../contexts/AuthContext'
import '../styles/GenealogyTree.css'
import { apiService } from '../services/apiService'
import PersonForm from './PersonForm'
import BirthYearBrowser from './BirthYearBrowser'
import RelationshipForm from './RelationshipForm'
import Statistics from './Statistics'
import {
  PencilIcon,
  TrashIcon,
  PlusIcon,
  LinkIcon,
  HomeIcon,
  ArrowUturnLeftIcon,
  MagnifyingGlassIcon,
  UserGroupIcon,
  CakeIcon,
  RingIcon,
  CrossIcon,
  CalendarDaysIcon,
  MapPinIcon,
  XMarkIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ChurchIcon,
  DocumentTextIcon,
  LandscapeTreeIcon,
  VerticalTreeIcon,
  ChartBarIcon,
} from './Icons'

// ---- Helpers ----------------------------------------------------------------
const fullName = (p) => [p.name, p.surname].filter(Boolean).join(' ')
const fmt = (d) => d ? new Date(d + (d.includes('T') ? '' : 'T12:00:00')).toLocaleDateString('pt-PT') : null
const yearOf = (d) => d ? new Date(d).getFullYear() : null
const calcAgeAtDeath = (birth, death) => {
  if (!birth || !death) return null;
  const b = new Date(birth + (birth.includes('T') ? '' : 'T12:00:00'));
  const d = new Date(death + (death.includes('T') ? '' : 'T12:00:00'));
  if (isNaN(b) || isNaN(d)) return null;
  let age = d.getFullYear() - b.getFullYear();
  const m = d.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && d.getDate() < b.getDate())) {
      age--;
  }
  return age >= 0 ? age : null;
}

// ── Ícones de tipo de facto ─────────────────────────────────────────────────
const TIPO_META = {
  nascimento:  { icon: '🍼', label: 'Nascimento',  color: '#589b67' },
  batismo:     { icon: '✝️', label: 'Batismo',     color: '#8a68a0' },
  casamento:   { icon: '💍', label: 'Casamento',   color: '#8a68a0' },
  obito:       { icon: '✝',  label: 'Óbito',       color: '#8c8b8b' },
  residencia:  { icon: '🏠', label: 'Residência',  color: '#e28437' },
  profissao:   { icon: '⚒',  label: 'Profissão',   color: '#8a68a0' },
  emigracao:   { icon: '✈️', label: 'Emigração',   color: '#e28437' },
  outro:       { icon: '📌', label: 'Outro',       color: '#8c8b8b' },
}

// ── Secção de Factos e Fontes ────────────────────────────────────────────────
function FactsSection({ pessoaId }) {
  const [factos, setFactos]   = useState([])
  const [loading, setLoading] = useState(false)
  const [open, setOpen]       = useState(false)

  useEffect(() => {
    if (!open || !pessoaId) return
    setLoading(true)
    apiService.getFactosByPerson(parseInt(pessoaId))
      .then(data => setFactos(Array.isArray(data) ? data : []))
      .catch(() => setFactos([]))
      .finally(() => setLoading(false))
  }, [open, pessoaId])

  return (
    <div className="facts-section">
      <div
        className="facts-toggle"
        onClick={() => setOpen(o => !o)}
      >
        <span style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
           <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
           Factos & Fontes
        </span>
        <span style={{ color: '#94a3b8' }}>{open ? '▲' : '▼'}</span>
      </div>

      {open && (
        <div className="facts-list">
          {loading && <div className="facts-loading">A carregar…</div>}
          {!loading && factos.length === 0 && (
            <div className="facts-empty">Sem factos registados. (Requer migração da BD)</div>
          )}
          {factos.map(f => {
            const meta = TIPO_META[f.tipo] || TIPO_META.outro
            return (
              <div key={f.id} className="fact-card">
                <div className="fact-icon" style={{ background: meta.color + '22', color: meta.color }}>
                  {meta.icon}
                </div>
                <div className="fact-body">
                  <div className="fact-header">
                    <strong className="fact-tipo">{meta.label}</strong>
                    {f.data_facto && <span className="fact-date">{fmt(f.data_facto)}</span>}
                    {f.data_facto_texto && !f.data_facto && <span className="fact-date">{f.data_facto_texto}</span>}
                  </div>
                  {f.local_facto && <div className="fact-local">📍 {f.local_facto}</div>}
                  {f.descricao    && <div className="fact-desc">{f.descricao}</div>}
                  {f.fontes?.length > 0 && (
                    <div className="fact-fontes">
                      {f.fontes.map(src => (
                        <span key={src.id} className="fact-fonte-tag">
                          📄 {src.titulo}
                          {src.citacao && <em> — {src.citacao}</em>}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ---- SearchBar with autocomplete -------------------------------------------
function SearchBar({ people, onSelectPerson }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [open, setOpen] = useState(false)
  const wrapRef = useRef(null)

  useEffect(() => {
    const handler = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const handleChange = useCallback((e) => {
    const q = e.target.value
    setQuery(q)

    if (q.trim().length < 2) {
      setResults([])
      setOpen(false)
      return
    }

    const normalizeText = (text) => text ? text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase() : "";
    const terms = normalizeText(q).split(/\s+/).filter(Boolean)
    const matched = people.filter(p => {
      const hay = normalizeText([p.name, p.surname, p.alcunha].filter(Boolean).join(' '))
      return terms.every(t => hay.includes(t))
    }).slice(0, 12)

    setResults(matched)
    setOpen(matched.length > 0)
  }, [people])

  const pick = (person) => {
    setQuery('')
    setResults([])
    setOpen(false)
    onSelectPerson(person)
  }

  return (
    <div className="genea-search-wrapper" ref={wrapRef}>
      <div className="genea-search-bar">
        <MagnifyingGlassIcon className="genea-search-icon" />
        <input
          type="text"
          placeholder="Pesquisar por nome ou apelido…"
          value={query}
          onChange={handleChange}
          onFocus={() => results.length > 0 && setOpen(true)}
          className="genea-search-input"
          autoComplete="off"
        />
      </div>

      {open && (
        <ul className="genea-search-results">
          {results.map(p => {
            const details = [];
            if (p.spouseId) {
              const sp = people.find(x => String(x.id) === String(p.spouseId));
              if (sp) details.push(`Cônjuge: ${fullName(sp)}`);
            }
            if (p.fatherId || p.motherId) {
              const parents = [];
              if (p.fatherId) {
                const fa = people.find(x => String(x.id) === String(p.fatherId));
                if (fa) parents.push(fullName(fa));
              }
              if (p.motherId) {
                const mo = people.find(x => String(x.id) === String(p.motherId));
                if (mo) parents.push(fullName(mo));
              }
              if (parents.length) details.push(`Pais: ${parents.join(' e ')}`);
            }

            return (
              <li key={p.id} className="genea-search-item" onClick={() => pick(p)}>
                <div className={'genea-search-avatar gender-' + (p.gender === 'F' ? 'f' : 'm')}>
                  {p.photo
                    ? <img src={`https://www.perelhalhistoria.pt/pessoas/${p.photo}`} alt="" />
                    : <span>{p.gender === 'F' ? '\u2640' : '\u2642'}</span>
                  }
                </div>
                <div className="genea-search-info">
                  <span className="genea-search-name">{fullName(p)}</span>
                  {p.alcunha && <span className="genea-search-alcunha">"{p.alcunha}"</span>}
                  
                  {details.length > 0 && (
                    <span className="genea-search-family" style={{ fontSize: '0.8rem', color: '#64748b', display: 'block', marginTop: '2px', lineHeight: '1.2' }}>
                      {details.join(' • ')}
                    </span>
                  )}
                  
                  <span className="genea-search-dates">
                    {p.birthDate && <span>Nasc. {fmt(p.birthDate)}</span>}
                    {p.marriageDate && <span> · Casam. {fmt(p.marriageDate)}</span>}
                    {p.deathDate && <span> · Falec. {fmt(p.deathDate)}</span>}
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

// ---- TodayCards: born / married / died on this day --------------------------
function TodayCards({ people, onSelectPerson }) {
  const today = new Date()
  const todayMonth = today.getMonth() + 1
  const todayDay = today.getDate()

  const matches = (dateStr) => {
    if (!dateStr) return false
    // Suporta YYYY-MM-DD (ISO) e DD/MM/YYYY (PT)
    let m, d
    if (dateStr.includes('-')) {
      const parts = dateStr.split('-')
      // YYYY-MM-DD
      m = parseInt(parts[1], 10)
      d = parseInt(parts[2], 10)
    } else if (dateStr.includes('/')) {
      const parts = dateStr.split('/')
      // DD/MM/YYYY
      d = parseInt(parts[0], 10)
      m = parseInt(parts[1], 10)
    } else {
      return false
    }
    return m === todayMonth && d === todayDay
  }

  const born = people.filter(p => matches(p.birthDate))
  const married = people.filter(p => matches(p.marriageDate))
  const died = people.filter(p => matches(p.deathDate))

  const Card = ({ icon, title, items, dateKey, type }) => (
    <div className={`today-card today-card-${type}`}>
      <div className="today-card-header">
        <span className="today-card-icon">{icon}</span>
        <span className="today-card-title">{title}</span>
        <span className="today-card-count">{items.length}</span>
      </div>
      <div className="today-card-body">
        {items.length === 0 ? (
          <p className="today-card-empty">Nenhum registo para hoje.</p>
        ) : (
          <ul className="today-card-list">
            {items.slice(0, 6).map(p => (
              <li key={p.id} onClick={() => onSelectPerson(p)}>
                <span className="today-item-name">{fullName(p)}</span>
                <span className="today-item-year">{yearOf(p[dateKey])}</span>
              </li>
            ))}
            {items.length > 6 && (
              <li className="today-item-more">+{items.length - 6} mais</li>
            )}
          </ul>
        )}
      </div>
    </div>
  )

  return (
    <div className="today-cards-row">
      <Card icon={<CakeIcon className="icon-inline" />} title="Nascidos Hoje" items={born} dateKey="birthDate" type="birth" />
      <Card icon={<RingIcon className="icon-inline" />} title="Casaram Hoje" items={married} dateKey="marriageDate" type="marriage" />
      <Card icon={<CrossIcon className="icon-inline" />} title="Falecidos Hoje" items={died} dateKey="deathDate" type="death" />
    </div>
  )
}

// ---- RecentAdded: last 5 people added (by ID) ------------------------------
function RecentAddedSection({ people, onSelectPerson }) {
  const recent = useMemo(() => {
    return [...people].sort((a, b) => b.id - a.id).slice(0, 5);
  }, [people]);

  return (
    <div className="today-cards-row" style={{ marginTop: '1.5rem' }}>
      <div className="today-card" style={{ flex: '1 1 100%' }}>
        <div className="today-card-header">
          <span className="today-card-icon"><UserGroupIcon className="icon-inline" style={{ color: '#8a68a0' }} /></span>
          <span className="today-card-title">Últimos Registos Adicionados</span>
        </div>
        <div className="today-card-body">
          {recent.length === 0 ? (
            <p className="today-card-empty">Nenhum registo encontrado.</p>
          ) : (
            <ul className="today-card-list" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.5rem', padding: '1.5rem' }}>
              {recent.map(p => (
                <li key={p.id} onClick={() => onSelectPerson(p)} style={{ border: '1px solid #f1f5f9', borderRadius: '6px', padding: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', background: '#fff' }}>
                  <div className={`genea-search-avatar gender-${p.gender === 'F' ? 'f' : 'm'}`} style={{ width: '32px', height: '32px', fontSize: '1rem', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {p.photo
                      ? <img src={`https://www.perelhalhistoria.pt/pessoas/${p.photo}`} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} />
                      : <span>{p.gender === 'F' ? '\u2640' : '\u2642'}</span>
                    }
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                    <span className="today-item-name" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: '500', color: '#1e293b' }}>{fullName(p)}</span>
                    <span className="today-item-year" style={{ fontSize: '0.75rem', color: '#64748b' }}>
                      {yearOf(p.birthDate) || '?'}–{yearOf(p.deathDate) || ''}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}


// ---- PeopleWithPhotosSection: people with photo included -------------------
function PeopleWithPhotosSection({ people, onSelectPerson }) {
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;

  const peopleWithPhotos = useMemo(() => {
    return people.filter(p => p.photo && p.photo.trim() !== '');
  }, [people]);

  const totalPages = Math.ceil(peopleWithPhotos.length / itemsPerPage);

  // Reset page if totalPages changes or if current page exceeds it
  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(1);
    }
  }, [peopleWithPhotos, totalPages, currentPage]);

  const currentPeople = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return peopleWithPhotos.slice(startIndex, startIndex + itemsPerPage);
  }, [peopleWithPhotos, currentPage]);

  if (peopleWithPhotos.length === 0) return null;

  // Generate visible page numbers
  const getPageNumbers = () => {
    const pages = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      pages.push(1);
      
      let start = Math.max(2, currentPage - 2);
      let end = Math.min(totalPages - 1, currentPage + 2);
      
      if (currentPage <= 3) {
        end = 5;
      }
      if (currentPage >= totalPages - 2) {
        start = totalPages - 4;
      }
      
      if (start > 2) {
        pages.push('ellipsis-start');
      }
      
      for (let i = start; i <= end; i++) {
        pages.push(i);
      }
      
      if (end < totalPages - 1) {
        pages.push('ellipsis-end');
      }
      
      pages.push(totalPages);
    }
    return pages;
  };

  return (
    <div className="today-cards-row" style={{ marginTop: '1.5rem' }}>
      <div className="today-card" style={{ flex: '1 1 100%' }}>
        <div className="today-card-header">
          <span className="today-card-icon"><UserGroupIcon className="icon-inline" style={{ color: '#e8643c' }} /></span>
          <span className="today-card-title">Pessoas com foto incluída</span>
          <span className="today-card-count">{peopleWithPhotos.length}</span>
        </div>
        <div className="today-card-body">
          <div style={{ padding: '1.5rem' }}>
            <div className="photo-people-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1.5rem' }}>
            {currentPeople.map(p => {
              const spouse = p.spouseId ? people.find(x => String(x.id) === String(p.spouseId)) : null;
              
              const parents = [];
              if (p.fatherId) {
                const fa = people.find(x => String(x.id) === String(p.fatherId));
                if (fa) parents.push(fullName(fa));
              }
              if (p.motherId) {
                const mo = people.find(x => String(x.id) === String(p.motherId));
                if (mo) parents.push(fullName(mo));
              }

              return (
                <div 
                  key={p.id} 
                  onClick={() => onSelectPerson(p)} 
                  className="photo-person-card"
                  style={{
                    border: '1.5px solid var(--border-color)',
                    borderRadius: '12px',
                    padding: '1.2rem 1rem',
                    cursor: 'pointer',
                    background: '#fff',
                    display: 'flex',
                    gap: '1rem',
                    transition: 'transform 0.2s, box-shadow 0.2s, border-color 0.2s',
                    boxShadow: '0 2px 6px rgba(0,0,0,0.02)'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'translateY(-2px)';
                    e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.05)';
                    e.currentTarget.style.borderColor = 'var(--primary-color)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.boxShadow = '0 2px 6px rgba(0,0,0,0.02)';
                    e.currentTarget.style.borderColor = 'var(--border-color)';
                  }}
                >
                  <div className={`genea-search-avatar gender-${p.gender === 'F' ? 'f' : 'm'}`} style={{ width: '60px', height: '60px', borderRadius: '50%', overflow: 'hidden', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-light)', border: '2px solid var(--border-color)' }}>
                    <img src={`https://www.perelhalhistoria.pt/pessoas/${p.photo}`} alt={fullName(p)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', justifyContent: 'center', flex: 1 }}>
                    <span style={{ fontWeight: '700', fontSize: '0.95rem', color: 'var(--text-dark)', marginBottom: '0.2rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={fullName(p)}>
                      {fullName(p)}
                    </span>
                    <span style={{ fontSize: '0.78rem', color: 'var(--accent-color)', fontWeight: '600', marginBottom: '0.3rem' }}>
                      Nascimento: {p.birthDate ? fmt(p.birthDate) : 'Desconhecido'}
                    </span>
                    {spouse && (
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }} title={fullName(spouse)}>
                        <strong>Cônjuge:</strong> {fullName(spouse)}
                      </span>
                    )}
                    {parents.length > 0 && (
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }} title={parents.join(' e ')}>
                        <strong>Pais:</strong> {parents.join(' e ')}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="photo-pagination">
              <button 
                type="button"
                className="photo-page-btn"
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                title="Página Anterior"
              >
                &lsaquo;
              </button>
              
              {getPageNumbers().map((pageNum, idx) => {
                if (pageNum === 'ellipsis-start' || pageNum === 'ellipsis-end') {
                  return <span key={`ellipsis-${idx}`} className="photo-page-ellipsis">&hellip;</span>;
                }
                return (
                  <button
                    key={pageNum}
                    type="button"
                    className={`photo-page-btn ${currentPage === pageNum ? 'active' : ''}`}
                    onClick={() => setCurrentPage(pageNum)}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button 
                type="button"
                className="photo-page-btn"
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                disabled={currentPage === totalPages}
                title="Página Seguinte"
              >
                &rsaquo;
              </button>
            </div>
          )}
          </div>
        </div>
      </div>
    </div>
  );
}


// ---- Helpers de relacionamentos ---------------------------------------------
const byId = (id, pMap) => id ? pMap.get(String(id)) || null : null;
const isEq = (a, b) => a && b && String(a) === String(b);

function getParents(person, relationships, pMap) {
  if (!person) return { father: null, mother: null };
  let father = byId(person.fatherId, pMap);
  if (!father) {
    for (const rel of relationships) {
      if ((isEq(rel.personId, person.id) && rel.type === 'parent') ||
          (isEq(rel.relatedId, person.id) && rel.type === 'child')) {
        const cId = isEq(rel.personId, person.id) ? rel.relatedId : rel.personId;
        const c = byId(cId, pMap);
        if (c && c.gender === 'M') { father = c; break; }
      }
    }
  }
  let mother = byId(person.motherId, pMap);
  if (!mother) {
    for (const rel of relationships) {
      if ((isEq(rel.personId, person.id) && rel.type === 'parent') ||
          (isEq(rel.relatedId, person.id) && rel.type === 'child')) {
        const cId = isEq(rel.personId, person.id) ? rel.relatedId : rel.personId;
        const c = byId(cId, pMap);
        if (c && c.gender === 'F') { mother = c; break; }
      }
    }
  }
  return { father, mother };
}

function getChildren(person, spouse, relationships, pMap, childrenIndex) {
  if (!person && !spouse) return [];
  const map = new Map();

  if (person && spouse) {
    // AMBOS os pais conhecidos: mostrar APENAS filhos que pertencem a ESTE casal
    const personId = String(person.id);
    const spouseId = String(spouse.id);
    const byPerson = childrenIndex.get(personId) || [];
    byPerson.forEach(p => {
      const fId = String(p.fatherId || '');
      const mId = String(p.motherId || '');
      // O filho deve ter AMBOS os pais deste casal (pai+mãe ou mãe+pai)
      if ((fId === personId && mId === spouseId) || (mId === personId && fId === spouseId)) {
        map.set(String(p.id), p);
      }
    });
    // Também verificar pelo lado do cônjuge (caso o index só tenha um lado)
    const bySpouse = childrenIndex.get(spouseId) || [];
    bySpouse.forEach(p => {
      const fId = String(p.fatherId || '');
      const mId = String(p.motherId || '');
      if ((fId === personId && mId === spouseId) || (mId === personId && fId === spouseId)) {
        map.set(String(p.id), p);
      }
    });
  } else {
    // Apenas UM pai conhecido: mostrar todos os filhos desse pai
    const parent = person || spouse;
    const byParent = childrenIndex.get(String(parent.id)) || [];
    byParent.forEach(p => map.set(String(p.id), p));
  }

  // Fallback via relationships table
  relationships.forEach(r => {
    if (r.type === 'child') {
      if ((person && isEq(r.relatedId, person.id)) || (spouse && isEq(r.relatedId, spouse.id))) {
        const c = byId(r.personId, pMap);
        if (c) {
          if (person && spouse) {
            // Filtrar: só adicionar se ambos os pais coincidem
            const fId = String(c.fatherId || '');
            const mId = String(c.motherId || '');
            const pId = String(person.id);
            const sId = String(spouse.id);
            if ((fId === pId && mId === sId) || (mId === pId && fId === sId)) {
              map.set(String(c.id), c);
            }
          } else {
            map.set(String(c.id), c);
          }
        }
      }
    }
  });
  return Array.from(map.values());
}

function getSpouse(person, relationships, pMap) {
  if (!person) return null;
  const s1 = byId(person.spouseId, pMap);
  if (s1) return s1;
  const rel = relationships.find(r => r.type === 'spouse' && (isEq(r.personId, person.id) || isEq(r.relatedId, person.id)));
  if (!rel) return null;
  const spId = isEq(rel.personId, person.id) ? rel.relatedId : rel.personId;
  return byId(spId, pMap);
}

// ---- FamilySearch Node Component ------------------------------------------

function FSPersonRow({ person, placeholder, onClick }) {
  if (!person) {
    if (!placeholder) return null;
    return (
      <div className="fs-person-row fs-add-placeholder" onClick={onClick}>
        <div className="fs-add-icon">+</div>
        <span>{placeholder}</span>
      </div>
    );
  }
  
  const g = person.gender === 'F' ? 'f' : 'm';
  const tagStr = person.uuid ? person.uuid.split('-').shift().toUpperCase() : `ID-${person.id}`;
  const age = person.birthDate && person.deathDate ? calcAgeAtDeath(person.birthDate, person.deathDate) : null;
  
  return (
    <div className="fs-person-row" onClick={() => onClick && onClick(person)}>
      <div className={`fs-gender-tab gender-${g}`} />
      <div className={`fs-avatar gender-${g}`}>
        {person.photo ? <img src={`https://www.perelhalhistoria.pt/pessoas/${person.photo}`} alt="" /> : (g === 'f' ? '♀' : '♂')}
      </div>
      <div className="fs-details">
        <div className="fs-name">{fullName(person)}</div>
        <div className="fs-lifespan">
          {yearOf(person.birthDate) || '?'}–{yearOf(person.deathDate) || ''}
          {age !== null && ` (${age} anos)`}
          <span className="fs-id">· {tagStr}</span>
        </div>
        {person.deathCause && (
           <div className="fs-death-cause" style={{ fontSize: '0.7rem', color: '#8c8b8b', marginTop: '1px', fontStyle: 'italic' }}>
             Causa: {person.deathCause}
           </div>
        )}
      </div>
    </div>
  );
}

function FamilyNode({ nodeId, husband, wife, children, isFocus, onSetFocus, onOpenProfile, leftAction, isAdmin, onToggleExpand, isExpanded, hasParents }) {
  const [childrenOpen, setChildrenOpen] = useState(false);
  const wrapperRef = useRef(null);

  const primary = husband || wife;
  if (!primary) return <div id={nodeId} style={{height: '110px', width: '300px'}} />;

  return (
    <div id={nodeId} className={`fs-family-node ${isFocus ? 'is-focus' : ''}`} ref={wrapperRef}>
      
      {isFocus && leftAction && (
        <div className="fs-expand-btn left" title="Voltar atrás" onClick={leftAction}>{'<'}</div>
      )}

      <div className="fs-family-profiles">
        <FSPersonRow person={husband} placeholder={isAdmin ? "Acrescentar Marido" : null} onClick={onOpenProfile} />
        <FSPersonRow person={wife} placeholder={isAdmin ? "Acrescentar Esposa" : null} onClick={onOpenProfile} />
      </div>

      {(children && children.length > 0) && (
        <div className="fs-children-footer">
          <button className="fs-children-toggle" onClick={() => setChildrenOpen(!childrenOpen)}>
            <span>Filhos</span>
            <span>{childrenOpen ? '⌃' : '⌄'}</span>
          </button>
          {childrenOpen && (
            <div className="fs-children-list">
              {children.map(c => {
                const cAge = c.birthDate && c.deathDate ? calcAgeAtDeath(c.birthDate, c.deathDate) : null;
                return (
                <div key={c.id} className="fs-child-item" onClick={() => onSetFocus(c)}>
                  {c.photo ? (
                    <div className={`fs-child-avatar gender-${c.gender === 'F' ? 'f' : 'm'}`}>
                      <img src={`https://www.perelhalhistoria.pt/pessoas/${c.photo}`} alt="" />
                    </div>
                  ) : (
                    <div className={`fs-child-avatar no-photo gender-${c.gender === 'F' ? 'f' : 'm'}`} />
                  )}
                  <div className="fs-details" style={{ fontSize: '0.8rem' }}>
                    <div className="fs-name">{fullName(c)}</div>
                    <div className="fs-lifespan">
                      {yearOf(c.birthDate) || '?'}–{yearOf(c.deathDate) || ''}
                      {cAge !== null && ` (${cAge} anos)`}
                    </div>
                    {c.deathCause && (
                      <div className="fs-death-cause" style={{ fontSize: '0.7rem', color: '#8c8b8b', marginTop: '1px', fontStyle: 'italic' }}>
                        Causa: {c.deathCause}
                      </div>
                    )}
                  </div>
                </div>
              )})}
              {isAdmin && (
                <div className="fs-child-item fs-add-placeholder" style={{ padding: '0.4rem 0.8rem', fontSize: '0.75rem' }} onClick={() => onOpenProfile(primary)}>
                  + Acrescentar Filho(a)
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Expand/collapse button: toggle ancestors inline instead of changing focus */}
      {!isFocus && hasParents && onToggleExpand && (
        <div 
          className={`fs-expand-btn right ${isExpanded ? 'is-expanded' : ''}`} 
          onClick={onToggleExpand} 
          title={isExpanded ? 'Fechar ramo' : 'Expandir ramo'}
        >
          {isExpanded ? '‹' : '›'}
        </div>
      )}
    </div>
  );
}

// ---- Tree SVG Overlay Connectors -------------------------------------------

function TreeConnectors({ containerRef, links }) {
  const [paths, setPaths] = useState([]);

  useEffect(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;

    const updatePaths = () => {
      const newPaths = [];
      const containerRect = container.getBoundingClientRect();

      links.forEach(({ from, to }) => {
        const elFrom = document.getElementById(from);
        const elTo = document.getElementById(to);
        
        // Only draw if both endpoints actually have rendered nodes inside them 
        // (we ignore empty spacers which act like placeholders but lack the node child)
        if (elFrom && elTo && elFrom.querySelector('.fs-person-row') && elTo.querySelector('.fs-person-row')) {
          const rectFrom = elFrom.getBoundingClientRect();
          const rectTo = elTo.getBoundingClientRect();

          // Connect right edge of FROM to left edge of TO
          const x1 = rectFrom.right - containerRect.left;
          const y1 = rectFrom.top + (rectFrom.height / 2) - containerRect.top;
          
          const x2 = rectTo.left - containerRect.left;
          const y2 = rectTo.top + (rectTo.height / 2) - containerRect.top;

          // Bezier control points for smooth S-curve
          const cpX1 = x1 + (x2 - x1) / 2;
          const cpX2 = x1 + (x2 - x1) / 2;

          newPaths.push(`M ${x1} ${y1} C ${cpX1} ${y1}, ${cpX2} ${y2}, ${x2} ${y2}`);
        }
      });
      setPaths(newPaths);
    };

    updatePaths();

    const observer = new ResizeObserver(() => updatePaths());
    observer.observe(container);
    links.forEach(({ from, to }) => {
      const elFrom = document.getElementById(from);
      const elTo = document.getElementById(to);
      if (elFrom) observer.observe(elFrom);
      if (elTo) observer.observe(elTo);
    });

    return () => observer.disconnect();
  }, [links]);

  return (
    <svg className="fs-path-layer">
      {paths.map((d, i) => (
        <path key={i} d={d} className="fs-connection-line" />
      ))}
    </svg>
  );
}

// ---- Recursive Ancestor Branch (renders a couple and, if expanded, their parents recursively) ----

function AncestorBranch({ nodeKey, husband, wife, relationships, pMap, cIdx, onSetFocus, onOpenProfile, isAdmin, expandedNodes, onToggleExpand, linksRef }) {
  const hasHusband = !!husband;
  const hasWife = !!wife;
  if (!hasHusband && !hasWife) return null;

  const hParents = getParents(husband, relationships, pMap);
  const wParents = getParents(wife, relationships, pMap);
  const hasHParents = !!(hParents.father || hParents.mother);
  const hasWParents = !!(wParents.father || wParents.mother);
  const hasAnyParents = hasHParents || hasWParents;

  const isExpanded = expandedNodes.has(nodeKey);
  const children = getChildren(husband, wife, relationships, pMap, cIdx);

  // Build link keys for parent branches
  const hpKey = nodeKey + '-hp';
  const wpKey = nodeKey + '-wp';

  // Register links for SVG connectors
  useEffect(() => {
    if (!linksRef.current) return;
    // Remove old links for this node
    linksRef.current.delete(nodeKey + '->hp');
    linksRef.current.delete(nodeKey + '->wp');
    if (isExpanded) {
      if (hasHParents) linksRef.current.set(nodeKey + '->hp', { from: 'node-' + nodeKey, to: 'node-' + hpKey });
      if (hasWParents) linksRef.current.set(nodeKey + '->wp', { from: 'node-' + nodeKey, to: 'node-' + wpKey });
    }
  }, [isExpanded, hasHParents, hasWParents, nodeKey, hpKey, wpKey]);

  return (
    <div className="fs-branch-group">
      <div className="fs-branch-node">
        <FamilyNode
          nodeId={'node-' + nodeKey}
          husband={husband}
          wife={wife}
          children={children}
          isFocus={false}
          onSetFocus={onSetFocus}
          onOpenProfile={onOpenProfile}
          isAdmin={isAdmin}
          hasParents={hasAnyParents}
          isExpanded={isExpanded}
          onToggleExpand={() => onToggleExpand(nodeKey)}
        />
      </div>

      {isExpanded && hasAnyParents && (
        <div className="fs-branch-children">
          {hasHParents && (
            <AncestorBranch
              nodeKey={hpKey}
              husband={hParents.father}
              wife={hParents.mother}
              relationships={relationships}
              pMap={pMap}
              cIdx={cIdx}
              onSetFocus={onSetFocus}
              onOpenProfile={onOpenProfile}
              isAdmin={isAdmin}
              expandedNodes={expandedNodes}
              onToggleExpand={onToggleExpand}
              linksRef={linksRef}
            />
          )}
          {hasWParents && (
            <AncestorBranch
              nodeKey={wpKey}
              husband={wParents.father}
              wife={wParents.mother}
              relationships={relationships}
              pMap={pMap}
              cIdx={cIdx}
              onSetFocus={onSetFocus}
              onOpenProfile={onOpenProfile}
              isAdmin={isAdmin}
              expandedNodes={expandedNodes}
              onToggleExpand={onToggleExpand}
              linksRef={linksRef}
            />
          )}
        </div>
      )}
    </div>
  );
}

// ---- Dynamic SVG Connectors for recursive tree ----

function DynamicTreeConnectors({ containerRef, linksRef, expandedNodes }) {
  const [paths, setPaths] = useState([]);

  useEffect(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;

    const updatePaths = () => {
      const newPaths = [];
      const containerRect = container.getBoundingClientRect();

      linksRef.current.forEach(({ from, to }) => {
        const elFrom = document.getElementById(from);
        const elTo = document.getElementById(to);
        if (elFrom && elTo && elFrom.querySelector('.fs-person-row') && elTo.querySelector('.fs-person-row')) {
          const rectFrom = elFrom.getBoundingClientRect();
          const rectTo = elTo.getBoundingClientRect();
          const x1 = rectFrom.right - containerRect.left;
          const y1 = rectFrom.top + (rectFrom.height / 2) - containerRect.top;
          const x2 = rectTo.left - containerRect.left;
          const y2 = rectTo.top + (rectTo.height / 2) - containerRect.top;
          const cpX = x1 + (x2 - x1) / 2;
          newPaths.push(`M ${x1} ${y1} C ${cpX} ${y1}, ${cpX} ${y2}, ${x2} ${y2}`);
        }
      });
      setPaths(newPaths);
    };

    // Delayed update to let DOM settle after expansions
    const timer = setTimeout(updatePaths, 50);

    const observer = new MutationObserver(() => {
      requestAnimationFrame(updatePaths);
    });
    observer.observe(container, { childList: true, subtree: true, attributes: true });

    const resizeObs = new ResizeObserver(() => requestAnimationFrame(updatePaths));
    resizeObs.observe(container);

    return () => { clearTimeout(timer); observer.disconnect(); resizeObs.disconnect(); };
  }, [expandedNodes]);

  return (
    <svg className="fs-path-layer">
      {paths.map((d, i) => (
        <path key={i} d={d} className="fs-connection-line" />
      ))}
    </svg>
  );
}

// ---- Dynamic SVG Connectors for Vertical (Pedigree) Tree ----
function VerticalTreeConnectors({ containerRef, linksRef, expandedNodes }) {
  const [paths, setPaths] = useState([]);

  useEffect(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;

    const updatePaths = () => {
      const newPaths = [];
      const containerRect = container.getBoundingClientRect();

      linksRef.current.forEach(({ from, to }) => {
        const elFrom = document.getElementById(from);
        const elTo = document.getElementById(to);
        
        // We check if both elements exist and have cards rendered inside them
        if (elFrom && elTo && elFrom.querySelector('.fs-person-row') && elTo.querySelector('.fs-person-row')) {
          const rectFrom = elFrom.getBoundingClientRect();
          const rectTo = elTo.getBoundingClientRect();

          // Connect bottom center of upper card (from) to top center of lower card (to)
          const x1 = rectFrom.left + (rectFrom.width / 2) - containerRect.left;
          const y1 = rectFrom.bottom - containerRect.top;
          const x2 = rectTo.left + (rectTo.width / 2) - containerRect.left;
          const y2 = rectTo.top - containerRect.top;

          const cpY = y1 + (y2 - y1) / 2;
          newPaths.push(`M ${x1} ${y1} C ${x1} ${cpY}, ${x2} ${cpY}, ${x2} ${y2}`);
        }
      });
      setPaths(newPaths);
    };

    const timer = setTimeout(updatePaths, 100);

    const observer = new MutationObserver(() => {
      requestAnimationFrame(updatePaths);
    });
    observer.observe(container, { childList: true, subtree: true, attributes: true });

    const resizeObs = new ResizeObserver(() => requestAnimationFrame(updatePaths));
    resizeObs.observe(container);

    return () => {
      clearTimeout(timer);
      observer.disconnect();
      resizeObs.disconnect();
    };
  }, [linksRef, expandedNodes]);

  return (
    <svg className="fs-path-layer">
      {paths.map((d, i) => (
        <path key={i} d={d} className="fs-connection-line" />
      ))}
    </svg>
  );
}

// ---- Recursive Ancestor Vertical Branch (renders a couple and, if expanded, their parents recursively) ----
function AncestorVerticalBranch({ nodeKey, husband, wife, relationships, pMap, cIdx, onSetFocus, onOpenProfile, isAdmin, expandedNodes, onToggleExpand, linksRef }) {
  const hasHusband = !!husband;
  const hasWife = !!wife;
  if (!hasHusband && !hasWife) return null;

  const hParents = getParents(husband, relationships, pMap);
  const wParents = getParents(wife, relationships, pMap);
  const hasHParents = !!(hParents.father || hParents.mother);
  const hasWParents = !!(wParents.father || wParents.mother);
  const hasAnyParents = hasHParents || hasWParents;

  const isExpanded = expandedNodes.has(nodeKey);
  const children = getChildren(husband, wife, relationships, pMap, cIdx);

  // Build link keys for parent branches
  const hpKey = nodeKey + '-hp';
  const wpKey = nodeKey + '-wp';

  // Register links for SVG connectors: from parent (upper) to child (lower)
  useEffect(() => {
    if (!linksRef.current) return;
    if (isExpanded) {
      if (hasHParents) linksRef.current.set(hpKey + '->' + nodeKey, { from: 'node-' + hpKey, to: 'node-' + nodeKey });
      if (hasWParents) linksRef.current.set(wpKey + '->' + nodeKey, { from: 'node-' + wpKey, to: 'node-' + nodeKey });
    } else {
      linksRef.current.delete(hpKey + '->' + nodeKey);
      linksRef.current.delete(wpKey + '->' + nodeKey);
    }
    return () => {
      if (linksRef.current) {
        linksRef.current.delete(hpKey + '->' + nodeKey);
        linksRef.current.delete(wpKey + '->' + nodeKey);
      }
    };
  }, [isExpanded, hasHParents, hasWParents, nodeKey, hpKey, wpKey]);

  return (
    <div className="fs-vert-branch-group">
      {isExpanded && hasAnyParents && (
        <div className="fs-vert-branch-parents">
          {hasHParents ? (
            <AncestorVerticalBranch
              nodeKey={hpKey}
              husband={hParents.father}
              wife={hParents.mother}
              relationships={relationships}
              pMap={pMap}
              cIdx={cIdx}
              onSetFocus={onSetFocus}
              onOpenProfile={onOpenProfile}
              isAdmin={isAdmin}
              expandedNodes={expandedNodes}
              onToggleExpand={onToggleExpand}
              linksRef={linksRef}
            />
          ) : (
            hasWParents ? <div className="fs-vert-node-placeholder" style={{ visibility: 'hidden' }} /> : null
          )}

          {hasWParents ? (
            <AncestorVerticalBranch
              nodeKey={wpKey}
              husband={wParents.father}
              wife={wParents.mother}
              relationships={relationships}
              pMap={pMap}
              cIdx={cIdx}
              onSetFocus={onSetFocus}
              onOpenProfile={onOpenProfile}
              isAdmin={isAdmin}
              expandedNodes={expandedNodes}
              onToggleExpand={onToggleExpand}
              linksRef={linksRef}
            />
          ) : (
            hasHParents ? <div className="fs-vert-node-placeholder" style={{ visibility: 'hidden' }} /> : null
          )}
        </div>
      )}

      <div className="fs-vert-branch-node">
        <FamilyNode
          nodeId={'node-' + nodeKey}
          husband={husband}
          wife={wife}
          children={children}
          isFocus={false}
          onSetFocus={onSetFocus}
          onOpenProfile={onOpenProfile}
          isAdmin={isAdmin}
          hasParents={hasAnyParents}
          isExpanded={isExpanded}
          onToggleExpand={() => onToggleExpand(nodeKey)}
        />
      </div>
    </div>
  );
}

// ---- Vertical Pedigree Tree (Layout Master) --------------------------------
function FamilyVerticalTree({ 
  rootPerson, 
  people, 
  relationships, 
  onSetFocus, 
  onOpenProfile, 
  isAdmin, 
  peopleMap, 
  childrenIndex,
  expandedNodes,
  onToggleExpand
}) {
  const containerRef = useRef(null);
  const treeRef = useRef(null);
  const linksRef = useRef(new Map());
  const dragState = useRef({ isDragging: false, x: 0, y: 0, scrollLeft: 0, scrollTop: 0 });

  if (!rootPerson) return null;

  const pMap = peopleMap;
  const cIdx = childrenIndex;

  const spouse = getSpouse(rootPerson, relationships, pMap);
  let focusHusband = null;
  let focusWife = null;
  if (rootPerson.gender === 'M') { focusHusband = rootPerson; focusWife = spouse; }
  else { focusHusband = spouse; focusWife = rootPerson; }

  const focusChildren = getChildren(rootPerson, spouse, relationships, pMap, cIdx);

  // Parents of focus couple
  const hParents = getParents(focusHusband, relationships, pMap);
  const wParents = getParents(focusWife, relationships, pMap);
  const hasHParents = !!(hParents.father || hParents.mother);
  const hasWParents = !!(wParents.father || wParents.mother);

  // Register links: upper (parents) -> lower (focus)
  useEffect(() => {
    if (!linksRef.current) return;
    if (hasHParents) {
      linksRef.current.set('hp->focus', { from: 'node-hp', to: 'node-focus' });
    } else {
      linksRef.current.delete('hp->focus');
    }
    if (hasWParents) {
      linksRef.current.set('wp->focus', { from: 'node-wp', to: 'node-focus' });
    } else {
      linksRef.current.delete('wp->focus');
    }
    return () => {
      if (linksRef.current) {
        linksRef.current.delete('hp->focus');
        linksRef.current.delete('wp->focus');
      }
    };
  }, [hasHParents, hasWParents, rootPerson, spouse]);

  // Drag handlers
  const handleMouseDown = (e) => {
    if (!containerRef.current) return;
    dragState.current = { isDragging: true, x: e.pageX, y: e.pageY, scrollLeft: containerRef.current.scrollLeft, scrollTop: containerRef.current.scrollTop };
    containerRef.current.style.cursor = 'grabbing';
    containerRef.current.style.userSelect = 'none';
  };
  const handleMouseMove = (e) => {
    if (!dragState.current.isDragging || !containerRef.current) return;
    e.preventDefault();
    containerRef.current.scrollLeft = dragState.current.scrollLeft - (e.pageX - dragState.current.x) * 1.5;
    containerRef.current.scrollTop = dragState.current.scrollTop - (e.pageY - dragState.current.y) * 1.5;
  };
  const handleMouseUp = () => {
    dragState.current.isDragging = false;
    if (containerRef.current) { containerRef.current.style.cursor = 'grab'; containerRef.current.style.userSelect = 'auto'; }
  };

  return (
    <div className="fs-canvas-wrapper" ref={containerRef} onMouseDown={handleMouseDown} onMouseMove={handleMouseMove} onMouseUp={handleMouseUp} onMouseLeave={handleMouseUp}>
      <div className="fs-vertical-tree" ref={treeRef} style={{ position: 'relative' }}>
        <VerticalTreeConnectors containerRef={treeRef} linksRef={linksRef} expandedNodes={expandedNodes} />

        {/* Row 1 & 2: Ancestors (recursive branches) rendered ABOVE focus couple */}
        {(hasHParents || hasWParents) && (
          <div className="fs-vert-branch-parents">
            {hasHParents ? (
              <AncestorVerticalBranch
                nodeKey="hp"
                husband={hParents.father}
                wife={hParents.mother}
                relationships={relationships}
                pMap={pMap}
                cIdx={cIdx}
                onSetFocus={onSetFocus}
                onOpenProfile={onOpenProfile}
                isAdmin={isAdmin}
                expandedNodes={expandedNodes}
                onToggleExpand={onToggleExpand}
                linksRef={linksRef}
              />
            ) : (
              hasWParents ? <div className="fs-vert-node-placeholder" style={{ visibility: 'hidden' }} /> : null
            )}

            {hasWParents ? (
              <AncestorVerticalBranch
                nodeKey="wp"
                husband={wParents.father}
                wife={wParents.mother}
                relationships={relationships}
                pMap={pMap}
                cIdx={cIdx}
                onSetFocus={onSetFocus}
                onOpenProfile={onOpenProfile}
                isAdmin={isAdmin}
                expandedNodes={expandedNodes}
                onToggleExpand={onToggleExpand}
                linksRef={linksRef}
              />
            ) : (
              hasHParents ? <div className="fs-vert-node-placeholder" style={{ visibility: 'hidden' }} /> : null
            )}
          </div>
        )}

        {/* Row 3: Focus Couple (Casal Foco) */}
        <div className="fs-vert-row fs-vert-focus">
          <div className="fs-vert-row-content">
            <div className="fs-vert-couple-wrapper">
              <FamilyNode
                nodeId="node-focus"
                husband={focusHusband}
                wife={focusWife}
                children={focusChildren}
                isFocus={true}
                onSetFocus={onSetFocus}
                onOpenProfile={onOpenProfile}
                leftAction={focusChildren.length > 0 ? () => onSetFocus(focusChildren[0]) : null}
                isAdmin={isAdmin}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---- Landscape Tree (Layout Master) ----------------------------------------

function FamilyLandscapeTree({ rootPerson, people, relationships, onSetFocus, onOpenProfile, isAdmin, peopleMap, childrenIndex, expandedNodes, onToggleExpand }) {
  const containerRef = useRef(null);
  const treeRef = useRef(null);
  const linksRef = useRef(new Map());
  const dragState = useRef({ isDragging: false, x: 0, y: 0, scrollLeft: 0, scrollTop: 0 });

  if (!rootPerson) return null;

  const pMap = peopleMap;
  const cIdx = childrenIndex;

  const spouse = getSpouse(rootPerson, relationships, pMap);
  let focusHusband = null;
  let focusWife = null;
  if (rootPerson.gender === 'M') { focusHusband = rootPerson; focusWife = spouse; }
  else { focusHusband = spouse; focusWife = rootPerson; }

  const focusChildren = getChildren(rootPerson, spouse, relationships, pMap, cIdx);

  // Parents of focus couple
  const hParents = getParents(focusHusband, relationships, pMap);
  const wParents = getParents(focusWife, relationships, pMap);
  const hasHParents = !!(hParents.father || hParents.mother);
  const hasWParents = !!(wParents.father || wParents.mother);

  // Register focus-to-parent links
  useEffect(() => {
    linksRef.current.delete('focus->hp');
    linksRef.current.delete('focus->wp');
    if (hasHParents) linksRef.current.set('focus->hp', { from: 'node-focus', to: 'node-hp' });
    if (hasWParents) linksRef.current.set('focus->wp', { from: 'node-focus', to: 'node-wp' });
  }, [hasHParents, hasWParents]);

  // Drag handlers
  const handleMouseDown = (e) => {
    if (!containerRef.current) return;
    dragState.current = { isDragging: true, x: e.pageX, y: e.pageY, scrollLeft: containerRef.current.scrollLeft, scrollTop: containerRef.current.scrollTop };
    containerRef.current.style.cursor = 'grabbing';
    containerRef.current.style.userSelect = 'none';
  };
  const handleMouseMove = (e) => {
    if (!dragState.current.isDragging || !containerRef.current) return;
    e.preventDefault();
    containerRef.current.scrollLeft = dragState.current.scrollLeft - (e.pageX - dragState.current.x) * 2;
    containerRef.current.scrollTop = dragState.current.scrollTop - (e.pageY - dragState.current.y) * 2;
  };
  const handleMouseUp = () => {
    dragState.current.isDragging = false;
    if (containerRef.current) { containerRef.current.style.cursor = 'grab'; containerRef.current.style.userSelect = 'auto'; }
  };

  return (
    <div className="fs-canvas-wrapper" ref={containerRef} onMouseDown={handleMouseDown} onMouseMove={handleMouseMove} onMouseUp={handleMouseUp} onMouseLeave={handleMouseUp}>
      <div className="fs-landscape-tree" ref={treeRef} style={{ position: 'relative' }}>
        <DynamicTreeConnectors containerRef={treeRef} linksRef={linksRef} expandedNodes={expandedNodes} />
        
        {/* Left column: placeholders */}
        <div className="fs-generation-col" style={{ alignItems: 'flex-end', gap: '2rem', zIndex: 10 }}>
          {(!spouse && isAdmin) && (
            <div className="fs-family-node" style={{ width: '240px', background: 'transparent', boxShadow: 'none', border: 'none' }}>
              <div className="fs-person-row fs-add-placeholder" style={{ border: '1px dashed #cbd5e1', borderRadius: '8px', background: '#fff' }} onClick={() => onOpenProfile(rootPerson)}>
                <div className="fs-add-icon" style={{background: '#f1f5f9'}}>+</div>
                <span>ACRESCENTAR CÔNJUGE</span>
              </div>
            </div>
          )}
          {(!focusChildren.length && isAdmin) && (
            <div className="fs-family-node" style={{ width: '240px', background: 'transparent', boxShadow: 'none', border: 'none' }}>
              <div className="fs-person-row fs-add-placeholder" style={{ border: '1px dashed #cbd5e1', borderRadius: '8px', background: '#fff' }} onClick={() => onOpenProfile(rootPerson)}>
                <div className="fs-add-icon" style={{background: '#f1f5f9'}}>+</div>
                <span>ACRESCENTAR FILHO(A)</span>
              </div>
            </div>
          )}
        </div>

        {/* Center column: Focus Couple */}
        <div className="fs-generation-col" style={{ zIndex: 10 }}>
          <FamilyNode
            nodeId="node-focus"
            husband={focusHusband}
            wife={focusWife}
            children={focusChildren}
            isFocus={true}
            onSetFocus={onSetFocus}
            onOpenProfile={onOpenProfile}
            leftAction={focusChildren.length > 0 ? () => onSetFocus(focusChildren[0]) : null}
            isAdmin={isAdmin}
          />
        </div>

        {/* Right: Recursive ancestor branches */}
        <div className="fs-ancestor-branches" style={{ display: 'flex', flexDirection: 'column', gap: '4rem', zIndex: 10 }}>
          {hasHParents && (
            <AncestorBranch
              nodeKey="hp"
              husband={hParents.father}
              wife={hParents.mother}
              relationships={relationships}
              pMap={pMap}
              cIdx={cIdx}
              onSetFocus={onSetFocus}
              onOpenProfile={onOpenProfile}
              isAdmin={isAdmin}
              expandedNodes={expandedNodes}
              onToggleExpand={onToggleExpand}
              linksRef={linksRef}
            />
          )}
          {hasWParents && (
            <AncestorBranch
              nodeKey="wp"
              husband={wParents.father}
              wife={wParents.mother}
              relationships={relationships}
              pMap={pMap}
              cIdx={cIdx}
              onSetFocus={onSetFocus}
              onOpenProfile={onOpenProfile}
              isAdmin={isAdmin}
              expandedNodes={expandedNodes}
              onToggleExpand={onToggleExpand}
              linksRef={linksRef}
            />
          )}
        </div>

      </div>
    </div>
  );
}

// ---- Profile Modal (Centered) -----------------------------------------------
function ProfileModal({ person, people, relationships, onClose, onEdit, onDelete, onNavigate, onOpenTree, peopleMap, childrenIndex }) {
  const { isAdmin } = useAuth();
  const [bioExpanded, setBioExpanded] = useState(false);
  const [showCousins1, setShowCousins1] = useState(false);
  const [showCousins2, setShowCousins2] = useState(false);
  const [showLightbox, setShowLightbox] = useState(false);

  if (!person) return null;

  const pMap = peopleMap;
  const cIdx = childrenIndex;

  // Retrieve relationships for the profile using Map lookups
  const { father, mother } = getParents(person, relationships, pMap);

  // Collect all spouses (up to 3 direct + from relationships)
  const allSpouses = [];
  const spouseIds = new Set();
  const addSpouse = (id, date, place, num) => {
    if (!id) return;
    const sid = String(id);
    if (spouseIds.has(sid) || isEq(sid, person.id)) return;
    spouseIds.add(sid);
    const sp = byId(id, pMap);
    if (sp) allSpouses.push({ person: sp, marriageDate: date || '', marriagePlace: place || '', num });
  };
  addSpouse(person.spouseId, person.marriageDate, person.marriagePlace, 1);
  addSpouse(person.spouseId_2, person.marriageDate_2, person.marriagePlace_2, 2);
  addSpouse(person.spouseId_3, person.marriageDate_3, person.marriagePlace_3, 3);
  
  // Backward lookup: find anyone whose spouse is THIS person (solves missing links if spouseId is one-way)
  if (people) {
    people.forEach(p => {
      if (isEq(p.spouseId, person.id)) addSpouse(p.id, p.marriageDate, p.marriagePlace, 0);
      if (isEq(p.spouseId_2, person.id)) addSpouse(p.id, p.marriageDate_2, p.marriagePlace_2, 0);
      if (isEq(p.spouseId_3, person.id)) addSpouse(p.id, p.marriageDate_3, p.marriagePlace_3, 0);
    });
  }

  // Also check relationships table
  relationships.forEach(r => {
    if (r.type === 'spouse') {
      if (isEq(r.personId, person.id)) addSpouse(r.relatedId, '', '', 0);
      if (isEq(r.relatedId, person.id)) addSpouse(r.personId, '', '', 0);
    }
  });

  const spouse = allSpouses.length > 0 ? allSpouses[0].person : null;
  const children = getChildren(person, spouse, relationships, pMap, cIdx);

  // Group children by spouse for multi-marriage presentation
  const myChildrenSet = new Map();
  (cIdx.get(String(person.id)) || []).forEach(c => {
    myChildrenSet.set(String(c.id), c);
  });
  relationships.forEach(r => {
    if (r.type === 'child' && isEq(r.relatedId, person.id)) {
      const c = byId(r.personId, pMap);
      if (c) {
        myChildrenSet.set(String(c.id), c);
      }
    }
  });
  const myChildren = Array.from(myChildrenSet.values());

  const childrenGroups = [];
  const groupsMap = new Map(); // spouseId -> group
  
  // Initialize groups for known spouses to preserve order
  allSpouses.forEach(sp => {
    const sId = String(sp.person.id);
    if (!groupsMap.has(sId)) {
      const g = { spouse: sp.person, spouseInfo: sp, children: [] };
      groupsMap.set(sId, g);
      childrenGroups.push(g);
    }
  });
  
  const unknownGroup = { spouse: null, spouseInfo: null, children: [] };
  
  myChildren.forEach(c => {
    let otherParentId = null;
    if (isEq(c.fatherId, person.id)) {
      otherParentId = c.motherId;
    } else if (isEq(c.motherId, person.id)) {
      otherParentId = c.fatherId;
    }
    
    if (!otherParentId) {
      const otherRel = relationships.find(r => 
        r.type === 'child' && 
        isEq(r.personId, c.id) && 
        !isEq(r.relatedId, person.id)
      );
      if (otherRel) {
        otherParentId = otherRel.relatedId;
      }
    }
    
    const otherParentIdStr = otherParentId ? String(otherParentId) : null;
    if (otherParentIdStr && groupsMap.has(otherParentIdStr)) {
      groupsMap.get(otherParentIdStr).children.push(c);
    } else if (otherParentIdStr) {
      const otherSpouse = byId(otherParentIdStr, pMap);
      const g = { spouse: otherSpouse, spouseInfo: null, children: [c] };
      groupsMap.set(otherParentIdStr, g);
      childrenGroups.push(g);
    } else {
      unknownGroup.children.push(c);
    }
  });
  
  if (unknownGroup.children.length > 0) {
    childrenGroups.push(unknownGroup);
  }

  // Siblings: use childrenIndex for efficient lookup
  const siblingSet = new Map();
  if (father) {
    (cIdx.get(String(father.id)) || []).forEach(p => {
      if (!isEq(p.id, person.id)) siblingSet.set(String(p.id), p);
    });
  }
  if (mother) {
    (cIdx.get(String(mother.id)) || []).forEach(p => {
      if (!isEq(p.id, person.id)) siblingSet.set(String(p.id), p);
    });
  }
  const siblings = Array.from(siblingSet.values());

  const name = fullName(person);

  // Calculate Cousins
  const cousins1st = useMemo(() => {
    const parents = [person.fatherId, person.motherId].filter(Boolean).map(String);
    const grandparents = new Set();
    parents.forEach(pId => {
      const p = pMap.get(pId);
      if (p) {
        if (p.fatherId) grandparents.add(String(p.fatherId));
        if (p.motherId) grandparents.add(String(p.motherId));
      }
    });
    
    const auntsUncles = new Set();
    grandparents.forEach(gpId => {
      (cIdx.get(gpId) || []).forEach(child => {
        if (!parents.includes(String(child.id))) auntsUncles.add(String(child.id));
      });
    });

    const cousinsMap = new Map();
    auntsUncles.forEach(auId => {
      (cIdx.get(auId) || []).forEach(cousin => {
        if (String(cousin.id) !== String(person.id)) {
            cousinsMap.set(String(cousin.id), cousin);
        }
      });
    });
    return Array.from(cousinsMap.values()).sort((a, b) => fullName(a).localeCompare(fullName(b)));
  }, [person, pMap, cIdx]);

  const cousins2nd = useMemo(() => {
    const parents = [person.fatherId, person.motherId].filter(Boolean).map(String);
    const grandparents = new Set();
    parents.forEach(pId => {
      const p = pMap.get(pId);
      if (p) {
        if (p.fatherId) grandparents.add(String(p.fatherId));
        if (p.motherId) grandparents.add(String(p.motherId));
      }
    });
    
    const greatGrandparents = new Set();
    grandparents.forEach(gpId => {
      const gp = pMap.get(gpId);
      if (gp) {
        if (gp.fatherId) greatGrandparents.add(String(gp.fatherId));
        if (gp.motherId) greatGrandparents.add(String(gp.motherId));
      }
    });

    const greatAuntsUncles = new Set();
    greatGrandparents.forEach(ggpId => {
      (cIdx.get(ggpId) || []).forEach(child => {
        if (!grandparents.has(String(child.id))) greatAuntsUncles.add(String(child.id));
      });
    });

    const parentCousins = new Set();
    greatAuntsUncles.forEach(gauId => {
      (cIdx.get(gauId) || []).forEach(child => {
        parentCousins.add(String(child.id));
      });
    });

    const cousinsMap = new Map();
    parentCousins.forEach(pcId => {
      (cIdx.get(pcId) || []).forEach(cousin => {
         if (String(cousin.id) !== String(person.id)) {
           cousinsMap.set(String(cousin.id), cousin);
         }
      });
    });
    return Array.from(cousinsMap.values()).sort((a, b) => fullName(a).localeCompare(fullName(b)));
  }, [person, pMap, cIdx]);

  // Godparents
  const godFather = person.godFatherId ? byId(person.godFatherId, pMap) : null;
  const godMother = person.godMotherId ? byId(person.godMotherId, pMap) : null;

  // Grandparents
  const patGrandfather = person.paternal_grandfatherId ? byId(person.paternal_grandfatherId, pMap) : null;
  const patGrandmother = person.paternal_grandmotherId ? byId(person.paternal_grandmotherId, pMap) : null;
  const matGrandfather = person.maternal_grandfatherId ? byId(person.maternal_grandfatherId, pMap) : null;
  const matGrandmother = person.maternal_grandmotherId ? byId(person.maternal_grandmotherId, pMap) : null;
  const hasGrandparents = patGrandfather || patGrandmother || matGrandfather || matGrandmother;

  // Build life events timeline
  const lifeEvents = [];
  if (person.birthDate || person.birthPlace) {
    lifeEvents.push({ type: 'birth', icon: <CakeIcon className="pm-ev-icon" />, label: 'Nascimento', date: person.birthDate, place: person.birthPlace, color: '#589b67' });
  }
  if (person.baptismDate) {
    lifeEvents.push({ type: 'baptism', icon: <ChurchIcon className="pm-ev-icon" />, label: 'Batismo', date: person.baptismDate, place: null, color: '#8a68a0' });
  }
  allSpouses.forEach((sp, idx) => {
    lifeEvents.push({
      type: 'marriage',
      icon: <RingIcon className="pm-ev-icon" />,
      label: allSpouses.length > 1 ? `${idx+1}º Casamento` : 'Casamento',
      date: sp.marriageDate,
      place: sp.marriagePlace,
      color: '#8a68a0',
      extra: `c/ ${fullName(sp.person)}`
    });
  });
  if (allSpouses.length === 0 && (person.marriageDate || person.marriagePlace)) {
    lifeEvents.push({ type: 'marriage', icon: <RingIcon className="pm-ev-icon" />, label: 'Casamento', date: person.marriageDate, place: person.marriagePlace, color: '#8a68a0' });
  }
  if (person.deathDate || person.deathPlace) {
    const ageAtDeath = person.birthDate && person.deathDate ? calcAgeAtDeath(person.birthDate, person.deathDate) : null;
    const ageStr = ageAtDeath !== null ? ` (${ageAtDeath} anos)` : '';
    lifeEvents.push({ type: 'death', icon: <CrossIcon className="pm-ev-icon" />, label: `Falecimento${ageStr}`, date: person.deathDate, place: person.deathPlace, color: '#8c8b8b', extra: person.deathCause ? `Causa: ${person.deathCause}` : null });
  }

  // Family person chip renderer
  const PersonChip = ({ p, onClick, showYear }) => {
    if (!p) return null;
    const g = p.gender === 'F' ? 'f' : 'm';
    return (
      <div className={`pm-person-chip gender-${g}`} onClick={() => onClick && onClick(p)}>
        <div className="pm-chip-avatar-wrapper">
          {p.photo ? (
            <img src={`https://www.perelhalhistoria.pt/pessoas/${p.photo}`} alt="" className="pm-chip-photo" />
          ) : (
            <div className={`pm-chip-dot gender-${g}`} />
          )}
        </div>
        <span className="pm-chip-name">{fullName(p)}</span>
        {showYear && p.birthDate && <span className="pm-chip-year">{yearOf(p.birthDate)}</span>}
        <ChevronRightIcon className="pm-chip-arrow" />
      </div>
    );
  };

  return (
    <div className="fs-modal-overlay nav-profile-modal" onClick={onClose}>
      <div className="pm-modal" onClick={e => e.stopPropagation()}>
        
        {/* ═══ HEADER ═══ */}
        <div className="pm-header">
          <div style={{ position: 'absolute', top: '1rem', right: '1rem', display: 'flex', gap: '0.5rem', zIndex: 10 }}>
            <button 
              className="pm-close" 
              style={{ position: 'static' }} 
              onClick={() => {
                const url = `${window.location.origin}${window.location.pathname}#genealogy?person=${person.id}`;
                navigator.clipboard.writeText(url)
                  .then(() => alert('Link do perfil copiado com sucesso!'))
                  .catch(() => alert('Erro ao copiar link.'));
              }} 
              title="Partilhar Perfil"
            >
              <LinkIcon className="pm-close-icon" />
            </button>
            <button className="pm-close" style={{ position: 'static' }} onClick={onClose} title="Fechar">
              <XMarkIcon className="pm-close-icon" />
            </button>
          </div>
          
          <div className="pm-identity">
            <div 
              className={`pm-photo gender-${person.gender === 'F' ? 'f' : 'm'} ${person.photo ? 'pm-photo-clickable' : ''}`}
              onClick={person.photo ? () => setShowLightbox(true) : undefined}
              title={person.photo ? "Clique para ampliar" : undefined}
            >
              {person.photo
                ? <img src={`https://www.perelhalhistoria.pt/pessoas/${person.photo}`} alt={name} />
                : <span className="pm-photo-symbol">{person.gender === 'F' ? '♀' : '♂'}</span>
              }
            </div>
            <div className="pm-name-block">
              <h2 className="pm-name">{name}</h2>
              {person.alcunha && <span className="pm-alcunha">"{person.alcunha}"</span>}
              <div className="pm-life-span">
                {person.birthDate && <span>{fmt(person.birthDate)}</span>}
                {person.birthDate && person.deathDate && <span className="pm-dash">—</span>}
                {person.deathDate && <span>{fmt(person.deathDate)}</span>}
                {!person.birthDate && !person.deathDate && <span className="pm-unknown">Datas desconhecidas</span>}
              </div>
              {person.birthPlace && (
                <div className="pm-location-chip">
                  <MapPinIcon className="pm-loc-icon" />
                  <span>{person.birthPlace}</span>
                </div>
              )}
            </div>
          </div>

          {isAdmin && (
            <div className="pm-admin-actions">
              <button className="pm-btn-edit" onClick={() => onEdit(person)}>
                <PencilIcon className="pm-btn-icon" /> Editar
              </button>
              <button className="pm-btn-delete" onClick={() => { if(window.confirm('Apagar esta pessoa?')) onDelete(person.id); }}>
                <TrashIcon className="pm-btn-icon" /> Apagar
              </button>
            </div>
          )}
          
          {/* ═══ VIEW TREE ACTION ═══ */}
          <div className="pm-view-tree-action" style={{ marginTop: '1.5rem', textAlign: 'center' }}>
            <button 
              className="btn-primary-ios" 
              style={{ width: '100%', padding: '0.8rem', fontSize: '1rem' }} 
              onClick={() => onOpenTree && onOpenTree(person)}
            >
              Ver árvore
            </button>
          </div>
        </div>

        {/* ═══ BODY ═══ */}
        <div className="pm-body">

          {/* ─── TIMELINE ─── */}
          {lifeEvents.length > 0 && (
            <section className="pm-section">
              <h4 className="pm-section-title">
                <CalendarDaysIcon className="pm-section-icon" />
                Cronologia de Vida
              </h4>
              <div className="pm-timeline">
                {lifeEvents.map((ev, i) => (
                  <div className="pm-tl-event" key={`${ev.type}-${i}`}>
                    <div className="pm-tl-dot-col">
                      <div className="pm-tl-dot" style={{ background: ev.color }}>{ev.icon}</div>
                      {i < lifeEvents.length - 1 && <div className="pm-tl-line" />}
                    </div>
                    <div className="pm-tl-content">
                      <div className="pm-tl-label" style={{ color: ev.color }}>{ev.label}</div>
                      <div className="pm-tl-details">
                        {ev.date && <span className="pm-tl-date">{fmt(ev.date)}</span>}
                        {ev.place && (
                          <span className="pm-tl-place">
                            <MapPinIcon className="pm-tl-place-icon" />{ev.place}
                          </span>
                        )}
                      </div>
                      {ev.extra && <div className="pm-tl-extra">{ev.extra}</div>}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* ─── NOTES ─── */}
          {person.notes && (
            <section className="pm-section pm-notes-section">
              <div className="pm-notes-content">
                <strong>Notas:</strong> {person.notes}
              </div>
            </section>
          )}

          {/* ─── BIOGRAPHY ─── */}
          {person.biography && (
            <section className="pm-section">
              <h4 className="pm-section-title" onClick={() => setBioExpanded(!bioExpanded)} style={{ cursor: 'pointer' }}>
                <DocumentTextIcon className="pm-section-icon" />
                Biografia
                <ChevronDownIcon className={`pm-section-chevron ${bioExpanded ? 'open' : ''}`} />
              </h4>
              {bioExpanded && (
                <div className="pm-bio-text">
                  {person.biography.split('\n').map((para, i) => <p key={i}>{para}</p>)}
                </div>
              )}
            </section>
          )}

          {/* ─── FAMILY ─── */}
          <section className="pm-section">
            <h4 className="pm-section-title">
              <UserGroupIcon className="pm-section-icon" />
              Família
            </h4>

            <div className="pm-family-grid">
              {/* ── Parents ── */}
              {(father || mother) && (
                <div className="pm-fam-card">
                  <div className="pm-fam-card-header">
                    <span className="pm-fam-card-label">Pais</span>
                    <span className="pm-fam-badge">{[father, mother].filter(Boolean).length}</span>
                  </div>
                  <div className="pm-fam-card-body">
                    {father && <PersonChip p={father} onClick={onNavigate} />}
                    {mother && <PersonChip p={mother} onClick={onNavigate} />}
                  </div>
                </div>
              )}

              {/* ── Grandparents ── */}
              {hasGrandparents && (
                <div className="pm-fam-card">
                  <div className="pm-fam-card-header">
                    <span className="pm-fam-card-label">Avós</span>
                    <span className="pm-fam-badge">{[patGrandfather, patGrandmother, matGrandfather, matGrandmother].filter(Boolean).length}</span>
                  </div>
                  <div className="pm-fam-card-body">
                    {(patGrandfather || patGrandmother) && (
                      <div className="pm-fam-sub-group">
                        <span className="pm-fam-sub-label">Paternos</span>
                        {patGrandfather && <PersonChip p={patGrandfather} onClick={onNavigate} />}
                        {patGrandmother && <PersonChip p={patGrandmother} onClick={onNavigate} />}
                      </div>
                    )}
                    {(matGrandfather || matGrandmother) && (
                      <div className="pm-fam-sub-group">
                        <span className="pm-fam-sub-label">Maternos</span>
                        {matGrandfather && <PersonChip p={matGrandfather} onClick={onNavigate} />}
                        {matGrandmother && <PersonChip p={matGrandmother} onClick={onNavigate} />}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ── Spouses ── */}
              {allSpouses.length > 0 && (
                <div className="pm-fam-card">
                  <div className="pm-fam-card-header">
                    <span className="pm-fam-card-label">{allSpouses.length > 1 ? 'Cônjuges' : 'Cônjuge'}</span>
                    <span className="pm-fam-badge">{allSpouses.length}</span>
                  </div>
                  <div className="pm-fam-card-body">
                    {allSpouses.map((sp, idx) => (
                      <div key={sp.person.id} className="pm-spouse-entry">
                        <PersonChip p={sp.person} onClick={onNavigate} />
                        {(sp.marriageDate || sp.marriagePlace) && (
                          <div className="pm-spouse-meta">
                            {sp.marriageDate && <span>{fmt(sp.marriageDate)}</span>}
                            {sp.marriagePlace && <span><MapPinIcon className="pm-tl-place-icon" />{sp.marriagePlace}</span>}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ── Children (grouped by spouse) ── */}
              {childrenGroups.map((group, gIdx) => {
                if (group.children.length === 0) return null;
                let groupTitle = 'Filhos';
                if (group.spouse) {
                  groupTitle = `Filhos c/ ${fullName(group.spouse)}`;
                } else if (childrenGroups.some(g => g.spouse && g.children.length > 0)) {
                  groupTitle = 'Outros Filhos';
                }

                return (
                  <div className="pm-fam-card" key={group.spouse ? String(group.spouse.id) : `unknown-${gIdx}`}>
                    <div className="pm-fam-card-header">
                      <span className="pm-fam-card-label">{groupTitle}</span>
                      <span className="pm-fam-badge">{group.children.length}</span>
                    </div>
                    <div className="pm-fam-card-body">
                      {group.children.map(c => (
                        <PersonChip key={c.id} p={c} onClick={onNavigate} showYear />
                      ))}
                    </div>
                  </div>
                );
              })}

              {/* ── Siblings ── */}
              {siblings.length > 0 && (
                <div className="pm-fam-card">
                  <div className="pm-fam-card-header">
                    <span className="pm-fam-card-label">Irmãos</span>
                    <span className="pm-fam-badge">{siblings.length}</span>
                  </div>
                  <div className="pm-fam-card-body">
                    {siblings.map(s => (
                      <PersonChip key={s.id} p={s} onClick={onNavigate} showYear />
                    ))}
                  </div>
                </div>
              )}

              {/* ── Godparents ── */}
              {(godFather || godMother) && (
                <div className="pm-fam-card">
                  <div className="pm-fam-card-header">
                    <span className="pm-fam-card-label">Padrinhos</span>
                    <span className="pm-fam-badge">{[godFather, godMother].filter(Boolean).length}</span>
                  </div>
                  <div className="pm-fam-card-body">
                    {godFather && <PersonChip p={godFather} onClick={onNavigate} />}
                    {godMother && <PersonChip p={godMother} onClick={onNavigate} />}
                  </div>
                </div>
              )}

              {/* ── Cousins ── */}
              {(cousins1st.length > 0 || cousins2nd.length > 0) && (
                <div className="pm-fam-card">
                  <div className="pm-fam-card-header">
                    <span className="pm-fam-card-label">Primos</span>
                    <span className="pm-fam-badge">{cousins1st.length + cousins2nd.length}</span>
                  </div>
                  <div className="pm-fam-card-body">
                    {cousins1st.length > 0 && (
                      <div className="pm-fam-sub-group">
                        <div className="pm-cousin-toggle" onClick={() => setShowCousins1(!showCousins1)}>
                          <span className="pm-fam-sub-label">1º Grau</span>
                          <span className="pm-fam-badge sm">{cousins1st.length}</span>
                          <ChevronDownIcon className={`pm-section-chevron sm ${showCousins1 ? 'open' : ''}`} />
                        </div>
                        {showCousins1 && (
                          <div className="pm-cousin-list">
                            {cousins1st.map(c => (
                              <PersonChip key={c.id} p={c} onClick={(p) => { setShowCousins1(false); onNavigate(p); }} showYear />
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    {cousins2nd.length > 0 && (
                      <div className="pm-fam-sub-group">
                        <div className="pm-cousin-toggle" onClick={() => setShowCousins2(!showCousins2)}>
                          <span className="pm-fam-sub-label">2º Grau</span>
                          <span className="pm-fam-badge sm">{cousins2nd.length}</span>
                          <ChevronDownIcon className={`pm-section-chevron sm ${showCousins2 ? 'open' : ''}`} />
                        </div>
                        {showCousins2 && (
                          <div className="pm-cousin-list">
                            {cousins2nd.map(c => (
                              <PersonChip key={c.id} p={c} onClick={(p) => { setShowCousins2(false); onNavigate(p); }} showYear />
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* ─── FACTS & SOURCES ─── */}
          <FactsSection pessoaId={person.id} />

        </div>
      </div>

      {showLightbox && person.photo && (
        <div className="pm-lightbox" onClick={() => setShowLightbox(false)}>
          <div className="pm-lightbox-content" onClick={e => e.stopPropagation()}>
            <button className="pm-lightbox-close" onClick={() => setShowLightbox(false)}>×</button>
            <img 
              className="pm-lightbox-img" 
              src={`https://www.perelhalhistoria.pt/pessoas/${person.photo}`} 
              alt={name} 
              onClick={() => setShowLightbox(false)} 
              title="Clique para fechar"
            />
            <div className="pm-lightbox-caption">{name}</div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---- Main Component --------------------------------------------------------
function GenealogyTree(props) {
  const { isAdmin } = useAuth();
  const { people, relationships, selectedPerson, onSelectPerson, onDeletePerson, onEditPerson, onAddPerson, onAddRelationship, onDeleteRelationship } = props;

  const [treeFocusId, setTreeFocusId] = useState(null);
  const [drawerPersonId, setDrawerPersonId] = useState(null);
  const [expandedNodes, setExpandedNodes] = useState(new Set());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const treeContainerRef = useRef(null);
  
  const [showAddPersonForm, setShowAddPersonForm] = useState(false);
  const [showRelationForm, setShowRelationForm] = useState(false);
  const [showStatistics, setShowStatistics] = useState(false);

  // ── Birth Year Browser state persistence (back navigation) ──
  const [bybState, setBybState] = useState(null); // { decade, year }
  const [bybCameFrom, setBybCameFrom] = useState(false); // true if user navigated from BYB

  // ── View Mode states (Landscape vs Pedigree/Vertical) ──
  const [viewMode, setViewMode] = useState('landscape');
  const [viewSelectorOpen, setViewSelectorOpen] = useState(false);
  const viewSelectorRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (viewSelectorRef.current && !viewSelectorRef.current.contains(event.target)) {
        setViewSelectorOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Center the tree on the focus node
  const centerOnFocus = useCallback(() => {
    setTimeout(() => {
      const focusEl = document.getElementById('node-focus');
      const wrapper = treeContainerRef.current?.querySelector('.fs-canvas-wrapper');
      if (!focusEl || !wrapper) return;
      const wrapperRect = wrapper.getBoundingClientRect();
      const focusRect = focusEl.getBoundingClientRect();
      // Calculate scroll to center the focus node
      const scrollLeft = wrapper.scrollLeft + (focusRect.left + focusRect.width / 2) - (wrapperRect.left + wrapperRect.width / 2);
      const scrollTop = wrapper.scrollTop + (focusRect.top + focusRect.height / 2) - (wrapperRect.top + wrapperRect.height / 2);
      wrapper.scrollTo({ left: Math.max(0, scrollLeft), top: Math.max(0, scrollTop), behavior: 'smooth' });
    }, 150); // Small delay for fullscreen transition to complete
  }, []);

  // Fullscreen API
  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      const el = treeContainerRef.current || document.documentElement;
      el.requestFullscreen?.().then(() => { setIsFullscreen(true); centerOnFocus(); }).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => { setIsFullscreen(false); centerOnFocus(); }).catch(() => {});
    }
  }, [centerOnFocus]);

  useEffect(() => {
    const handler = () => { setIsFullscreen(!!document.fullscreenElement); centerOnFocus(); };
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, [centerOnFocus]);

  // ── Performance Maps (O(1) lookups instead of O(n) scans) ──
  const peopleMap = useMemo(() => {
    const m = new Map();
    people.forEach(p => m.set(String(p.id), p));
    return m;
  }, [people]);

  const childrenIndex = useMemo(() => {
    const idx = new Map();
    people.forEach(p => {
      [p.fatherId, p.motherId].filter(Boolean).forEach(pid => {
        const key = String(pid);
        if (!idx.has(key)) idx.set(key, []);
        idx.get(key).push(p);
      });
    });
    return idx;
  }, [people]);

  const focusPerson = treeFocusId ? peopleMap.get(String(treeFocusId)) || null : null;
  const drawerPerson = drawerPersonId ? peopleMap.get(String(drawerPersonId)) || null : null;

  useEffect(() => {
    if (selectedPerson && selectedPerson.id && selectedPerson.id !== treeFocusId) {
      setTreeFocusId(selectedPerson.id);
    }
  }, [selectedPerson]);

  // Centra a árvore sempre que a pessoa focada muda (ou a árvore é aberta)
  useEffect(() => {
    if (treeFocusId) {
      centerOnFocus();
    }
  }, [treeFocusId, centerOnFocus]);

  const handleSetFocus = useCallback((person) => {
    if (!person) return;
    setTreeFocusId(person.id);
    setExpandedNodes(new Set()); // Reset expanded branches when changing focus
    onSelectPerson(person); 
  }, [onSelectPerson]);

  // Called when user selects a person from BirthYearBrowser
  const handleBybSelect = useCallback((person) => {
    if (!person) return;
    setBybCameFrom(true);
    handleOpenProfile(person);
  }, []);

  // Go back to landing view (preserving BYB state)
  const handleBackToBYB = useCallback(() => {
    setTreeFocusId(null);
    setExpandedNodes(new Set());
    // bybState is preserved — BirthYearBrowser will restore decade/year
  }, []);

  const handleToggleExpand = useCallback((nodeKey) => {
    setExpandedNodes(prev => {
      const next = new Set(prev);
      if (next.has(nodeKey)) {
        // Collapse: remove this node and all its children
        for (const key of next) {
          if (key === nodeKey || key.startsWith(nodeKey + '-')) next.delete(key);
        }
      } else {
        next.add(nodeKey);
      }
      return next;
    });
  }, []);

  const handleOpenProfile = (person) => {
    if (!person) return;
    setDrawerPersonId(person.id);
  };

  const handleDeleteFromTree = (id) => {
    onDeletePerson(id);
    setDrawerPersonId(null);
    if (treeFocusId === id) setTreeFocusId(null);
  };

  const handleAddPersonSuccess = (personData) => {
    onAddPerson(personData);
    setShowAddPersonForm(false);
  };

  if (showAddPersonForm) {
    return (
      <div className="genealogy-tree fs-landing-view">
        <div className="tree-view-header" style={{ marginBottom: '1rem' }}>
          <button className="btn-back" onClick={() => setShowAddPersonForm(false)}>Voltar</button>
          <h2 className="tree-view-title">Adicionar Nova Pessoa</h2>
        </div>
        <PersonForm onAddPerson={handleAddPersonSuccess} existingPeople={people} />
      </div>
    );
  }

  if (showRelationForm) {
    return (
      <div className="genealogy-tree fs-landing-view">
        <div className="tree-view-header" style={{ marginBottom: '1rem' }}>
          <button className="btn-back" onClick={() => setShowRelationForm(false)}>Voltar</button>
          <h2 className="tree-view-title">Gerir Relações</h2>
        </div>
        <RelationshipForm people={people} relationships={relationships} onAddRelationship={onAddRelationship} onDeleteRelationship={onDeleteRelationship} />
      </div>
    );
  }

  if (focusPerson) {
    return (
      <div className={`genealogy-tree ${isFullscreen ? 'is-fullscreen' : ''}`} ref={treeContainerRef}>
        <div className="fs-topbar">
          {bybCameFrom && (
            <button className="byb-back-btn" onClick={handleBackToBYB} title="Voltar à lista de nascimentos">
              <CalendarDaysIcon />
              Nascimentos {bybState?.year || ''}
            </button>
          )}
          <div className="fs-view-selector-container" ref={viewSelectorRef} style={{ position: 'relative' }}>
            <div className="fs-control-btn fs-view-selector" onClick={() => setViewSelectorOpen(!viewSelectorOpen)} title="Alternar Layout">
              {viewMode === 'landscape' ? (
                <>
                  <LandscapeTreeIcon style={{ width: '18px', height: '18px', marginRight: '0.4rem' }} strokeWidth={2} />
                  <span>Paisagem ⌄</span>
                </>
              ) : (
                <>
                  <VerticalTreeIcon style={{ width: '18px', height: '18px', marginRight: '0.4rem' }} strokeWidth={2} />
                  <span>Vertical ⌄</span>
                </>
              )}
            </div>
            {viewSelectorOpen && (
              <div className="fs-view-dropdown">
                <div 
                  className={`fs-view-dropdown-item ${viewMode === 'landscape' ? 'active' : ''}`}
                  onClick={() => { setViewMode('landscape'); setViewSelectorOpen(false); }}
                >
                  <LandscapeTreeIcon style={{ width: '16px', height: '16px', marginRight: '0.5rem' }} strokeWidth={2} />
                  Paisagem
                </div>
                <div 
                  className={`fs-view-dropdown-item ${viewMode === 'vertical' ? 'active' : ''}`}
                  onClick={() => { setViewMode('vertical'); setViewSelectorOpen(false); }}
                >
                  <VerticalTreeIcon style={{ width: '16px', height: '16px', marginRight: '0.5rem' }} strokeWidth={2} />
                  Vertical
                </div>
              </div>
            )}
          </div>
          <div className="fs-control-btn" onClick={() => { setTreeFocusId(null); setExpandedNodes(new Set()); setBybCameFrom(false); }} title="Menu Iniciar">
            <HomeIcon style={{ width: '18px', height: '18px' }} strokeWidth={2} />
          </div>
          <div className="fs-control-btn" title={isFullscreen ? 'Sair do ecrã inteiro' : 'Ecrã inteiro'} onClick={toggleFullscreen}>
            {isFullscreen ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 14h6v6m10-10h-6V4M4 10h6V4m10 10h-6v6"/></svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>
            )}
          </div>
        </div>

        {viewMode === 'landscape' ? (
          <FamilyLandscapeTree 
            rootPerson={focusPerson} 
            people={people} 
            relationships={relationships} 
            onSetFocus={handleSetFocus}
            onOpenProfile={handleOpenProfile}
            isAdmin={isAdmin}
            peopleMap={peopleMap}
            childrenIndex={childrenIndex}
            expandedNodes={expandedNodes}
            onToggleExpand={handleToggleExpand}
          />
        ) : (
          <FamilyVerticalTree
            rootPerson={focusPerson}
            people={people}
            relationships={relationships}
            onSetFocus={handleSetFocus}
            onOpenProfile={handleOpenProfile}
            isAdmin={isAdmin}
            peopleMap={peopleMap}
            childrenIndex={childrenIndex}
            expandedNodes={expandedNodes}
            onToggleExpand={handleToggleExpand}
          />
        )}

        {drawerPerson && (
          <ProfileModal
            person={drawerPerson} 
            people={people} 
            relationships={relationships}
            peopleMap={peopleMap}
            childrenIndex={childrenIndex}
            onClose={() => setDrawerPersonId(null)}
            onEdit={onEditPerson}
            onDelete={handleDeleteFromTree}
            onNavigate={(p) => {
              handleOpenProfile(p);
            }}
            onOpenTree={(p) => {
              handleSetFocus(p);
              setDrawerPersonId(null);
            }}
          />
        )}
      </div>
    );
  }

  return (
    <div className="genealogy-tree fs-landing-view">
      {isAdmin && (
        <div className="genea-admin-bar">
          <button className="btn-primary-ios" onClick={() => setShowAddPersonForm(true)}><PlusIcon className="icon-inline" /> Nova Pessoa</button>
          <button className="btn-secondary-ios" onClick={() => setShowRelationForm(true)}><LinkIcon className="icon-inline" /> Relações</button>
          <div className="genea-stat"><UserGroupIcon className="icon-inline" /> <strong>{people.length}</strong> registos</div>
        </div>
      )}

      <div className="genea-stats-btn-row">
        <button className="btn-statistics-toggle" onClick={() => setShowStatistics(!showStatistics)}>
          <ChartBarIcon className="icon-inline" />
          {showStatistics ? 'Voltar' : 'Estatísticas'}
        </button>
      </div>

      {showStatistics ? (
        <Statistics people={people} relationships={relationships} />
      ) : (
        <>
          <SearchBar people={people} onSelectPerson={handleOpenProfile} />
          <TodayCards people={people} onSelectPerson={handleOpenProfile} />
          <BirthYearBrowser people={people} onSelectPerson={handleBybSelect} savedState={bybState} onSaveState={setBybState} />
          <RecentAddedSection people={people} onSelectPerson={handleOpenProfile} />
          <PeopleWithPhotosSection people={people} onSelectPerson={handleOpenProfile} />
        </>
      )}

      {drawerPerson && (
        <ProfileModal
          person={drawerPerson} 
          people={people} 
          relationships={relationships}
          peopleMap={peopleMap}
          childrenIndex={childrenIndex}
          onClose={() => setDrawerPersonId(null)}
          onEdit={onEditPerson}
          onDelete={handleDeleteFromTree}
          onNavigate={(p) => {
            handleOpenProfile(p);
          }}
          onOpenTree={(p) => {
            handleSetFocus(p);
            setDrawerPersonId(null);
          }}
        />
      )}
    </div>
  );
}

export default GenealogyTree;
