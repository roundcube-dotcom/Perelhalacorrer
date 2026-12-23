import React, { useState, useMemo, useEffect, useRef } from 'react'
import {
  CalendarDaysIcon,
  ChevronRightIcon,
  HandRaisedIcon,
  XMarkIcon,
} from './Icons'
import { CakeIcon, RingIcon, CrossIcon } from './Icons'
import '../styles/BirthYearBrowser.css'

const fullName = (p) => [p.name, p.surname].filter(Boolean).join(' ')
const fmt = (d) => {
  if (!d) return null
  try {
    return new Date(d + (d.includes('T') ? '' : 'T12:00:00')).toLocaleDateString('pt-PT')
  } catch {
    return d
  }
}
const yearOf = (d) => {
  if (!d) return null
  try {
    return new Date(d).getFullYear()
  } catch {
    return null
  }
}

export default function BirthYearBrowser({ people, onSelectPerson, savedState, onSaveState }) {
  const [selectedCentury, setSelectedCentury] = useState(savedState?.century ?? null)
  const [selectedDecade, setSelectedDecade] = useState(savedState?.decade ?? null)
  const [selectedYear, setSelectedYear] = useState(savedState?.year ?? null)
  const [showModal, setShowModal] = useState(false)
  const sectionRef = useRef(null)

  useEffect(() => {
    if (onSaveState) {
      onSaveState({ century: selectedCentury, decade: selectedDecade, year: selectedYear })
    }
  }, [selectedCentury, selectedDecade, selectedYear, onSaveState])

  const { yearMap, centuries, decades } = useMemo(() => {
    const yMap = new Map()
    people.forEach(p => {
      const y = yearOf(p.birthDate)
      if (y && y > 1500 && y < 2100) {
        if (!yMap.has(y)) yMap.set(y, [])
        yMap.get(y).push(p)
      }
    })
    yMap.forEach((list) => {
      list.sort((a, b) => fullName(a).localeCompare(fullName(b), 'pt'))
    })
    const allYears = Array.from(yMap.keys()).sort((a, b) => a - b)
    
    const decSet = new Set()
    allYears.forEach(y => decSet.add(Math.floor(y / 10) * 10))
    
    const cenSet = new Set()
    allYears.forEach(y => cenSet.add(Math.floor(y / 100) * 100))

    return {
      yearMap: yMap,
      decades: Array.from(decSet).sort((a, b) => a - b),
      centuries: Array.from(cenSet).sort((a, b) => a - b),
    }
  }, [people])

  const peopleMap = useMemo(() => {
    const m = new Map()
    people.forEach(p => m.set(String(p.id), p))
    return m
  }, [people])

  const decadesInCentury = useMemo(() => {
    if (selectedCentury === null) return []
    return Array.from({ length: 10 }, (_, i) => selectedCentury + i * 10)
      .filter(d => decades.includes(d))
  }, [selectedCentury, decades])

  const yearsInDecade = useMemo(() => {
    if (selectedDecade === null) return []
    return Array.from({ length: 10 }, (_, i) => selectedDecade + i)
      .filter(y => yearMap.has(y))
  }, [selectedDecade, yearMap])

  const peopleInYear = useMemo(() => {
    if (selectedYear === null) return []
    return yearMap.get(selectedYear) || []
  }, [selectedYear, yearMap])

  const handleCenturyClick = (cen) => {
    if (selectedCentury === cen) {
      setSelectedCentury(null)
      setSelectedDecade(null)
      setSelectedYear(null)
    } else {
      setSelectedCentury(cen)
      setSelectedDecade(null)
      setSelectedYear(null)
    }
  }

  const handleDecadeClick = (dec) => {
    if (selectedDecade === dec) {
      setSelectedDecade(null)
      setSelectedYear(null)
    } else {
      setSelectedDecade(dec)
      setSelectedYear(null)
    }
  }

  const handleYearClick = (yr) => {
    setSelectedYear(yr)
    setShowModal(true)
  }

  const handleSelectPerson = (person) => {
    // We do NOT close the modal here because ProfileModal acts as a full-screen overlay over it.
    // When the user closes the ProfileModal, they will return to this list exactly as they left it.
    onSelectPerson(person)
  }

  const getParentNames = (person) => {
    const father = person.fatherId ? peopleMap.get(String(person.fatherId)) : null
    const mother = person.motherId ? peopleMap.get(String(person.motherId)) : null
    return { father, mother }
  }

  if (centuries.length === 0) {
    return (
      <div className="byb-section" ref={sectionRef}>
        <div className="byb-header">
          <div className="byb-header-icon">
            <CalendarDaysIcon className="byb-hero-icon" />
          </div>
          <div>
            <h3>Nascimentos por Ano</h3>
            <p>Escolha um ano para ver quem nasceu</p>
          </div>
        </div>
        <div className="byb-no-years">
          <CalendarDaysIcon className="byb-no-years-icon" />
          <span>Nenhuma data de nascimento registada.</span>
        </div>
      </div>
    )
  }

  return (
    <div className="byb-section" ref={sectionRef}>
      <div className="byb-header">
        <div className="byb-header-icon">
          <CalendarDaysIcon className="byb-hero-icon" />
        </div>
        <div>
          <h3>Nascimentos por Ano</h3>
          <p>Escolha um século, década e ano para pesquisar registos</p>
        </div>
      </div>

      <div className="byb-year-selector">
        <div className="byb-decade-nav">
          {centuries.map(cen => (
            <button
              key={cen}
              className={`byb-decade-btn ${selectedCentury === cen ? 'active' : ''}`}
              onClick={() => handleCenturyClick(cen)}
            >
              {cen}s
            </button>
          ))}
        </div>

        {selectedCentury !== null && (
          <div className="byb-decade-nav" style={{ marginTop: '1rem', borderTop: '1px solid #e2e8f0', paddingTop: '1rem' }}>
            {decadesInCentury.map(dec => (
              <button
                key={dec}
                className={`byb-decade-btn ${selectedDecade === dec ? 'active' : ''}`}
                onClick={() => handleDecadeClick(dec)}
              >
                {dec}s
              </button>
            ))}
          </div>
        )}

        {selectedDecade !== null && (
          <div className="byb-year-pills" style={{ marginTop: '1rem', borderTop: '1px solid #e2e8f0', paddingTop: '1rem' }}>
            {yearsInDecade.map(yr => {
              const count = (yearMap.get(yr) || []).length
              return (
                <button
                  key={yr}
                  className={`byb-year-pill ${selectedYear === yr ? 'active' : ''}`}
                  onClick={() => handleYearClick(yr)}
                >
                  {yr}
                  <span className="byb-count">{count}</span>
                </button>
              )
            })}
            {yearsInDecade.length === 0 && (
              <span style={{ fontSize: '0.8rem', color: '#94a3b8', padding: '0.3rem' }}>
                Nenhum nascimento registado nesta década.
              </span>
            )}
          </div>
        )}
      </div>

      {selectedCentury === null && (
        <div className="byb-prompt" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '2rem', color: 'var(--text-muted)', fontSize: '0.9rem', gap: '1rem' }}>
          <HandRaisedIcon className="byb-prompt-hero-icon" />
          <span>Seleccione um século acima para começar</span>
        </div>
      )}

      {/* MODAL */}
      {showModal && selectedYear !== null && (
        <div className="fs-modal-overlay byb-modal-overlay" onClick={() => setShowModal(false)}>
          <div className="byb-results-modal" onClick={e => e.stopPropagation()}>
            <div className="byb-results-header">
              <div>
                <span className="byb-results-title">Nascidos em {selectedYear}</span>
                <span className="byb-results-count" style={{ display: 'block', fontSize: '0.9rem', color: '#64748b', marginTop: '0.2rem' }}>
                  {peopleInYear.length} {peopleInYear.length === 1 ? 'pessoa' : 'pessoas'}
                </span>
              </div>
              <button className="pm-close" style={{ position: 'static' }} onClick={() => setShowModal(false)} title="Fechar">
                <XMarkIcon className="pm-close-icon" />
              </button>
            </div>

            <div className="byb-person-list" style={{ padding: '1.25rem 1.5rem', overflowY: 'auto', flex: '1' }}>
              {peopleInYear.map(person => {
                const { father, mother } = getParentNames(person)
                const gClass = person.gender === 'F' ? 'gender-f' : 'gender-m'

                return (
                  <div
                    key={person.id}
                    className={`byb-person-card ${gClass}`}
                    onClick={() => handleSelectPerson(person)}
                  >
                    <div className={`byb-person-avatar ${gClass}`}>
                      {person.photo
                        ? <img src={`https://www.perelhalhistoria.pt/pessoas/${person.photo}`} alt="" />
                        : person.gender === 'F' ? '♀' : '♂'
                      }
                    </div>
                    <div className="byb-person-info">
                      <div className="byb-person-name">
                        {fullName(person)}
                        {person.alcunha && <span className="byb-person-alcunha">"{person.alcunha}"</span>}
                      </div>
                      {(father || mother) && (
                        <div className="byb-person-parents">
                          {father && (
                            <><span className="byb-parent-label">Pai:</span><span>{fullName(father)}</span></>
                          )}
                          {father && mother && <span>·</span>}
                          {mother && (
                            <><span className="byb-parent-label">Mãe:</span><span>{fullName(mother)}</span></>
                          )}
                        </div>
                      )}
                      <div className="byb-person-dates">
                        {person.birthDate && (
                          <span className="byb-date-tag birth">
                            <CakeIcon className="byb-date-icon" />
                            {fmt(person.birthDate)}
                          </span>
                        )}
                        {person.marriageDate && (
                          <span className="byb-date-tag marriage">
                            <RingIcon className="byb-date-icon" />
                            {fmt(person.marriageDate)}
                          </span>
                        )}
                        {person.deathDate && (
                          <span className="byb-date-tag death">
                            <CrossIcon className="byb-date-icon" />
                            {fmt(person.deathDate)}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="byb-view-tree-arrow">
                      <ChevronRightIcon className="byb-arrow-icon" />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
