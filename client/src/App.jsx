import React from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import {GuestLayout, AuthLayout} from './pages/Layout'
import AuthPage from './pages/AuthPage'
import HomePage from './pages/HomePage'
import BuilderPage from './pages/BuilderPage'
import PreviewPage from './pages/PreviewPage'
import { Toaster } from 'react-hot-toast'
import PublishPage from './pages/PublishPage'

const App = () => {
  return (
    <>
    <Toaster
      toastOptions={{
        style: {
          background: "var(--ink-850)",
          color: "var(--bone-50)",
          border: "1px solid var(--draft-line-strong)",
          fontSize: "13px",
          fontFamily: "'Geist', system-ui, sans-serif",
          borderRadius: "10px",
        },
        success: {
          iconTheme: { primary: "#4cc38a", secondary: "var(--ink-850)" },
        },
        error: {
          iconTheme: { primary: "#e5484d", secondary: "var(--ink-850)" },
        },
      }}
    />
    <Routes>
      {/* Login Routes */}
      <Route element={<GuestLayout/>}>
        <Route path='/login' element={<AuthPage mode="login"/>}/>
        <Route path='/register' element={<AuthPage mode="register"/>}/>
        <Route path='/forgot-password' element={<AuthPage mode="forgot"/>}/>
        <Route path='/reset-password' element={<AuthPage mode="reset"/>}/>
      </Route>

      {/* Protected Routes */}
      <Route element={<AuthLayout/>}>
        <Route path='/' element={<HomePage />}/>
        <Route path='/builder/:id' element={<BuilderPage />}/>
        <Route path='/preview/:id' element={<PreviewPage />}/>
      </Route>

      {/* Public Routes */}
      <Route path='/publish/:id' element={ <PublishPage />}/>


 {/* Catch-all */}
 <Route path='*' element={<Navigate to="/" replace />}/>

    </Routes>
    </>
    
  )
}

export default App