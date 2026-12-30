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
const CON_SUBMENU = ['webcomics', 'extras', 'guides']
const abreSubmenu = (indice: number) => CON_SUBMENU.includes(SLUGS.en[indice]) && subsDe(indice) !== null

type Idioma = (typeof IDIOMAS)[number]
type TablaIdiomas = Record<Idioma, string[]>

// Se lee el JSON en vez de importar src/rutas.ts: un import relativo sin
// extension rompe tsc cuando moduleResolution es node16 o nodenext
const RAIZ = process.cwd()
const TABLA = JSON.parse(
  readFileSync(join(RAIZ, 'src', 'slugs.json'), 'utf8')
) as { principal: TablaIdiomas; antiguas: Record<Idioma, Record<string, string>>; subs: Record<string, TablaIdiomas> }
const SLUGS = TABLA.principal
const SUBS = TABLA.subs

// Las subrutas se indexan por el slug ingles de su seccion padre
function subsDe(indice: number): TablaIdiomas | null {
  const padre = SLUGS.en[indice]
  return padre && SUBS[padre] ? SUBS[padre] : null
}

// Nombre propio de una subruta, igual que claveDe en src/rutas.ts
const claveDe = (slug: string) => slug.split('/').pop() as string

function leerDiccionario(idioma: Idioma) {
  const crudo = readFileSync(join(RAIZ, 'src', 'locales', `${idioma}.json`), 'utf8')
  return JSON.parse(crudo) as {
    meta: { title: string }
    descripciones: Record<string, string>
    titulos: Record<string, string>
    hero: { title: string }
    secciones: Record<string, string>
    subs: Record<string, string>
  }
}

type PaginaTexto = { titulo: string; seo: string; descripcion: string; imagen: string }

// Paginas de texto: su titulo y su descripcion van con el resto de sus textos
function leerPaginas(idioma: Idioma) {
  return JSON.parse(readFileSync(join(RAIZ, 'src', 'paginas', `paginas-${idioma}.json`), 'utf8')) as Record<string, PaginaTexto>
}

// Paginas de los capitulos, en su orden: el mismo de CAPITULOS en App.tsx
const CAPITULOS = ['sky-of-fire', 'chaos', 'the-fall', 'the-trap']

