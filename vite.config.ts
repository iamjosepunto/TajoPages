// UBICACION: vite.config.ts
import { build, defineConfig } from 'vite'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { sitemapConFechas } from './sitemap-fechas.ts'

// Dominio propio del sitio: se usa en URLs, canonicals y sitemap
const DOMINIO = 'https://tajo.page'
const IDIOMAS = ['en', 'es'] as const
const OG_LOCALES = { en: 'en_US', es: 'es_ES' } as const

// Secciones que abren su primera subruta nada mas cargar. Tiene que coincidir
// con CON_SUBMENU de App.tsx, o el titulo de la pagina saltara al arrancar
const CON_SUBMENU = ['comics']
const abreSubmenu = (indice: number) => CON_SUBMENU.includes(SLUGS.en[indice]) && subsDe(indice) !== null

type Idioma = (typeof IDIOMAS)[number]
type TablaIdiomas = Record<Idioma, string[]>

// Se lee el JSON en vez de importar src/rutas.ts: un import relativo sin
// extension rompe tsc cuando moduleResolution es node16 o nodenext
const RAIZ = process.cwd()
const TABLA = JSON.parse(
  readFileSync(join(RAIZ, 'src', 'slugs.json'), 'utf8')
) as { principal: TablaIdiomas; subs: Record<string, TablaIdiomas> }
const SLUGS = TABLA.principal
const SUBS = TABLA.subs

// Las subrutas se indexan por el slug ingles de su seccion padre
function subsDe(indice: number): TablaIdiomas | null {
  const padre = SLUGS.en[indice]
  return padre && SUBS[padre] ? SUBS[padre] : null
}

function leerDiccionario(idioma: Idioma) {
  const crudo = readFileSync(join(RAIZ, 'src', 'locales', `${idioma}.json`), 'utf8')
  return JSON.parse(crudo) as {
    meta: { title: string }
    descripciones: Record<string, string>
    hero: { title: string }
    secciones: Record<string, string>
    subs: Record<string, string>
  }
}

function escapar(texto: string) {
  return texto.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
}

// Sustituye el contenido de una etiqueta meta sin depender del formato ni de
// los saltos de linea, que vite puede haber compactado al compilar
function ponerMeta(html: string, atributo: string, clave: string, valor: string) {
  const patron = new RegExp(`<meta\\s+${atributo}="${clave}"[\\s\\S]*?/?>`, 'i')
  return html.replace(patron, `<meta ${atributo}="${clave}" content="${escapar(valor)}" />`)
}

// Camino de una seccion o subseccion en un idioma dado. Acaba en barra, igual que
// en src/rutas.ts: GitHub Pages redirige las direcciones que no la llevan
function caminoDe(idioma: Idioma, indice: number, sub: number | null) {
  const base = `/${idioma}/${SLUGS[idioma][indice]}/`
  if (sub === null) return base
  const tabla = subsDe(indice)
  return tabla ? `${base}${tabla[idioma][sub]}/` : base
}

// Direccion oficial de una pagina, la que se le da a los buscadores. La introduccion en espanol es
// lo mismo que abre la raiz, y Google se queda con la raiz: su direccion oficial es esa. Igual que en App.tsx
function oficialDe(idioma: Idioma, indice: number, sub: number | null) {
  return `${DOMINIO}${idioma === 'es' && indice === 0 && sub === null ? '/' : caminoDe(idioma, indice, sub)}`
}

