import { createRoot } from 'react-dom/client'
import Acervo from './Acervo'
import './standalone.css'

createRoot(document.getElementById('root')!).render(<Acervo start={window.location.hash.slice(1) || undefined}/>)
