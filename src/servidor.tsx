// UBICACION: src/servidor.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import i18next from './i18n'
import App from './App'
import type { Destino } from './rutas'

// Solo se usa al compilar: vite.config.ts lo llama una vez por pagina y mete el
// resultado dentro de #root. No llega nunca al navegador
export async function pintar(ruta: Destino) {
  await i18next.changeLanguage(ruta.idioma)
  // React pone delante unos avisos de precarga de imagenes que aqui sobran
  return renderToStaticMarkup(<App ruta={ruta} />).replace(/<link rel="preload"[^>]*>/g, '')
}
