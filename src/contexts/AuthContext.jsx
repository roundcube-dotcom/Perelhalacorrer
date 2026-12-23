import React, { createContext, useContext, useState, useEffect } from 'react'

const AuthContext = createContext(null)

const ADMIN_PASSWORD = 'perelhal2026'

export function AuthProvider({ children }) {
  const [isAdmin, setIsAdmin] = useState(() => {
    return localStorage.getItem('genealogia_admin') === 'true'
  })

  useEffect(() => {
    localStorage.setItem('genealogia_admin', isAdmin ? 'true' : 'false')
  }, [isAdmin])

  const login = (password) => {
    if (password === ADMIN_PASSWORD) {
      setIsAdmin(true)
      return true
    }
    return false
  }

  const logout = () => {
    setIsAdmin(false)
  }

  return (
    <AuthContext.Provider value={{ isAdmin, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
