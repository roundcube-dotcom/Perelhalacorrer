import React, { useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import '../styles/LoginModal.css'
import { XMarkIcon } from './Icons'

export default function LoginModal({ onClose }) {
  const { login } = useAuth()
  const [password, setPassword] = useState('')
  const [error, setError] = useState(false)
  const [shake, setShake] = useState(false)

  const handleSubmit = (e) => {
    e.preventDefault()
    const success = login(password)
    if (success) {
      onClose()
    } else {
      setError(true)
      setShake(true)
      setTimeout(() => setShake(false), 500)
    }
  }

  return (
    <div className="login-overlay" onClick={onClose}>
      <div
        className={`login-modal ${shake ? 'shake' : ''}`}
        onClick={e => e.stopPropagation()}
      >
        <button className="login-close" onClick={onClose}>
          <XMarkIcon className="icon-inline" />
        </button>
        <div className="login-header">
          <div className="login-icon-circle">
            <svg width="28" height="28" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z" />
            </svg>
          </div>
          <h3>Área de Administração</h3>
          <p>Introduza a password para gerir conteúdos</p>
        </div>
        <form onSubmit={handleSubmit} className="login-form">
          <input
            type="password"
            value={password}
            onChange={e => { setPassword(e.target.value); setError(false) }}
            placeholder="Password"
            autoFocus
            className={error ? 'input-error' : ''}
          />
          {error && <span className="login-error">Password incorreta</span>}
          <button type="submit" className="login-btn">Entrar</button>
        </form>
      </div>
    </div>
  )
}
