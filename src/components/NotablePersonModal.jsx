import React, { useState } from 'react'
import { formatMarkdown } from '../utils/format'
import '../styles/NotablePersonModal.css'
import {
  CrossIcon,
  CakeIcon,
  FamilyIcon,
  StarIcon,
  XMarkIcon
} from './Icons'

export default function NotablePersonModal({ notableData, personData, people, onClose, onViewInTree }) {
  const [fullscreenImage, setFullscreenImage] = useState(null)

  const getPersonName = (id) => {
    if (!id) return null
    const p = people.find(p => String(p.id) === String(id))
    return p ? `${p.name} ${p.surname || ''}`.trim() : null
  }

  // Calculate family relations
  const fatherName = getPersonName(personData?.fatherId)
  const motherName = getPersonName(personData?.motherId)
  const spouseName = getPersonName(personData?.spouseId)
  
  const hasFamilyInfo = fatherName || motherName || spouseName

  const photoUrl = personData?.photo ? `https://www.perelhalhistoria.pt/pessoas/${personData.photo}` : null
  const personName = personData ? `${personData.name} ${personData.surname || ''}`.trim() : 'Desconhecido'
  
  const birthYear = personData?.birthDate ? personData.birthDate.split('-')[0] : 'Desconhecido'
  const deathYear = personData?.deathDate ? personData.deathDate.split('-')[0] : (personData?.deathDate === '' ? '' : 'Desconhecido')
  const dateString = deathYear === '' ? `n. ${birthYear}` : `${birthYear} - ${deathYear}`

  const extraImages = notableData?.image ? notableData.image.split(',').map(url => url.trim()).filter(Boolean) : []

  return (
    <div className="notable-modal-overlay">
      <div className="notable-modal">
        <button className="notable-modal-close" onClick={onClose} aria-label="Fechar modal">
          <XMarkIcon />
        </button>

        <div className="notable-modal-content">
          <div className="notable-modal-header">
            {photoUrl && (
              <div className="notable-modal-photo">
                <img src={photoUrl} alt={personName} />
              </div>
            )}
            <div className="notable-modal-header-info">
              <h2>{personName}</h2>
              <p className="notable-modal-title"><StarIcon className="icon-inline" /> {notableData.title}</p>
              <div className="notable-modal-dates">
                <span className="date-badge"><CakeIcon className="icon-inline" /> {birthYear} {personData?.birthPlace && `(${personData.birthPlace})`}</span>
                {deathYear !== '' && (
                   <span className="date-badge"><CrossIcon className="icon-inline" /> {deathYear} {personData?.deathPlace && `(${personData.deathPlace})`}</span>
                )}
              </div>
            </div>
            
            <button className="btn-modal-view-tree" onClick={() => onViewInTree(notableData.personId)}>
              <span className="tree-icon">🌲</span> Ver na Árvore Completa
            </button>
          </div>

          <div className="notable-modal-body">
            {notableData.description && (
              <div className="notable-section highlight-section">
                 <h3>Sobre</h3>
                 <p className="notable-description-text">{formatMarkdown(notableData.description)}</p>
              </div>
            )}

            {hasFamilyInfo && (
              <div className="notable-section relation-section">
                <h3><FamilyIcon className="icon-inline" /> Resumo Familiar</h3>
                <div className="relation-grid">
                  {fatherName && <div className="relation-item"><strong>Pai:</strong> {fatherName}</div>}
                  {motherName && <div className="relation-item"><strong>Mãe:</strong> {motherName}</div>}
                  {spouseName && <div className="relation-item"><strong>Cônjuge:</strong> {spouseName}</div>}
                </div>
              </div>
            )}

            {personData?.biography && (
              <div className="notable-section biography-section">
                <h3>Biografia Original</h3>
                <p className="notable-biography-text">{formatMarkdown(personData.biography)}</p>
              </div>
            )}

            {notableData.achievements && (
              <div className="notable-section achievements-section">
                <h3>Principais Realizações</h3>
                <ul>
                  {notableData.achievements.split('\n').map((achievement, idx) => {
                    const line = achievement.trim()
                    return line ? <li key={idx}><span>{formatMarkdown(line)}</span></li> : null
                  })}
                </ul>
              </div>
            )}

            {extraImages.length > 0 && (
              <div className="notable-section gallery-section">
                <h3>Galeria de Fotos da Personalidade</h3>
                <div className="notable-modal-gallery">
                  {extraImages.map((url, i) => (
                    <div 
                      key={i} 
                      className="notable-modal-gallery-item"
                      onClick={() => setFullscreenImage(url)}
                    >
                      <img src={url} alt={`Galeria ${i+1}`} loading="lazy" />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {fullscreenImage && (
        <div className="notable-fullscreen-overlay" onClick={() => setFullscreenImage(null)}>
          <button className="notable-fullscreen-close" onClick={() => setFullscreenImage(null)}><XMarkIcon /></button>
          <img src={fullscreenImage} alt="Fullscreen View" onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </div>
  )
}