// Datos estructurados: le dicen a los buscadores que es cada pagina (la saga, el numero, un
// capitulo o un articulo) y donde cuelga. Las direcciones con # identifican siempre lo mismo
function datosDe(idioma: Idioma, indice: number, sub: number | null) {
  const dic = leerDiccionario(idioma)
  const tabla = subsDe(indice)
  const url = oficialDe(idioma, indice, sub)
  const clave = sub === null || !tabla ? null : claveDe(tabla.en[sub])
  const pagina = clave ? leerPaginas(idioma)[clave] : undefined
  const editor = { '@type': 'Organization', '@id': `${DOMINIO}/#marca`, name: 'Tajo Pages', url: `${DOMINIO}/`, logo: `${DOMINIO}/logo-tajopages.webp` }
  const dondeEsta = (slug: string) => {
    const i = SLUGS.en.findIndex((_, n) => subsDe(n)?.en.some((otro) => claveDe(otro) === slug))
    return oficialDe(idioma, i, subsDe(i)!.en.findIndex((otro) => claveDe(otro) === slug))
  }
  const saga = { '@type': 'ComicSeries', '@id': `${DOMINIO}/#toletum`, name: 'TOLETUM', url: dondeEsta('toletum-saga-webcomics'), publisher: editor }
  const numero = {
    '@type': 'ComicIssue',
    '@id': `${DOMINIO}/#toletum-1`,
    name: idioma === 'es' ? 'Invasor celeste' : 'Celestial Invader',
    issueNumber: 1,
    dateCreated: '2026-09',
    url: dondeEsta('cover'),
    inLanguage: ['es', 'en'],
    isAccessibleForFree: true,
    isPartOf: saga
  }
  const grafo: object[] = []
  if (clave === null) {
    grafo.push(indice === 0 ? editor : { '@type': 'ContactPage', name: dic.secciones[`v${indice}`], url, publisher: editor })
  } else if (clave === 'sagas') {
    // La pagina de todas las sagas; por ahora solo la de TOLETUM tiene comics que leer
    grafo.push({ '@type': 'CollectionPage', name: dic.subs[clave], description: dic.descripciones[clave], url, inLanguage: idioma, hasPart: saga, publisher: editor })
  } else if (clave === 'cover') {
    // La portada del comic, donde se lee
    grafo.push({ ...numero, description: dic.descripciones[clave], image: `${DOMINIO}/comics/toletum/invasor-celeste/portada-${idioma}.webp` })
  } else if (clave === 'toletum-saga-webcomics') {
    const serie = { ...saga, description: dic.descripciones[clave], image: `${DOMINIO}/cartel-toletum.webp`, inLanguage: ['es', 'en'], isAccessibleForFree: true }
    grafo.push({ '@type': 'CollectionPage', name: dic.subs[clave], description: dic.descripciones[clave], url, inLanguage: idioma, about: serie, hasPart: numero, publisher: editor })
  } else if (pagina) {
    const comun = { name: pagina.titulo, description: pagina.descripcion, url, image: `${DOMINIO}/${pagina.imagen}`, inLanguage: idioma }
    if (CAPITULOS.includes(clave))
      grafo.push({ '@type': 'Chapter', ...comun, position: CAPITULOS.indexOf(clave) + 1, isAccessibleForFree: true, isPartOf: numero })
    else if (clave === 'characters-overview' || clave === 'extras-overview' || subsDe(indice)!.en.some((otro) => otro.startsWith(`${tabla!.en[sub!]}/`)))
      grafo.push({ '@type': 'CollectionPage', ...comun, publisher: editor, about: saga })
    else grafo.push({ '@type': 'Article', ...comun, headline: pagina.titulo, mainEntityOfPage: url, author: editor, publisher: editor, ...(SLUGS.en[indice] === 'guides' ? {} : { about: saga }) })
  }
  if (clave !== null) {
    const pasos = [
      { name: dic.hero.title, item: oficialDe(idioma, 0, null) },
      { name: dic.secciones[`v${indice}`], item: `${DOMINIO}${caminoDe(idioma, indice, null)}` },
      // Lo que lleva delante en su direccion: la saga, el comic o el grupo
      ...tabla!.en[sub!]
        .split('/')
        .slice(0, -1)
        .map((tramo, n) => ({
          name: tramo === 'celestial-invader' ? numero.name : dic.subs[tramo],
          item: `${DOMINIO}/${idioma}/${SLUGS[idioma][indice]}/${tabla![idioma][sub!].split('/').slice(0, n + 1).join('/')}/`
        })),
      { name: pagina?.titulo ?? dic.subs[clave], item: url }
    ]
    grafo.push({ '@type': 'BreadcrumbList', itemListElement: pasos.map((p, i) => ({ '@type': 'ListItem', position: i + 1, ...p })) })
  }
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': grafo }).replace(/</g, '\\u003c')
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

// Direccion oficial de una pagina, la que se le da a los buscadores. La portada en espanol es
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
    sub === null || !tabla ? dic.secciones[`v${indice}`] : dic.subs[claveDe(tabla.en[sub])]
  // La portada lleva el titulo de la marca, igual que en App.tsx
  // Un comic puede llevar el suyo en «titulos», con su slug ingles por clave
  const texto = sub === null || !tabla ? undefined : leerPaginas(idioma)[claveDe(tabla.en[sub])]
  const propio = sub === null || !tabla ? undefined : (texto?.seo ?? dic.titulos[claveDe(tabla.en[sub])])
  const titulo = indice === 0 && sub === null ? dic.meta.title : (propio ?? `${nombre} | ${dic.hero.title}`)
  // Cada pagina tiene su propia descripcion, con el slug ingles por clave, igual que en
  // App.tsx. Si a una pagina nueva le falta, se para la compilacion
  const clave = sub === null || !tabla ? SLUGS.en[indice] : claveDe(tabla.en[sub])
  const descripcion = texto?.descripcion ?? dic.descripciones[clave]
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

  const datos = `<script type="application/ld+json">${datosDe(idioma, indice, sub)}</script>`
  return html.replace(/<\/head>/i, () => `  ${alternas}\n    ${datos}\n  </head>`)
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

      // La raiz es la portada en espanol, y su direccion oficial es la propia raiz
      const portada = paginaDe(plantilla, 'es', 0)
      writeFileSync(
        raiz,
        conContenido(portada, await pintar({ idioma: 'es', indice: 0, sub: null })),
        'utf8'
      )
      // La direccion de un grupo (toledo-medieval) abre su primera pagina, igual que en src/rutas.ts:
      // lleva una copia de ella, con la direccion oficial de esa pagina
      for (const r of todasLasRutas()) {
        if (r.sub === null) continue
        const slugs = subsDe(r.indice)![r.idioma]
        const pagina = join(salida, ...caminoDe(r.idioma, r.indice, r.sub).split('/').filter(Boolean), 'index.html')
        const tramos = slugs[r.sub].split('/')
        for (let n = 1; n < tramos.length; n++) {
          const grupo = tramos.slice(0, n).join('/')
          if (slugs.includes(grupo) || slugs.findIndex((otro) => otro.startsWith(`${grupo}/`)) !== r.sub) continue
          writeFileSync(join(salida, r.idioma, SLUGS[r.idioma][r.indice], ...grupo.split('/'), 'index.html'), readFileSync(pagina, 'utf8'), 'utf8')
          generadas++
        }
      }
      limpiar()

      // Direcciones que cambiaron de nombre: llevan solas a la nueva. GitHub Pages no sabe hacer
      // redirecciones; los buscadores tratan esta, sin espera, como un cambio de direccion definitivo
      for (const idioma of IDIOMAS) {
        for (const [antigua, nueva] of Object.entries(TABLA.antiguas[idioma])) {
          const destino = todasLasRutas().find((r) => r.idioma === idioma && caminoDe(idioma, r.indice, r.sub) === `/${idioma}/${nueva}/`)
          if (!destino) throw new Error(`slugs.json: la direccion antigua ${antigua} lleva a ${nueva}, que no existe`)
          const camino = caminoDe(idioma, destino.indice, destino.sub)
          mkdirSync(join(salida, idioma, antigua), { recursive: true })
          writeFileSync(
            join(salida, idioma, antigua, 'index.html'),
            `<!doctype html>\n<html lang="${idioma}">\n  <head>\n    <meta charset="UTF-8" />\n    <title>Tajo Pages</title>\n    <link rel="canonical" href="${oficialDe(idioma, destino.indice, destino.sub)}" />\n    <meta http-equiv="refresh" content="0; url=${camino}" />\n  </head>\n  <body><a href="${camino}">Tajo Pages</a></body>\n</html>\n`,
            'utf8'
          )
        }
      }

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