function paginaDe(plantilla: string, idioma: Idioma, indice: number, sub: number | null = null) {
  const dic = leerDiccionario(idioma)
  const alterno: Idioma = idioma === 'es' ? 'en' : 'es'
  const tabla = subsDe(indice)
  const url = oficialDe(idioma, indice, sub)
  // La clave del diccionario es el slug ingles, asi el orden lo manda slugs.json
  const nombre =
    sub === null || !tabla ? dic.secciones[`v${indice}`] : dic.subs[tabla.en[sub]]
  // La portada lleva el titulo de la marca, igual que en App.tsx
  const titulo = indice === 0 && sub === null ? dic.meta.title : `${nombre} | ${dic.hero.title}`
  // Cada pagina tiene su propia descripcion, con el slug ingles por clave, igual que en
  // App.tsx. Si a una pagina nueva le falta, se para la compilacion
  const clave = sub === null || !tabla ? SLUGS.en[indice] : tabla.en[sub]
  const descripcion = dic.descripciones[clave]
  if (!descripcion) throw new Error(`tajopages-prerender: falta descripciones.${clave} en ${idioma}.json`)

  let html = plantilla
  html = html.replace(/<html lang="[^"]*"/i, `<html lang="${idioma}"`)
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapar(titulo)}</title>`)
  html = ponerMeta(html, 'name', 'description', descripcion)
  html = ponerMeta(html, 'property', 'og:title', titulo)
  html = ponerMeta(html, 'property', 'og:description', descripcion)
  html = ponerMeta(html, 'property', 'og:url', url)
  // Una imagen por idioma: el eslogan que lleva dentro va traducido
  html = ponerMeta(html, 'property', 'og:image', `${DOMINIO}/og-${idioma}.png`)
  html = ponerMeta(html, 'property', 'og:locale', OG_LOCALES[idioma])
  html = ponerMeta(html, 'property', 'og:locale:alternate', OG_LOCALES[alterno])
  html = html.replace(/<link\s+rel="canonical"[\s\S]*?\/?>/i, `<link rel="canonical" href="${url}" />`)

  // hreflang: le dice al buscador que estas dos paginas son la misma en dos idiomas
  const alternas = [
    `<link rel="alternate" hreflang="${idioma}" href="${url}" />`,
    `<link rel="alternate" hreflang="${alterno}" href="${oficialDe(alterno, indice, sub)}" />`,
    `<link rel="alternate" hreflang="x-default" href="${oficialDe('es', indice, sub)}" />`
  ].join('\n    ')

  return html.replace(/<\/head>/i, `  ${alternas}\n  </head>`)
}

// Recorre todas las combinaciones de seccion y subseccion que existen
function todasLasRutas() {
  const rutas: { idioma: Idioma; indice: number; sub: number | null }[] = []
  for (const idioma of IDIOMAS) {
    SLUGS[idioma].forEach((_, indice) => {
      rutas.push({ idioma, indice, sub: null })
      const tabla = subsDe(indice)
      if (tabla) tabla[idioma].forEach((__, sub) => rutas.push({ idioma, indice, sub }))
    })
  }
  return rutas
}

// Cada pagina, con la fecha del ultimo dia que cambio su contenido (sitemap-fechas.ts)
function sitemapDe(salida: string) {
  // Una seccion con submenu abre su primera subruta, que ya va en la lista
  const paginas = todasLasRutas()
    .filter((r) => r.sub !== null || !abreSubmenu(r.indice))
    .map((r) => ({
      url: oficialDe(r.idioma, r.indice, r.sub),
      html: readFileSync(join(salida, caminoDe(r.idioma, r.indice, r.sub), 'index.html'), 'utf8')
    }))
  return sitemapConFechas(RAIZ, salida, paginas)
}

type Pintar = (ruta: { idioma: Idioma; indice: number; sub: number | null }) => Promise<string>

// Compila src/servidor.tsx para Node y devuelve la funcion que convierte una pagina
// en su HTML. Va aparte de la web: se compila en node_modules y se borra al acabar
async function prepararPintor(): Promise<{ pintar: Pintar; limpiar: () => void }> {
  const carpeta = join(RAIZ, 'node_modules', '.tajopages-servidor')
  await build({
    configFile: false,
    root: RAIZ,
    logLevel: 'warn',
    plugins: [react()],
    build: {
      ssr: join(RAIZ, 'src', 'servidor.tsx'),
      outDir: carpeta,
      emptyOutDir: true,
      copyPublicDir: false,
      rollupOptions: { output: { entryFileNames: 'servidor.mjs' } }
    }
  })
  const modulo = (await import(pathToFileURL(join(carpeta, 'servidor.mjs')).href)) as { pintar: Pintar }
  return { pintar: modulo.pintar, limpiar: () => rmSync(carpeta, { recursive: true, force: true }) }
}

// Mete el contenido en #root. Si la plantilla cambia y no lo encuentra, se para la
// compilacion: es mejor no publicar que publicar paginas vacias
function conContenido(html: string, contenido: string) {
  const hueco = '<div id="root"></div>'
  if (!html.includes(hueco)) throw new Error('tajopages-prerender: falta el #root vacio en index.html')
  if (!contenido.includes('<a ')) throw new Error('tajopages-prerender: una pagina ha salido sin contenido')
  return html.replace(hueco, () => `<div id="root">${contenido}</div>`)
}

// Genera una carpeta por ruta, cada una con su index.html propio. Asi GitHub
// Pages responde 200 con el titulo correcto sin redirigir a nada
function prerenderizar(): Plugin {
  return {
    name: 'tajopages-prerender',
    apply: 'build',
    async closeBundle() {
      const salida = join(RAIZ, 'dist')
      const raiz = join(salida, 'index.html')
      const plantilla = readFileSync(raiz, 'utf8')
      const { pintar, limpiar } = await prepararPintor()
      let generadas = 0

      for (const r of todasLasRutas()) {
        const carpeta = join(salida, ...caminoDe(r.idioma, r.indice, r.sub).split('/').filter(Boolean))
        // Una seccion con submenu abre su primera subruta al cargar: su pagina lleva ya
        // el titulo y la direccion de esa subruta, los mismos que pondra App.tsx
        const sub = r.sub === null && abreSubmenu(r.indice) ? 0 : r.sub
        mkdirSync(carpeta, { recursive: true })
        writeFileSync(
          join(carpeta, 'index.html'),
          conContenido(
            paginaDe(plantilla, r.idioma, r.indice, sub),
            await pintar({ idioma: r.idioma, indice: r.indice, sub })
          ),
          'utf8'
        )
        generadas++
      }

      // La raiz es la introduccion en espanol, y su direccion oficial es la propia raiz
      const portada = paginaDe(plantilla, 'es', 0)
      writeFileSync(
        raiz,
        conContenido(portada, await pintar({ idioma: 'es', indice: 0, sub: null })),
        'utf8'
      )
      limpiar()

      // Red de seguridad: cualquier direccion inventada carga la web igualmente.
      // Va sin contenido: no es una pagina de verdad y no hay que ensenarsela a Google
      writeFileSync(join(salida, '404.html'), portada, 'utf8')
      writeFileSync(join(salida, 'sitemap.xml'), sitemapDe(salida), 'utf8')

      console.log(`tajopages-prerender: ${generadas} paginas, 404.html y sitemap.xml`)
    }
  }
}

export default defineConfig({
  // Dominio propio: el sitio se sirve desde la raiz, no desde /TajoPages/
  base: '/',
  plugins: [react(), tailwindcss(), prerenderizar()],
  build: {
    outDir: 'dist',
    sourcemap: false
  }
})
