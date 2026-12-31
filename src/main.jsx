import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MenuProvider } from './contexts/MenuProvider.jsx';
import './styles/global.css';
import './styles/variants.css';
import './styles/temaEscuro.css';
import App from './App.jsx';
import './styles/seletores.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <MenuProvider>
      <App />
    </MenuProvider>
  </StrictMode>,
)
