import React from 'react'
import '../styles/DuplicateCheckModal.css'
import {
  ExclamationTriangleIcon,
  UserIcon,
  PencilIcon,
  PlusIcon,
  CheckIcon,
} from './Icons'

export default function DuplicateCheckModal({ similarPerson, formData, onUseExisting, onCreateNew, onClose }) {
  if (!similarPerson) return null

  const safeFormatDate = (d) => {
    if (!d) return null;
    return new Date(d + (d.includes('T') ? '' : 'T12:00:00')).toLocaleDateString('pt-PT');
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <div className="modal-header">
          <h2><ExclamationTriangleIcon className="icon-inline" /> Pessoa Similar Encontrada</h2>
          <button className="modal-close" onClick={onClose}>&times;</button>
        </div>

        <div className="modal-body">
          <p className="modal-description">
            Já existe uma pessoa com um nome semelhante na base de dados. Veja os detalhes e escolha o que deseja fazer:
          </p>

          <div className="comparison-container">
            {/* Dados encontrados */}
            <div className="person-details found-person">
              <h3><UserIcon className="icon-inline" /> Pessoa Encontrada</h3>
              
              <div className="detail-group">
                <span className="detail-label">Nome Completo:</span>
                <span className="detail-value">
                  {similarPerson.nome} {similarPerson.apelido || ''}
                </span>
              </div>

              {similarPerson.genero && (
                <div className="detail-group">
                  <span className="detail-label">Género:</span>
                  <span className="detail-value">
                    {similarPerson.genero === 'M' ? 'Masculino' : 'Feminino'}
                  </span>
                </div>
              )}

              {similarPerson.data_nascimento && (
                <div className="detail-group">
                  <span className="detail-label">Data de Nascimento:</span>
                  <span className="detail-value">
                    {safeFormatDate(similarPerson.data_nascimento)}
                  </span>
                </div>
              )}

              {similarPerson.local_nascimento && (
                <div className="detail-group">
                  <span className="detail-label">Local de Nascimento:</span>
                  <span className="detail-value">{similarPerson.local_nascimento}</span>
                </div>
              )}

              {similarPerson.data_batismo && (
                <div className="detail-group">
                  <span className="detail-label">Data de Batismo:</span>
                  <span className="detail-value">
                    {safeFormatDate(similarPerson.data_batismo)}
                  </span>
                </div>
              )}

              {similarPerson.data_casamento && (
                <div className="detail-group">
                  <span className="detail-label">Data de Casamento:</span>
                  <span className="detail-value">
                    {safeFormatDate(similarPerson.data_casamento)}
                  </span>
                </div>
              )}

              {similarPerson.local_casamento && (
                <div className="detail-group">
                  <span className="detail-label">Local de Casamento:</span>
                  <span className="detail-value">{similarPerson.local_casamento}</span>
                </div>
              )}

              {similarPerson.data_falecimento && (
                <div className="detail-group">
                  <span className="detail-label">Data de Falecimento:</span>
                  <span className="detail-value">
                    {safeFormatDate(similarPerson.data_falecimento)}
                  </span>
                </div>
              )}

              {similarPerson.local_falecimento && (
                <div className="detail-group">
                  <span className="detail-label">Local de Falecimento:</span>
                  <span className="detail-value">{similarPerson.local_falecimento}</span>
                </div>
              )}

              {similarPerson.causa_morte && (
                <div className="detail-group">
                  <span className="detail-label">Causa da Morte:</span>
                  <span className="detail-value">{similarPerson.causa_morte}</span>
                </div>
              )}

              {similarPerson.notas && (
                <div className="detail-group">
                  <span className="detail-label">Notas:</span>
                  <span className="detail-value">{similarPerson.notas}</span>
                </div>
              )}

              <div className="detail-group">
                <span className="detail-label">ID:</span>
                <span className="detail-value detail-id">#{similarPerson.id}</span>
              </div>
            </div>

            {/* Dados a inserir */}
            <div className="person-details new-person">
              <h3><PencilIcon className="icon-inline" /> Dados que está a Inserir</h3>
              
              {formData.name && (
                <div className="detail-group">
                  <span className="detail-label">Nome Completo:</span>
                  <span className="detail-value">
                    {formData.name} {formData.surname || ''}
                  </span>
                </div>
              )}

              {formData.gender && (
                <div className="detail-group">
                  <span className="detail-label">Género:</span>
                  <span className="detail-value">
                    {formData.gender === 'M' ? 'Masculino' : 'Feminino'}
                  </span>
                </div>
              )}

              {formData.birthDate && (
                <div className="detail-group">
                  <span className="detail-label">Data de Nascimento:</span>
                  <span className="detail-value">
                    {safeFormatDate(formData.birthDate)}
                  </span>
                </div>
              )}

              {formData.birthPlace && (
                <div className="detail-group">
                  <span className="detail-label">Local de Nascimento:</span>
                  <span className="detail-value">{formData.birthPlace}</span>
                </div>
              )}

              {formData.baptismDate && (
                <div className="detail-group">
                  <span className="detail-label">Data de Batismo:</span>
                  <span className="detail-value">
                    {safeFormatDate(formData.baptismDate)}
                  </span>
                </div>
              )}

              {formData.marriageDate && (
                <div className="detail-group">
                  <span className="detail-label">Data de Casamento:</span>
                  <span className="detail-value">
                    {safeFormatDate(formData.marriageDate)}
                  </span>
                </div>
              )}

              {formData.marriagePlace && (
                <div className="detail-group">
                  <span className="detail-label">Local de Casamento:</span>
                  <span className="detail-value">{formData.marriagePlace}</span>
                </div>
              )}

              {formData.deathDate && (
                <div className="detail-group">
                  <span className="detail-label">Data de Falecimento:</span>
                  <span className="detail-value">
                    {safeFormatDate(formData.deathDate)}
                  </span>
                </div>
              )}

              {formData.deathPlace && (
                <div className="detail-group">
                  <span className="detail-label">Local de Falecimento:</span>
                  <span className="detail-value">{formData.deathPlace}</span>
                </div>
              )}

              {formData.deathCause && (
                <div className="detail-group">
                  <span className="detail-label">Causa da Morte:</span>
                  <span className="detail-value">{formData.deathCause}</span>
                </div>
              )}

              {formData.notes && (
                <div className="detail-group">
                  <span className="detail-label">Notas:</span>
                  <span className="detail-value">{formData.notes}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn-secondary" onClick={onCreateNew}>
            <PlusIcon className="icon-inline" /> Adicionar como Nova Pessoa
          </button>
          <button className="btn-primary" onClick={() => onUseExisting(similarPerson.id)}>
            <CheckIcon className="icon-inline" /> Usar Pessoa Encontrada
          </button>
        </div>
      </div>
    </div>
  )
}
