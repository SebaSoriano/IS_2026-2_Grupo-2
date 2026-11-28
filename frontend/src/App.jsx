import { useEffect, useState } from 'react'
import InternalPage from './InternalPage.jsx'
import PublicPage from './PublicPage.jsx';
import Auth from './Auth.jsx';
import RutaProtegida from './components/RutaProtegida.jsx';
import AdoptionRequestPage from './components/adopciones/AdoptionRequestPage.jsx';
import PostulacionPage from './components/postulaciones/PostulacionPage.jsx';

export default function App() {
  const [pathname, setPathname] = useState(window.location.pathname)

  useEffect(() => {
    const syncPathname = () => setPathname(window.location.pathname)
    window.addEventListener('popstate', syncPathname)
    return () => window.removeEventListener('popstate', syncPathname)
  }, [])

  // se quita la barra final para que /login/ sea igual que /login
  const path = pathname.replace(/\/+$/, '') || '/'

  // / es la página pública, /login el inicio de sesión,
  // /adoptar el formulario público de adopción y el resto es la intranet
  if (path === '/') return <PublicPage />
  if (path === '/login') return <Auth />
  if (path === '/adoptar') return <AdoptionRequestPage />
  if (path === '/postular') return <PostulacionPage />
  // la intranet solo se muestra si hay sesión; RutaProtegida le pasa el usuario
  return (
    <RutaProtegida>
      {(usuario) => <InternalPage usuario={usuario} />}
    </RutaProtegida>
  )
}