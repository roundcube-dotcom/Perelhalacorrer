import React, { useState, useEffect, useRef } from 'react'
import '../styles/PersonSelect.css'

export default function PersonSelect({ value, onChange, people, label, name, placeholder, disabled }) {
  const [isOpen, setIsOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const containerRef = useRef(null)

  // Find the selected person object for initial display
  const selectedPerson = people.find(p => String(p.id) === String(value))
  const [displayValue, setDisplayValue] = useState(selectedPerson ? getPersonLabel(selectedPerson) : '')

  useEffect(() => {
    const selected = people.find(p => String(p.id) === String(value))
    if (selected && !isOpen) {
      setDisplayValue(getPersonLabel(selected))
      setSearchTerm('')
    } else if (!value && !isOpen) {
      setDisplayValue('')
      setSearchTerm('')
    }
  }, [value, people, isOpen])

  // Handle outside clicks to close the dropdown
  useEffect(() => {
    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false)
        if (value) {
          const selected = people.find(p => String(p.id) === String(value))
          setDisplayValue(selected ? getPersonLabel(selected) : '')
        } else {
          setDisplayValue('')
        }
        setSearchTerm('')
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [value, people])

  function getPersonLabel(p) {
    if (!p) return ''
    const fullName = `${p.name} ${p.surname || ''}`.trim()
    const birthYear = p.birthDate ? p.birthDate.split('-')[0] : '?'
    const deathYear = p.deathDate ? p.deathDate.split('-')[0] : (p.deathDate === '' ? '' : '?')

    // If both dates are missing, just show the name
    if (birthYear === '?' && deathYear === '?') return fullName
    
    // If only birth is known
    if (deathYear === '') return `${fullName} (*${birthYear})`
    if (deathYear === '?') return `${fullName} (n. ${birthYear})`

    return `${fullName} (${birthYear} - ${deathYear})`
  }

  function getPersonDetails(p, peopleList) {
    if (!p) return null;
    const details = [];
    
    if (p.spouseId) {
      const spouse = peopleList.find(x => String(x.id) === String(p.spouseId));
      if (spouse) {
        details.push(`Cônjuge: ${spouse.name} ${spouse.surname || ''}`.trim());
      }
    }
    
    if (p.fatherId || p.motherId) {
      const parents = [];
      if (p.fatherId) {
        const father = peopleList.find(x => String(x.id) === String(p.fatherId));
        if (father) parents.push(`${father.name} ${father.surname || ''}`.trim());
      }
      if (p.motherId) {
        const mother = peopleList.find(x => String(x.id) === String(p.motherId));
        if (mother) parents.push(`${mother.name} ${mother.surname || ''}`.trim());
      }
      if (parents.length > 0) {
        details.push(`Pais: ${parents.join(' e ')}`);
      }
    }
    
    return details.length > 0 ? details.join(' • ') : null;
  }

  const normalizeText = (text) => text ? text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase() : "";

  const filteredPeople = people.filter(p => {
    const labelLower = normalizeText(getPersonLabel(p));
    const searchLower = normalizeText(searchTerm);
    const searchParts = searchLower.split(/[\s,.-]+/).filter(Boolean);
    
    return searchParts.every(part => labelLower.includes(part));
  })

  // Limit to 50 results to keep the UI snappy
  const displayedPeople = filteredPeople.slice(0, 50)

  const handleSelect = (personId) => {
    onChange({ target: { name, value: personId } })
    setIsOpen(false)
    setSearchTerm('')
    const selected = people.find(p => String(p.id) === String(personId))
    setDisplayValue(selected ? getPersonLabel(selected) : '')
  }

  const handleClear = (e) => {
    e.stopPropagation()
    onChange({ target: { name, value: '' } })
    setDisplayValue('')
    setSearchTerm('')
    if (isOpen) {
      // Focus input again
      const input = containerRef.current?.querySelector('input')
      if (input) input.focus()
    }
  }

  return (
    <div className={`person-select-container ${disabled ? 'disabled' : ''}`} ref={containerRef}>
      {label && <label>{label}</label>}
      
      <div className="person-select-input-wrapper">
        <input
          type="text"
          className="person-select-input"
          placeholder={placeholder || "Pesquisar pessoa..."}
          value={isOpen ? searchTerm : displayValue}
          disabled={disabled}
          onChange={(e) => setSearchTerm(e.target.value)}
          onFocus={() => {
            if (!disabled) {
              setIsOpen(true)
              if (value) {
                // Keep the display value visible in placeholder, but clear input for searching
                setSearchTerm(displayValue) 
              } else {
                setSearchTerm('')
              }
            }
          }}
          autoComplete="off"
        />
        
        {value && !disabled && (
          <button type="button" className="btn-clear-select" onClick={handleClear} title="Limpar selecção">
            &times;
          </button>
        )}
        
        <div className="select-arrow">&#9662;</div>
      </div>

      {isOpen && !disabled && (
        <ul className="person-select-dropdown">
          {displayedPeople.length === 0 ? (
            <li className="person-select-empty">Nenhuma pessoa encontrada...</li>
          ) : (
            displayedPeople.map(person => {
              const details = getPersonDetails(person, people);
              return (
                <li 
                  key={person.id} 
                  className={`person-select-option ${String(person.id) === String(value) ? 'selected' : ''}`}
                  onClick={() => handleSelect(person.id)}
                >
                  <div className="person-select-primary">{getPersonLabel(person)}</div>
                  {details && <div className="person-select-secondary">{details}</div>}
                </li>
              )
            })
          )}
          {filteredPeople.length > 50 && (
            <li className="person-select-more">...e mais {filteredPeople.length - 50} resultados. Refine a pesquisa.</li>
          )}
        </ul>
      )}
    </div>
  )
}
