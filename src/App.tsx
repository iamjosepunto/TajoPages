// UBICACION: src/App.tsx
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type {
  ComponentProps,
  CSSProperties,
  MouseEvent as EventoRaton,
  PointerEvent as EventoPuntero,
  ReactNode
} from 'react'
import { useTranslation } from 'react-i18next'
import LanguageSwitcher from './components/LanguageSwitcher'
import type { SupportedLanguage } from './i18n'
import i18next from './i18n'
import { SLUGS, abreNivel, claveDe, leerRuta, nivelAbierto, nivelDe, padreDe, ramaDe, rutaDe, subDe, subsDe } from './rutas'
import type { Destino } from './rutas'
import { enlaceA } from './enlace'
import bocadillosJson from './bocadillos.json'
import paginasEn from './paginas/paginas-en.json'
import paginasEs from './paginas/paginas-es.json'

// Todas las subrutas muestran la misma pantalla de obras hasta que tengan
// contenido propio
const PORTADA: Record<SupportedLanguage, string> = {
  en: '/portada-construccion-en.webp',
  es: '/portada-construccion-es.webp'
}

function portadaDe(idioma: string) {
  return PORTADA[(PORTADA[idioma as SupportedLanguage] ? idioma : 'en') as SupportedLanguage]
}

// Textos de INTRODUCCION, uno tras otro debajo del logo: claves dentro de
// paneles.what-it-is en los JSON de idioma
const BLOQUES_INTRO = ['p1', 'p2', 'p3']

// Comics publicados, indexados por el slug ingles de su subruta. vinetas es el
// numero de vinetas ya publicadas: el lector no pide imagenes que aun no existen.
// capitulos es la ultima vineta de cada capitulo: con ella se sabe en que carpeta
// esta guardada cada imagen, capitulo-01, capitulo-02, y asi hasta capitulo-08. fecha es el ano y el mes en que se creo
const COMICS: Record<string, { fecha: string; carpeta: string; vinetas: number; capitulos: number[] }> = {
  'celestial-invader': { fecha: '2026-09', carpeta: '/comics/toletum/invasor-celeste', vinetas: 120, capitulos: [24, 64, 84, 120] }
}

// Secciones cuyas subrutas se listan en la columna izquierda
const CON_SUBMENU = ['webcomics', 'extras', 'guides']

// Paginas de texto: una imagen arriba y debajo sus bloques. Los textos viven en
// src/paginas, uno por idioma, con el slug ingles de la subruta por clave
type PaginaTexto = {
  titulo: string
  seo: string
  descripcion: string
  alt: string
  imagen: string
  bloques: { titulo: string; texto: string }[]
}
const PAGINAS: Record<SupportedLanguage, Record<string, PaginaTexto>> = { en: paginasEn, es: paginasEs }

// Los comics se leen en la pagina de su portada
const PAGINA_DE: Record<string, string> = { 'celestial-invader': 'cover' }
const COMIC_DE: Record<string, string> = Object.fromEntries(Object.entries(PAGINA_DE).map(([comic, pagina]) => [pagina, comic]))

// Paginas de los capitulos: su boton abre el comic por ese capitulo
const CAPITULOS: Record<string, { comic: string; capitulo: number }> = {
  'sky-of-fire': { comic: 'celestial-invader', capitulo: 1 },
  chaos: { comic: 'celestial-invader', capitulo: 2 },
  'the-fall': { comic: 'celestial-invader', capitulo: 3 },
  'the-trap': { comic: 'celestial-invader', capitulo: 4 }
}

// A donde lleva cada pagina de texto cuando se acaba de leer. El primero es siempre el siguiente
// apartado del menu, y el otro, uno de otra seccion que trata de lo mismo; las paginas que presentan
// un apartado llevan a todas las suyas, en su orden. Son enlaces de verdad: unen unas paginas con
// otras para el lector y para los buscadores
const SIGUE: Record<string, string[]> = {
  'sky-of-fire': ['chaos', 'characters-overview'],
  'chaos': ['the-fall', 'below-ground'],
  'the-fall': ['the-trap', 'walls-and-bridges'],
  'the-trap': ['extras-overview', 'mills'],
  'extras-overview': ['the-saga', 'characters-overview', 'places', 'medieval-toledo', '13th-century', 'walls-and-bridges', 'mills', 'below-ground', 'fact-and-fiction'],
  'the-saga': ['characters-overview', 'sky-of-fire'],
  'characters-overview': ['hernan-de-castilla', 'rodrigo', 'friar-anselmo', 'mateo', 'sara', 'tomas', 'lucero'],
  'hernan-de-castilla': ['rodrigo', 'sky-of-fire'],
  'rodrigo': ['friar-anselmo', 'sky-of-fire'],
  'friar-anselmo': ['mateo', 'sky-of-fire'],
  'mateo': ['sara', 'walls-and-bridges'],
  'sara': ['tomas', 'chaos'],
  'tomas': ['lucero', 'mills'],
  'lucero': ['places', 'chaos'],
  'places': ['medieval-toledo', 'walls-and-bridges'],
  'medieval-toledo': ['13th-century', 'places'],
  '13th-century': ['walls-and-bridges', 'sky-of-fire'],
  'walls-and-bridges': ['mills', 'mateo'],
  'mills': ['below-ground', 'tomas'],
  'below-ground': ['fact-and-fiction', 'chaos'],
  'fact-and-fiction': ['what-is-a-webcomic', 'sky-of-fire'],
  'what-is-a-webcomic': ['reading-guide', 'the-saga'],
  'reading-guide': ['cover', 'what-is-a-webcomic']
}

// En que seccion y en que puesto esta una subruta, por su slug ingles
function destinoDe(slug: string) {
  const indice = SLUGS.en.findIndex((_, i) => subsDe(i)?.en.some((otro) => claveDe(otro) === slug))
  return { indice, sub: subsDe(indice)?.en.findIndex((otro) => claveDe(otro) === slug) ?? 0 }
}

// Donde se recuerda que el aviso del teclado ya se enseño
const AVISO_TECLADO = 'tajopages.aviso-teclado'

// Aire entre el borde derecho de la imagen y lo que se apoya en ella
const SEPARACION = 5

// Ancho del logo y de los botones en tableta en vertical. Es el left-[172px] de la imagen y del pie, y sale tambien
// en el noscript de index.html
const ANCHO_TABLETA = 172

// Ancho del logo, del eslogan y de los botones en ordenador, en tableta en horizontal y en el movil tumbado: el de
// CÓMICS WEB en una linea. Es el pc:w-[189px] de los tres
const ANCHO_MENU = 189

const OG_LOCALES: Record<string, string> = {
  es: 'es_ES',
  en: 'en_US'
}

const DOMINIO = 'https://tajo.page'

// Unica direccion de contacto del proyecto: vive aqui y no en los diccionarios
// porque es la misma en los dos idiomas y la usa el enlace mailto
const CORREO = 'iamjosepunto@gmail.com'

// La direccion manda sobre el idioma guardado: entrar en /es/... deja la web
// en espanol. Se resuelve antes del primer render para que no haya parpadeo
// Al compilar no hay navegador: ahi la pagina llega a App en la propiedad ruta
const EN_NAVEGADOR = typeof window !== 'undefined'
const RUTA_INICIAL = EN_NAVEGADOR ? leerRuta(window.location.pathname) : null
if (RUTA_INICIAL) void i18next.changeLanguage(RUTA_INICIAL.idioma)

function abreSubmenu(indice: number) {
  return CON_SUBMENU.includes(SLUGS.en[indice]) && subsDe(indice) !== null
}

const INTRO_VISTA = 'intro-vista'

// La presentacion solo tiene sentido al entrar por la puerta principal: si la
// direccion apunta a otra seccion o a una subruta, o si ya se vio en esta
// sesion, se entra directo al contenido
function tocaPresentacion() {
  // En el HTML que se escribe al compilar va el contenido, no la presentacion
  if (!EN_NAVEGADOR) return false
  if (RUTA_INICIAL && (RUTA_INICIAL.indice !== 0 || RUTA_INICIAL.sub !== null)) return false
  try {
    return sessionStorage.getItem(INTRO_VISTA) !== '1'
  } catch {
    return true
  }
}

// Una seccion con submenu nunca se queda vacia: si no viene subruta, se abre la primera
function subInicial(ruta: Destino | null) {
  if (ruta === null) return null
  return abreSubmenu(ruta.indice) ? (ruta.sub ?? 0) : ruta.sub
}

// Los dos menus comparten aspecto: se saca aqui para no repetir las clases
// En el movil caben siete letras por linea y ninguna palabra se parte: la de ocho lleva las
// letras algo mas juntas, y las mas largas van ademas un poco mas pequenas, lo justo para
// caber. Con mas de diez quedaria demasiado pequena: se busca otra palabra mas corta.
// El guion de una fecha tampoco corta la linea
const sinCortes = (texto: string) => texto.replace(/-/g, '-\u2060')
function encaje(texto: string) {
  const letras = Math.max(...texto.split(' ').map((palabra) => palabra.length))
  if (letras < 8) return { className: 'min-w-0' }
  return {
    className:
      'min-w-0 text-[length:var(--encaja)] tracking-[-0.085em] tableta:text-[1em] tableta:tracking-[-0.02em] pc:text-[1em] pc:tracking-[0.14em]',
    style: { '--encaja': `${Math.min(1, 8 / letras).toFixed(3)}em` } as CSSProperties
  }
}

// VOLVER va en azul, para distinguirlo de los que abren paginas
function claseBoton(activo: boolean, volver = false) {
  return [
    'flex cursor-pointer items-center px-[3px] tableta:px-2 py-1.5 text-left font-mono text-[length:var(--letra,15px)] uppercase leading-tight tracking-[-0.02em]',
    // Cada entrada conserva el alto de una fila de doce y el resto de la columna queda vacio.
    // Si el menu no cabe entero, las que tienen sitio de sobra bajan hasta el alto de su texto
    'grow-0 shrink basis-[calc(100%/12)]',
    'transition-colors pc:px-3 pc:py-2 pc:text-[1.05rem] pc:tracking-[0.14em]',
    // Con volumen: luz arriba y sombra abajo, como los de ap3c.app
    'rounded-[var(--esquina)] border-y border-y-claro border-l-[3px]',
    'boton-menu',
    volver
      ? 'border-l-transparent bg-enlace text-claro hover:border-l-accent'
      : activo
        ? 'border-l-accent bg-logo text-claro'
        : 'border-l-transparent bg-boton text-rotulo hover:border-l-accent'
  ].join(' ')
}

function setMeta(selector: string, content: string) {
  const tag = document.head.querySelector<HTMLMetaElement>(selector)
  if (tag) tag.content = content
}

// Caja con texto que puede no caber entero: se desliza y, si hace falta, lleva abajo una
// flecha para bajar; al llegar al final se da la vuelta y sube hasta el principio
function CajaTexto({ clave, children }: { clave: string; children: ReactNode }) {
  const { t } = useTranslation()
  const caja = useRef<HTMLDivElement>(null)
  const [quedaTexto, setQuedaTexto] = useState(false)
  const [haBajado, setHaBajado] = useState(false)

  useEffect(() => {
    const c = caja.current
    if (!c) return
    const mirar = () => {
      setQuedaTexto(c.scrollHeight - c.scrollTop - c.clientHeight > 12)
      setHaBajado(c.scrollTop > 12)
    }
    const observador = new ResizeObserver(mirar)
    observador.observe(c)
    c.addEventListener('scroll', mirar, { passive: true })
    mirar()
    return () => {
      observador.disconnect()
      c.removeEventListener('scroll', mirar)
    }
  }, [clave])

  return (
    <div className="relative h-full w-full border border-crema bg-fondo" style={{ containerType: 'size' }}>
      <div ref={caja} tabIndex={0} className={`h-full w-full overflow-y-auto outline-none ${SIN_BARRA}`}>
        {children}
      </div>
      {/* El texto se funde con el fondo por debajo de la flecha, para que no se pisen */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-fondo from-55% to-transparent transition-opacity duration-300 ${quedaTexto ? 'opacity-100' : 'opacity-0'}`}
        style={{ height: '26cqw' }}
      />
      {(quedaTexto || haBajado) && (
        <button
          type="button"
          aria-label={t(quedaTexto ? 'paginas.bajar' : 'paginas.subir')}
          onClick={() =>
            caja.current?.scrollTo({
              top: quedaTexto ? caja.current.scrollTop + caja.current.clientHeight * 0.75 : 0,
              behavior: 'smooth'
            })
          }
          className="absolute left-1/2 flex -translate-x-1/2 cursor-pointer items-center justify-center rounded-full bg-accent text-claro"
          style={{ bottom: '3cqw', width: '11cqw', height: '11cqw' }}
        >
          <span className={`flex h-full w-full items-center justify-center transition-transform duration-300 ${quedaTexto ? '' : 'rotate-180'}`}>
            <svg viewBox="0 0 24 24" className="h-3/5 w-3/5 motion-safe:animate-bounce" aria-hidden="true">
              <path d="M5 9l7 7 7-7" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </button>
      )}
    </div>
  )
}

// Escena de INTRODUCCION: el logo arriba, a todo el ancho, y debajo los textos de
// la seccion, uno tras otro. Las medidas van en cqw, el ancho de la caja, para que
// crezca con ella. El primer titulo es el principal de la pagina (h1)
function EscenaIntroduccion({
  titulo,
  bloques
}: {
  titulo: string
  bloques: { titulo: string; texto: string }[]
}) {
  return (
    <CajaTexto clave={titulo}>
      <img src="/logo-tajopages.webp" alt="" width={800} height={800} className="aspect-square w-full" />
      <div style={{ padding: '3cqw 6.111cqw 17cqw' }}>
        {/* El nombre de su boton. El titulo principal para los buscadores es el siguiente, que dice que es la web */}
        <p className="font-mono uppercase text-accent" style={{ fontSize: '8cqw', lineHeight: 1.15, letterSpacing: '0.04em' }}>
          {titulo}
        </p>
        {bloques.map((bloque, i) => {
          const Titulo = i === 0 ? 'h1' : 'h2'
          return (
            <div key={bloque.titulo} style={{ marginTop: '5cqw' }}>
              <Titulo
                className="font-mono uppercase leading-tight text-accent"
                style={{ fontSize: '6.389cqw', letterSpacing: '0.278cqw' }}
              >
                {bloque.titulo}
              </Titulo>
              <p className="text-ink/92" style={{ fontSize: '5.972cqw', lineHeight: 1.38, marginTop: '1.111cqw' }}>
                {bloque.texto}
              </p>
            </div>
          )
        })}
      </div>
    </CajaTexto>
  )
}

const ROMANOS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII']

// Aro que gira mientras una imagen no ha terminado de cargar
function Spinner() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
    >
      <span
        className="animate-spin rounded-full border-crema/25 border-t-crema"
        style={{ width: '20cqw', height: '20cqw', borderWidth: '2.2cqw' }}
      />
    </span>
  )
}

// Imagen con su spinner encima hasta que carga. La envoltura recibe las medidas
// que antes llevaba la imagen, para que el hueco sea exactamente el mismo
function ImagenConSpinner({
  caja,
  estiloCaja,
  ...resto
}: ComponentProps<'img'> & { caja: string; estiloCaja?: CSSProperties }) {
  const [lista, setLista] = useState(false)
  const marcar = () => setLista(true)
  return (
    <div className={`relative ${caja}`} style={estiloCaja}>
      <img {...resto} onLoad={marcar} onError={marcar} />
      {!lista && <Spinner />}
    </div>
  )
}

// Bocadillos y onomatopeyas dentro de las vinetas. Las imagenes siguen sin una
// sola letra: la web los dibuja encima con el texto de los JSON de idioma, asi
// valen para los dos idiomas. Las posiciones van en tanto por ciento de la imagen
// y se marcan en local con el editor, que se abre con ?bocadillos en la direccion
type Punto = [number, number]
// Marco de cada onomatopeya, segun como suena
type Forma = 'estallido' | 'grieta' | 'salpicadura' | 'ondas' | 'nube' | 'ninguna'
// forma, letras y fondo: el marco de la onomatopeya y sus colores. Sin colores
// lleva los de partida de su forma. transparencia: cuanto deja ver la vineta a
// traves del fondo, de 0 a 100. escala: su tamanio, del 30 al 200 % del que le
// toca, que es el mayor que cabe a lo ancho de la vineta; por encima del 100 % es
// para las que van giradas, que tienen todo el alto. giro: su inclinacion en
// grados, de -90 (en vertical, leyendose hacia arriba) a 90; sin giro lleva el de
// su forma
type MarcaSonido = {
  sfx: Punto
  forma?: Forma
  letras?: string
  fondo?: string
  transparencia?: number
  escala?: number
  giro?: number
}
// piensa: bocadillo de pensamiento, con circulitos hacia la cabeza en vez de cola.
// transparencia: como en las onomatopeyas, la de su fondo blanco
type MarcaGlobo = { boca: Punto; globo: Punto; piensa?: boolean; transparencia?: number }
type Marca = MarcaGlobo | MarcaSonido
type Circulo = { cx: number; cy: number; r: number }
type TablaMarcas = Record<string, Record<string, Marca[]>>
type Elemento = { tipo: 'sfx' | 'globo'; texto: string }
// Hueco que ocupa cada elemento ya dibujado, en tanto por ciento de la vineta
type Caja = { x: number; y: number; w: number; h: number }
type Parte = 'globo' | 'boca' | 'sfx'
const MARCAS = bocadillosJson as unknown as TablaMarcas
// Alto de una vineta en las mismas unidades que su ancho, que vale 100
const ALTO_VINETA = (976 / 576) * 100
// Las onomatopeyas van al principio del texto, en mayusculas, y cada palabra
// acaba en exclamacion o en puntos suspensivos: ¡BOOOOM!, ¡PUM... PUM... PUM!
// Si hay varias, van separadas por una barra y cada una se coloca por su cuenta,
// y entonces sus palabras pueden ir sin nada detras: BLA / BLA / BLA BLA
const ONOMATOPEYA = /^(?:¡?[A-ZÁÉÍÓÚÑÜ]{2,}(?:!|\.\.\.!?)\s*(?:\/\s*)?)+/
const ONOMATOPEYAS_CON_BARRA =
  /^(?:(?:¡?[A-ZÁÉÍÓÚÑÜ]{2,}(?:!|\.\.\.!?)?\s*)+\/\s*)+(?:¡?[A-ZÁÉÍÓÚÑÜ]{2,}(?:!|\.\.\.!?)?\s*)*/
const CLAVE_EDITOR = 'tajopages.bocadillos.editor'
const CLAVE_MARCAS = 'tajopages.bocadillos.marcas'
// Nunca se ve una barra de desplazamiento vertical: si un texto no cabe se puede
// desplazar igual, con la rueda o con el dedo, pero sin barra
const SIN_BARRA = '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden'

// Recortes de los marcos. El estallido y la grieta son puntas dibujadas a mano; la
// nube y la salpicadura salen del radio que tienen en cada angulo, en fraccion de
// su caja. t es el angulo desde arriba, en el sentido de las agujas del reloj
const ESTALLIDO =
  'polygon(49.8% 1.8%, 58.6% 13.1%, 68.5% 5.3%, 70.3% 17.8%, 85.1% 15.6%, 80.3% 28.3%, 94.8% 29.7%, 85.6% 43.5%, 99.8% 51.9%, 87.6% 58.0%, 93.0% 66.5%, 80.1% 70.2%, 84.0% 82.4%, 72.2% 80.7%, 69.1% 95.5%, 57.5% 87.8%, 50.0% 98.6%, 42.9% 86.4%, 29.0% 95.4%, 27.6% 81.7%, 17.3% 83.7%, 20.2% 70.7%, 5.6% 67.3%, 13.0% 56.3%, 0.6% 48.2%, 13.6% 44.3%, 6.4% 30.2%, 19.6% 27.9%, 14.5% 16.9%, 30.1% 18.7%, 30.5% 6.9%, 43.8% 11.5%)'
const GRIETA =
  'polygon(47.1% 2.3%, 60.2% 18.2%, 74.1% 7.9%, 76.6% 29.4%, 90.6% 31.5%, 81.7% 42.5%, 92.9% 56.8%, 78.0% 64.6%, 84.0% 76.7%, 66.3% 81.2%, 60.2% 96.2%, 52.7% 82.2%, 37.7% 92.0%, 30.2% 75.9%, 15.2% 84.1%, 17.9% 67.4%, 3.7% 57.1%, 16.8% 46.2%, 9.7% 34.3%, 27.5% 27.7%, 27.9% 11.4%, 42.8% 14.5%)'
function poligono(puntos: number, radio: (t: number) => number) {
  const lista: string[] = []
  for (let i = 0; i < puntos; i++) {
    const t = (i / puntos) * Math.PI * 2
    const r = radio(t)
    lista.push(`${(50 + 100 * r * Math.sin(t)).toFixed(1)}% ${(50 - 100 * r * Math.cos(t)).toFixed(1)}%`)
  }
  return `polygon(${lista.join(', ')})`
}
// Doce bultos redondos
const NUBE = poligono(180, (t) => 0.4 + 0.1 * Math.abs(Math.sin(6 * t)))
// Un borde que ondula y siete chorros: angulo por donde sale cada uno, lo que se
// alarga y lo ancho que es, en radianes
const CHORROS: [number, number, number][] = [
  [0, 0.125, 0.279],
  [0.95, 0.132, 0.295],
  [1.9, 0.13, 0.294],
  [2.75, 0.101, 0.257],
  [3.6, 0.138, 0.272],
  [4.5, 0.136, 0.229],
  [5.35, 0.119, 0.24]
]
const SALPICADURA = poligono(240, (t) => {
  let r = 0.36 - 0.015 * Math.cos(5 * t)
  for (const [centro, largo, ancho] of CHORROS) {
    const d = Math.atan2(Math.sin(t - centro), Math.cos(t - centro))
    if (Math.abs(d) < ancho) r = Math.max(r, 0.36 + largo * Math.cos((d / ancho) * (Math.PI / 2)) ** 0.6)
  }
  return Math.min(r, 0.5)
})

// Cada forma con sus colores de partida y su giro; fondo null es que no lleva
// relleno. alto y ancho: cuanto sobresale el marco del texto por arriba y abajo y
// por los lados, en tanto por ciento de su alto y de su ancho, mas letras (em) en
// la salpicadura, la nube y las ondas para que no queden planas con una sola
// linea. limite: ancho maximo del texto para que todo el marco quepa en la vineta;
// tope: tamanio maximo de la letra. Las medidas van en cqw
const FORMAS: Record<
  Forma,
  {
    nombre: string
    letras: string
    fondo: string | null
    giro: number
    recorte: string | null
    alto: string
    ancho: string
    limite: number
    tope: number
  }
> = {
  estallido: {
    nombre: 'Estallido',
    letras: '#ffc93c',
    fondo: '#ffffff',
    giro: -8,
    recorte: ESTALLIDO,
    alto: '-55%',
    ancho: '-32%',
    limite: 56,
    tope: 12
  },
  grieta: {
    nombre: 'Grieta',
    letras: '#dfe7ef',
    fondo: '#2b3a55',
    giro: -6,
    recorte: GRIETA,
    alto: '-62%',
    ancho: '-40%',
    limite: 51,
    tope: 12
  },
  salpicadura: {
    nombre: 'Salpicadura',
    letras: '#ffffff',
    fondo: '#7fd6ff',
    giro: -5,
    recorte: SALPICADURA,
    alto: '-40% - 1.5em',
    ancho: '-48%',
    limite: 47,
    tope: 11
  },
  // En las ondas, alto y ancho son los del anillo de fuera, y su limite es para todo
  ondas: {
    nombre: 'Ondas',
    letras: '#ff4d4d',
    fondo: null,
    giro: -4,
    recorte: null,
    alto: '-25% - 1.45em',
    ancho: '-10% - 1.4em',
    limite: 92,
    tope: 11
  },
  nube: {
    nombre: 'Nube',
    letras: '#7fd6ff',
    fondo: '#ffffff',
    giro: -4,
    recorte: NUBE,
    alto: '-42% - 0.6em',
    ancho: '-40%',
    limite: 51,
    tope: 12
  },
  ninguna: {
    nombre: 'Sin marco',
    letras: '#ffc93c',
    fondo: null,
    giro: -7,
    recorte: null,
    alto: '0%',
    ancho: '0%',
    limite: 84,
    tope: 13
  }
}
const LISTA_FORMAS = Object.keys(FORMAS) as Forma[]
// Cada recorte tambien como imagen, para las mascaras que vacian el contorno y la
// sombra cuando el fondo deja ver la vineta: si no, se verian a traves de el
const MASCARAS: Partial<Record<Forma, string>> = {}
for (const forma of LISTA_FORMAS) {
  const recorte = FORMAS[forma].recorte
  if (!recorte) continue
  const puntos = recorte.slice('polygon('.length, -1).replace(/%/g, '')
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none">' +
    `<polygon points="${puntos}"/></svg>`
  MASCARAS[forma] = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}
// Brillo del relleno: reflejo de metal en la grieta y de luz en el agua
const BRILLOS: Partial<Record<Forma, string>> = {
  grieta: 'linear-gradient(160deg, rgba(255, 255, 255, 0.28) 0%, rgba(255, 255, 255, 0) 48%)',
  salpicadura: 'radial-gradient(circle at 38% 32%, rgba(255, 255, 255, 0.55) 0%, rgba(255, 255, 255, 0) 45%)'
}
// Gotas sueltas de la salpicadura: posicion en tanto por ciento de su marco, lado
// y grosor del borde
const GOTAS: [number, number, number, number][] = [
  [59.8, -3.6, 6.1, 0.9],
  [99.9, 26.5, 5.4, 0.9],
  [98, 76.8, 6.8, 0.9],
  [60.9, 101, 4.6, 0.7],
  [16.8, 94.8, 5.7, 0.9]
]
// Anillos de las ondas, de fuera a dentro: cuanto se separan del de dentro (em), su
// grosor y su opacidad. El de dentro va un 25 % mas alto y un 10 % mas ancho que el
// texto, mas casi media letra, para que ninguna esquina lo toque. Lleva borde negro
const ANILLOS: [number, number, number][] = [
  [1, 0.7, 0.35],
  [0.5, 0.9, 0.6],
  [0, 1.1, 1]
]
// Colores para elegir en el editor; con el selector vale cualquier otro
const PALETA: [string, string][] = [
  ['Fuego', '#ffc93c'],
  ['Brasa', '#ff8a1f'],
  ['Latido', '#ff4d4d'],
  ['Agua', '#7fd6ff'],
  ['Ácido', '#9be15d'],
  ['Dragón', '#c49be8'],
  ['Acero', '#dfe7ef'],
  ['Hueso', '#fff4dc'],
  ['Blanco', '#ffffff'],
  ['Acero oscuro', '#2b3a55']
]
// Letras de las onomatopeyas: contorno negro y tres pasos de canto hacia abajo a la
// derecha, que las levantan del marco. En el agua el canto es azul oscuro
function sombraLetras(canto: string) {
  const c = 0.54
  const contorno: Punto[] = [
    [-c, -c],
    [c, -c],
    [-c, c],
    [c, c],
    [0, -c],
    [0, c],
    [-c, 0],
    [c, 0]
  ]
  return [
    ...contorno.map(([x, y]) => `${x}cqw ${y}cqw 0 #111`),
    ...[0.7, 1.05, 1.4].map((d) => `${d}cqw ${d}cqw 0 ${canto}`)
  ].join(', ')
}
const SOMBRA_LETRAS = sombraLetras('#111')
const SOMBRA_LETRAS_AGUA = sombraLetras('#0b3b66')

// El editor solo existe en local y dura lo que la pestana: se abre con
// ?bocadillos, y la marca se guarda porque la web reescribe la direccion al cargar
const EDITOR_BOCADILLOS = (() => {
  if (!EN_NAVEGADOR) return false
  const { hostname, search } = window.location
  if (hostname !== 'localhost' && hostname !== '127.0.0.1') return false
  try {
    if (new URLSearchParams(search).has('bocadillos')) sessionStorage.setItem(CLAVE_EDITOR, '1')
    return sessionStorage.getItem(CLAVE_EDITOR) === '1'
  } catch {
    return false
  }
})()

// Separa el texto de una vineta en lo que va dentro, que son las onomatopeyas del
// principio y lo que dicen los personajes entre comillas, y la narracion, que es
// lo que sobra y sigue yendo debajo
function partesDe(texto: string, idioma: 'es' | 'en') {
  const sonido = texto.match(ONOMATOPEYAS_CON_BARRA) ?? texto.match(ONOMATOPEYA)
  const resto = sonido ? texto.slice(sonido[0].length) : texto
  const comillas = idioma === 'es' ? /«([^»]*)»/g : /“([^”]*)”/g
  const elementos: Elemento[] = (sonido?.[0].split('/') ?? [])
    .map((trozo) => trozo.trim())
    .filter(Boolean)
    .map((trozo) => ({ tipo: 'sfx', texto: trozo }))
  for (const dicho of resto.matchAll(comillas)) elementos.push({ tipo: 'globo', texto: dicho[1].trim() })
  const narracion = resto.replace(comillas, ' ').replace(/\s+/g, ' ').trim()
  return { elementos, narracion }
}

// Cada elemento necesita su marca, en el mismo orden y del mismo tipo: si el
// texto cambia y ya no cuadran, la vineta vuelve a llevar todo su texto debajo
function marcaCuadra(elemento: Elemento | undefined, marca: Marca) {
  return !!elemento && (elemento.tipo === 'sfx') === 'sfx' in marca
}

function marcasCompletas(elementos: Elemento[], marcas: Marca[]) {
  return (
    elementos.length > 0 &&
    marcas.length === elementos.length &&
    marcas.every((marca, i) => marcaCuadra(elementos[i], marca))
  )
}

// Bocadillo de pensamiento: en vez de cola, tres circulitos cada vez mas pequenos
// que van del borde del bocadillo hacia la cabeza, repartidos por el camino
function circulosDe(globo: { cx: number; cy: number; rx: number; ry: number }, cabeza: Punto): Circulo[] {
  const mx = cabeza[0]
  const my = (cabeza[1] * ALTO_VINETA) / 100
  const dx = mx - globo.cx
  const dy = my - globo.cy
  const largo = Math.hypot(dx, dy)
  if (!largo || !globo.rx || !globo.ry) return []
  const borde = 1 / Math.hypot(dx / globo.rx, dy / globo.ry)
  if (borde >= 1) return []
  const ux = dx / largo
  const uy = dy / largo
  const ex = globo.cx + dx * borde
  const ey = globo.cy + dy * borde
  // Con un recorrido minimo, para que se vean los tres aunque el bocadillo este cerca
  const camino = Math.max(largo * (1 - borde) - 1.2, 11)
  const escala = Math.min(Math.max(camino / 12, 0.85), 1.25)
  const [r1, r2, r3] = [2.8 * escala, 1.9 * escala, 1.2 * escala]
  // Nunca se tocan entre si; si sobra camino, el del medio queda a mitad y el ultimo
  // llega hasta la cabeza
  const p1 = r1 + 0.9
  const p2 = p1 + r1 + r2 + 1
  const p3 = p2 + r2 + r3 + 1
  const final = Math.max(camino - r3, p3)
  const posiciones = [p1, p2 + (final - p3) / 2, final]
  return posiciones.map((p, i) => ({ cx: ex + ux * p, cy: ey + uy * p, r: [r1, r2, r3][i] }))
}

// Cuanto hay que mover un elemento para que no se salga de la vineta, en tanto
// por ciento, dejando un pequenio margen. Si no cabe, se centra
function encajar(inicio: number, largo: number, margen: number) {
  const r = (n: number) => Math.round(n * 100) / 100
  if (largo >= 100 - 2 * margen) return r(50 - (inicio + largo / 2))
  if (inicio < margen) return r(margen - inicio)
  if (inicio + largo > 100 - margen) return r(100 - margen - (inicio + largo))
  return 0
}

// Una forma que no existe, por un error en el JSON, se queda en estallido
function formaDe(marca: MarcaSonido): Forma {
  return marca.forma && LISTA_FORMAS.includes(marca.forma) ? marca.forma : 'estallido'
}

// Transparencia del fondo entre 0 y 100; las onomatopeyas sin fondo no tienen
function transparenciaDe(marca: Marca) {
  if ('sfx' in marca && !FORMAS[formaDe(marca)].fondo) return 0
  return Math.round(Math.min(Math.max(Number(marca.transparencia) || 0, 0), 100))
}

// En los bocadillos tampoco se guarda una transparencia de 0
function limpiarGlobo(marca: MarcaGlobo): MarcaGlobo {
  const limpia: MarcaGlobo = { boca: marca.boca, globo: marca.globo }
  if (marca.piensa) limpia.piensa = true
  const transparencia = transparenciaDe(marca)
  if (transparencia) limpia.transparencia = transparencia
  return limpia
}

// Tamanio de una onomatopeya entre el 30 y el 200 %; sin escala va al 100
function escalaDe(marca: MarcaSonido) {
  return Math.round(Math.min(Math.max(Number(marca.escala) || 100, 30), 200))
}

// Inclinacion de una onomatopeya entre -90 y 90 grados
function giroDe(marca: MarcaSonido) {
  const giro = Number(marca.giro)
  return Number.isFinite(giro) ? Math.round(Math.min(Math.max(giro, -90), 90)) : FORMAS[formaDe(marca)].giro
}

// Solo se guarda lo que cambia: un color igual al de partida de su forma sobra, y
// una transparencia de 0, un tamanio del 100 % o el giro de su forma tambien
function limpiarSonido(marca: MarcaSonido): MarcaSonido {
  const forma = formaDe(marca)
  const { letras, fondo } = FORMAS[forma]
  const limpia: MarcaSonido = { sfx: marca.sfx, forma }
  if (marca.letras && marca.letras !== letras) limpia.letras = marca.letras
  if (marca.fondo && fondo && marca.fondo !== fondo) limpia.fondo = marca.fondo
  const transparencia = transparenciaDe(marca)
  if (transparencia) limpia.transparencia = transparencia
  const escala = escalaDe(marca)
  if (escala !== 100) limpia.escala = escala
  const giro = giroDe(marca)
  if (giro !== FORMAS[forma].giro) limpia.giro = giro
  return limpia
}

// Tamanio de la letra de una onomatopeya y ancho maximo de su texto, en cqw. Las
// largas se encogen para que su palabra mas larga quepa sin partirse: cada letra
// ocupa como mucho algo mas de media letra de alto (0,52 em). Las ondas miden el
// texto mas un 20 % y 2,8 letras de alto
function medidasOnomatopeya(texto: string, forma: Forma) {
  const { limite, tope } = FORMAS[forma]
  const mayor = Math.max(...texto.split(/\s+/).map((trozo) => trozo.length)) * 0.52
  if (forma === 'ondas') {
    const tamano = Math.min(tope, limite / (mayor * 1.2 + 2.8))
    return { tamano, ancho: (limite - 2.8 * tamano) / 1.2 }
  }
  return { tamano: Math.min(tope, limite / mayor), ancho: limite }
}

// Cola del bocadillo: un triangulo que sale del borde de la elipse y apunta a la
// boca, quedandose a un paso de ella. Tiene un largo minimo para que siempre se
// vea aunque el bocadillo este pegado a la cara. Da sus tres puntos: la base, que
// se mete un poco dentro del bocadillo, la punta y el otro lado de la base
function colaDe(globo: { cx: number; cy: number; rx: number; ry: number }, boca: Punto): Punto[] | null {
  const mx = boca[0]
  const my = (boca[1] * ALTO_VINETA) / 100
  const dx = mx - globo.cx
  const dy = my - globo.cy
  const largo = Math.hypot(dx, dy)
  if (!largo || !globo.rx || !globo.ry) return null
  // Fraccion del camino hacia la boca en la que se cruza el borde de la elipse
  const borde = 1 / Math.hypot(dx / globo.rx, dy / globo.ry)
  // La boca queda dentro del bocadillo: no hay por donde sacar la cola
  if (borde >= 1) return null
  const ux = dx / largo
  const uy = dy / largo
  const ex = globo.cx + dx * borde
  const ey = globo.cy + dy * borde
  const punta = Math.max(largo * (1 - borde) - 1.2, 4)
  const ancho = Math.min(Math.max(punta * 0.45, 3), 7)
  // Los dos puntos de la base van sobre la propia elipse, a ambos lados de por donde
  // sale la cola y metidos 1,2 unidades hacia dentro. Asi cada lado de la cola cruza
  // el borde una sola vez y la union queda limpia aunque la cola salga de lado; con
  // la base recta, uno de sus extremos se quedaba fuera y hacia un pico
  const angulo = Math.atan2((ey - globo.cy) / globo.ry, (ex - globo.cx) / globo.rx)
  const paso = ancho / 2 / Math.hypot(globo.rx * Math.sin(angulo), globo.ry * Math.cos(angulo))
  const base = (a: number): Punto => {
    const px = globo.rx * Math.cos(a)
    const py = globo.ry * Math.sin(a)
    const k = 1 - 1.2 / Math.hypot(px, py)
    return [globo.cx + px * k, globo.cy + py * k]
  }
  return [base(angulo - paso), [ex + ux * punta, ey + uy * punta], base(angulo + paso)]
}

// Elipse de un bocadillo alrededor de su texto, con el mismo hueco por arriba que
// por los lados: el justo para que las esquinas del texto, con un pequenio margen,
// queden dentro del borde, que tiene 0,55 de grueso. Da los semiejes hasta el
// borde de fuera. El hueco se busca partiendo el intervalo por la mitad
function elipseDe(ancho: number, alto: number) {
  const x = ancho / 2 + 0.3
  const y = alto / 2 + 0.3
  let menos = 0
  let mas = Math.max(x, y)
  for (let i = 0; i < 30; i++) {
    const hueco = (menos + mas) / 2
    if ((x / (x + hueco)) ** 2 + (y / (y + hueco)) ** 2 > 1) menos = hueco
    else mas = hueco
  }
  return { rx: x + mas + 0.55, ry: y + mas + 0.55 }
}

// Contorno del bocadillo en una sola pieza: la elipse y su cola, sin raya entre
// las dos, para que el fondo pueda ser transparente. Cada lado de la cola sale de
// donde corta a la elipse, y la elipse da la vuelta larga de un corte al otro. El
// trazo va por la mitad del borde, que tiene 0,55 de grueso
function globoDe(globo: { cx: number; cy: number; rx: number; ry: number }, cola: Punto[] | null) {
  const rx = globo.rx - 0.275
  const ry = globo.ry - 0.275
  const f = (n: number) => n.toFixed(2)
  const arco = (hasta: Punto) => `A ${f(rx)} ${f(ry)} 0 1 1 ${f(hasta[0])} ${f(hasta[1])}`
  if (!cola) {
    const izquierda: Punto = [globo.cx - rx, globo.cy]
    return `M ${f(izquierda[0])} ${f(izquierda[1])} ${arco([globo.cx + rx, globo.cy])} ${arco(izquierda)} Z`
  }
  const [b1, punta, b2] = cola
  // La base queda dentro de la elipse y la punta fuera: el corte es la raiz positiva
  const corte = (b: Punto): Punto => {
    const dx = punta[0] - b[0]
    const dy = punta[1] - b[1]
    const ox = (b[0] - globo.cx) / rx
    const oy = (b[1] - globo.cy) / ry
    const a = (dx / rx) ** 2 + (dy / ry) ** 2
    const m = (ox * dx) / rx + (oy * dy) / ry
    const t = (-m + Math.sqrt(Math.max(m * m - a * (ox * ox + oy * oy - 1), 0))) / a
    return [b[0] + dx * t, b[1] + dy * t]
  }
  const c1 = corte(b1)
  const c2 = corte(b2)
  return `M ${f(c1[0])} ${f(c1[1])} L ${f(punta[0])} ${f(punta[1])} L ${f(c2[0])} ${f(c2[1])} ${arco(c1)} Z`
}

// Onomatopeya con su marco, centrada en su punto. El marco recortado lleva tres
// capas: la sombra, el contorno negro y el relleno, metido hacia dentro para que
// asome el contorno. medida recibe el hueco de todo el marco, que es lo que se mide
// para meterla dentro de la vineta y lo que coge el editor para arrastrarla
function Onomatopeya({
  texto,
  marca,
  medida
}: {
  texto: string
  marca: MarcaSonido
  medida: (nodo: HTMLElement | null) => void
}) {
  const forma = formaDe(marca)
  const datos = FORMAS[forma]
  const letras = marca.letras ?? datos.letras
  const fondo = marca.fondo ?? datos.fondo ?? undefined
  const opacidad = 1 - transparenciaDe(marca) / 100
  // Con el fondo transparente el contorno se queda en su franja y la sombra solo
  // asoma por fuera del marco
  const mascara = opacidad < 1 ? MASCARAS[forma] : undefined
  const { tamano, ancho } = medidasOnomatopeya(texto, forma)
  const hueco = (dentro = '0cqw'): CSSProperties => ({
    top: `calc(${datos.alto} + ${dentro})`,
    bottom: `calc(${datos.alto} + ${dentro})`,
    left: `calc(${datos.ancho} + ${dentro})`,
    right: `calc(${datos.ancho} + ${dentro})`
  })
  // Contorno negro: todo el recorte por debajo del relleno, o solo su franja por
  // encima cuando el relleno es transparente
  const contorno = datos.recorte && (
    <div
      className="absolute"
      style={{
        ...hueco(),
        clipPath: datos.recorte,
        background: '#111',
        ...(mascara && {
          maskImage: `${mascara}, ${mascara}`,
          maskPosition: 'center',
          maskSize: '100% 100%, calc(100% - 2.5cqw) calc(100% - 2.5cqw)',
          maskRepeat: 'no-repeat',
          maskComposite: 'subtract'
        })
      }}
    />
  )
  const gotas = (
    <div className="absolute" style={hueco()}>
      {GOTAS.map(([x, y, lado, borde]) => (
        <span
          key={`${x}-${y}`}
          className="absolute rounded-full"
          style={{
            left: `${x}%`,
            top: `${y}%`,
            width: `${lado}cqw`,
            height: `${lado}cqw`,
            boxSizing: 'border-box',
            transform: 'translate(-50%, -50%)',
            background: opacidad < 1 ? `color-mix(in srgb, ${fondo} ${opacidad * 100}%, transparent)` : fondo,
            border: `${borde}cqw solid #111`
          }}
        />
      ))}
    </div>
  )
  return (
    <div
      className="relative"
      style={{
        width: 'max-content',
        maxWidth: `${ancho}cqw`,
        fontSize: `${tamano}cqw`,
        lineHeight: 1,
        // Encogida, se reduce todo junto: letras, marco, contorno y sombras
        transform: `translate(-50%, -50%) rotate(${giroDe(marca)}deg) scale(${escalaDe(marca) / 100})`
      }}
    >
      {datos.recorte && (
        <>
          {forma !== 'salpicadura' && (
            <div
              className="absolute"
              style={{
                ...hueco(),
                clipPath: datos.recorte,
                background: '#111',
                opacity: 0.85,
                transform: 'translate(1.8cqw, 1.8cqw)',
                // Se le quita el marco, algo encogido para que no quede una raya
                // entre los dos: ese borde lo tapa el contorno
                ...(mascara && {
                  maskImage: `${mascara}, ${mascara}`,
                  maskPosition: '0 0, -1.5cqw -1.5cqw',
                  maskSize: '100% 100%, calc(100% - 0.6cqw) calc(100% - 0.6cqw)',
                  maskRepeat: 'no-repeat',
                  maskComposite: 'subtract'
                })
              }}
            />
          )}
          {!mascara && contorno}
          <div
            className="absolute"
            style={{
              // Transparente, se mete un poco bajo el contorno, que va encima
              ...hueco(mascara ? '0.95cqw' : '1.25cqw'),
              clipPath: datos.recorte,
              backgroundColor: fondo,
              backgroundImage: BRILLOS[forma],
              opacity: opacidad
            }}
          />
          {mascara && contorno}
        </>
      )}
      {forma === 'salpicadura' && gotas}
      {forma === 'ondas' &&
        ANILLOS.map(([fuera, grosor, opacidad], i) => (
          <span
            key={fuera}
            className="absolute"
            style={{
              top: `calc(-25% - ${0.45 + fuera}em)`,
              bottom: `calc(-25% - ${0.45 + fuera}em)`,
              left: `calc(-10% - ${0.4 + fuera}em)`,
              right: `calc(-10% - ${0.4 + fuera}em)`,
              borderRadius: '50%',
              border: `${grosor}cqw solid ${letras}`,
              opacity: opacidad,
              boxShadow: i === ANILLOS.length - 1 ? '0 0 0 0.54cqw #111, inset 0 0 0 0.54cqw #111' : undefined
            }}
          />
        ))}
      <span ref={medida} className="absolute" style={hueco()} />
      <span
        className="relative block text-center"
        style={{
          fontFamily: "'Bangers', 'IBM Plex Sans Variable', sans-serif",
          fontWeight: 400,
          letterSpacing: '0.04em',
          color: letras,
          transform: 'skewX(-6deg)',
          textShadow: forma === 'salpicadura' ? SOMBRA_LETRAS_AGUA : SOMBRA_LETRAS
        }}
      >
        {texto}
      </span>
    </div>
  )
}

// Los comics que vienen despues de uno, para ensenar sus portadas a su lado. brillos son las
// luces que se mueven sobre el dibujo (576x1280): destellos del rio, llamas, arena, ojos que
// parpadean, brillos de oro o luces de neon
type Siguiente = { clave: string; imagen: string; efecto: 'agua' | 'fuego' | 'arena' | 'ojos' | 'oro' | 'neon'; brillos: number[][] }
const SIGUIENTES: Record<string, Siguiente[]> = {
  'celestial-invader': [
    { clave: 'numero-2', imagen: 'proxima-2', efecto: 'agua', brillos: [[40, 640], [92, 612], [150, 640], [205, 596], [120, 690], [260, 566], [50, 712], [180, 664]] },
    { clave: 'numero-3', imagen: 'proxima-3', efecto: 'fuego', brillos: [[170, 604], [270, 600], [338, 545], [398, 606], [462, 552]] },
    { clave: 'numero-4', imagen: 'proxima-4', efecto: 'arena', brillos: [[60, 700], [200, 790], [20, 880], [260, 960], [90, 1040], [300, 1120], [150, 640], [380, 720]] }
  ]
}

// Portada de un comic que aun no se puede leer: la misma estructura y dos sellos en
// diagonal, EN CONSTRUCCION arriba e IMAGEN PROVISIONAL debajo
function PortadaProvisional({ clave, imagen, efecto, brillos, idioma, bordes }: Siguiente & { idioma: string; bordes: string }) {
  const { t } = useTranslation()
  return (
    <div className={`relative min-h-0 min-w-0 overflow-hidden border-crema ${bordes}`} style={{ containerType: 'size' }}>
      <ImagenConSpinner
        caja="h-full w-full"
        src={'/' + imagen + `-${idioma}.webp`}
        alt={t(`siguientes.${clave}`)}
        width={576}
        height={1280}
        className="h-full w-full object-cover"
      />
      <svg viewBox="0 0 576 1280" preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <radialGradient id={`llama-${clave}`}>
            <stop offset="0" stopColor="#ffe9a0" stopOpacity="0.95" />
            <stop offset="0.4" stopColor="#ff9a2b" stopOpacity="0.5" />
            <stop offset="1" stopColor="#ff5a1f" stopOpacity="0" />
          </radialGradient>
        </defs>
        {brillos.map(([x, y], i) => {
          const style = { animationDelay: `-${(i * 0.61).toFixed(2)}s` }
          if (efecto === 'fuego') return <circle key={i} className="antorcha" cx={x} cy={y} r={62} fill={`url(#llama-${clave})`} style={style} />
          if (efecto === 'agua') return <ellipse key={i} className="estrella" cx={x} cy={y} rx={22} ry={3} fill="#fff" style={style} />
          if (efecto === 'ojos')
            return (
              <g key={i} className="parpadeo" style={{ ...style, transformOrigin: `${x}px ${y}px` }}>
                {[-15, 15].map((lado) => (
                  <g key={lado}>
                    <circle cx={x + lado} cy={y} r={19} fill="#ffe14a" opacity={0.22} />
                    <ellipse cx={x + lado} cy={y} rx={11} ry={8} fill="#ffe14a" />
                    <ellipse cx={x + lado} cy={y} rx={2.6} ry={7} fill="#10201a" />
                  </g>
                ))}
              </g>
            )
          if (efecto === 'oro')
            return (
              <path
                key={i}
                className="estrella"
                d={`M${x} ${y - 30}Q${x + 3} ${y - 3} ${x + 30} ${y}Q${x + 3} ${y + 3} ${x} ${y + 30}Q${x - 3} ${y + 3} ${x - 30} ${y}Q${x - 3} ${y - 3} ${x} ${y - 30}z`}
                fill="#fffbe0"
                style={style}
              />
            )
          if (efecto === 'neon')
            return (
              <g key={i} className="nave" style={{ animationDelay: `-${i * 1.7}s`, animationDuration: `${7 + (i % 3) * 2}s` }}>
                <path d={`M-70 ${y}H0`} stroke={i % 2 ? '#ff6ad5' : '#7df4ff'} strokeWidth={4} strokeLinecap="round" opacity={0.55} />
                <ellipse cx={4} cy={y} rx={13} ry={5} fill="#fff" />
              </g>
            )
          return <path key={i} className="arena" d={`M${x} ${y}q60 -14 120 0t120 0`} fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" style={style} />
        })}
      </svg>
      {['construccion', 'provisional'].map((sello, i) => (
        <span
          key={sello}
          className="pointer-events-none absolute left-1/2 whitespace-nowrap border-accent bg-claro/85 text-center font-mono font-bold uppercase text-accent"
          style={{
            top: `calc(50% + ${i * 28}cqw)`,
            transform: 'translate(-50%, -50%) rotate(-38deg)',
            fontSize: '9.5cqw',
            lineHeight: 1.1,
            letterSpacing: '0.02em',
            padding: '2.2cqw 3cqw',
            borderWidth: '1.2cqw',
            borderRadius: '2cqw'
          }}
        >
          {t(`siguientes.${sello}`)}
        </span>
      ))}
    </div>
  )
}

// Lector de un comic: su portada va arriba a la izquierda, junto a las de los tres que vienen,
// con un boton para empezar a leer; detras va el indice de capitulos, cada capitulo se abre con su caratula y
// cada vineta va de borde a borde sobre su texto. No es ciclico: desde la portada
// no se retrocede y la ultima vineta no avanza mas. VOLVER lleva al indice, y
// desde el indice a la portada
function LectorComic({
  comic,
  capitulo
}: {
  comic: string
  capitulo: number | null
}) {
  const { t, i18n } = useTranslation()
  // La pantalla completa es del navegador: el estado solo se enciende si la
  // concede de verdad, asi nunca deja la pagina a medias
  const caja = useRef<HTMLDivElement>(null)
  const [aPantalla, setAPantalla] = useState(false)
  // Que pagina ha terminado de cargar su imagen. Al cambiar de pagina el valor
  // deja de coincidir y vuelve a salir el spinner, sin efectos de por medio
  const [cargadaEn, setCargadaEn] = useState(-1)
  // Marcas de bocadillos: las del archivo, y en el editor, encima, las que se
  // van marcando, que se guardan en el navegador para no perderlas al recargar
  const [marcas, setMarcas] = useState<TablaMarcas>(() => {
    if (!EDITOR_BOCADILLOS) return MARCAS
    try {
      const guardadas = JSON.parse(localStorage.getItem(CLAVE_MARCAS) ?? '{}') as TablaMarcas
      const juntas: TablaMarcas = { ...MARCAS }
      // Las onomatopeyas guardadas antes de que hubiera marcos toman el del archivo
      const conMarco = (m: Marca, delArchivo: Marca | undefined): Marca =>
        'sfx' in m && !m.forma && delArchivo && 'sfx' in delArchivo ? { ...delArchivo, sfx: m.sfx } : m
      // Si el texto de una vineta ha cambiado y lo guardado ya no cuadra con el pero
      // lo del archivo si, manda el archivo
      const lengua = i18n.resolvedLanguage === 'es' ? 'es' : 'en'
      for (const [c, tabla] of Object.entries(guardadas)) {
        const propias: Record<string, Marca[]> = { ...MARCAS[c] }
        for (const [cod, lista] of Object.entries(tabla)) {
          const guardada = lista.map((m, i) => conMarco(m, MARCAS[c]?.[cod]?.[i]))
          const delArchivo = MARCAS[c]?.[cod] ?? []
          const { elementos } = partesDe(t(`vinetas.${c}.${cod}`), lengua)
          propias[cod] =
            !marcasCompletas(elementos, guardada) && marcasCompletas(elementos, delArchivo) ? delArchivo : guardada
        }
        juntas[c] = propias
      }
      return juntas
    } catch {
      return MARCAS
    }
  })
  // En el editor, la boca marcada que espera el clic del bocadillo
  const [pendiente, setPendiente] = useState<{ codigo: string; punto: Punto } | null>(null)
  // En el editor, la onomatopeya elegida para cambiarle el marco y los colores
  const [elegida, setElegida] = useState<{ codigo: string; indice: number } | null>(null)
  const [copiado, setCopiado] = useState(false)
  // Cuando llega la letra de las onomatopeyas cambia su tamanio y hay que medir otra vez
  const [fuentes, setFuentes] = useState(0)
  // Colas de los bocadillos, que dependen del tamanio real con que se pinta cada
  // uno: se miden despues de dibujarlos
  const capa = useRef<HTMLDivElement>(null)
  const nodos = useRef<(HTMLElement | null)[]>([])
  // Cada bocadillo u onomatopeya que se saldria de la vineta se mete hacia dentro:
  // el ajuste depende de su tamanio real, que cambia con el idioma
  const [dibujo, setDibujo] = useState<{
    globos: string[]
    colas: boolean[]
    circulos: Circulo[][]
    cajas: (Caja | null)[]
    ajustes: Punto[]
  }>({
    globos: [],
    colas: [],
    circulos: [],
    cajas: [],
    ajustes: []
  })
  const { globos, colas, circulos, cajas, ajustes } = dibujo
  // En el editor, lo que se esta arrastrando: un bocadillo, su boca o una onomatopeya
  const editor = useRef<HTMLDivElement>(null)
  const [arrastre, setArrastre] = useState<{ indice: number; parte: Parte; dx: number; dy: number } | null>(null)
  const [anchoCapa, setAnchoCapa] = useState(0)
  // Aviso de que se puede pasar pagina con el teclado: se queda en todas las
  // paginas hasta que se pulsa el boton
  const [aviso, setAviso] = useState(false)
  // En un movil no hay teclado que usar. Se vigila el ancho en vez de mirarlo una
  // sola vez, para que el cartel se retire tambien al estrechar la ventana
  const [conTeclado, setConTeclado] = useState(false)
  const datos = COMICS[comic]
  const idioma = i18n.resolvedLanguage === 'es' ? 'es' : 'en'
  // Desde la pagina de un capitulo se entra por su caratula; si no, por la portada
  const [pagina, setPagina] = useState(() => {
    if (capitulo === null) return 0
    return capitulo === 1 ? 2 : datos.capitulos[capitulo - 2] + capitulo + 1
  })
  // La secuencia del lector: la portada, el indice, y luego cada capitulo con su
  // caratula por delante de sus vinetas. Todo lo demas se deduce de aqui
  const paginas: {
    tipo: 'portada' | 'indice' | 'caratula' | 'vineta'
    capitulo: number
    vineta: number
    enCapitulo: number
    delCapitulo: number
  }[] = [
    { tipo: 'portada', capitulo: 0, vineta: 0, enCapitulo: 0, delCapitulo: 0 },
    { tipo: 'indice', capitulo: 0, vineta: 0, enCapitulo: 0, delCapitulo: 0 }
  ]
  // En que pagina empieza cada capitulo, para que el indice pueda saltar a su caratula
  const inicioCapitulo: number[] = []
  let primera = 1
  datos.capitulos.forEach((fin, i) => {
    const ultimaDelCapitulo = Math.min(fin, datos.vinetas)
    const cuantas = ultimaDelCapitulo - primera + 1
    inicioCapitulo.push(paginas.length)
    paginas.push({ tipo: 'caratula', capitulo: i + 1, vineta: 0, enCapitulo: 0, delCapitulo: cuantas })
    for (let v = primera; v <= ultimaDelCapitulo; v++) {
      paginas.push({
        tipo: 'vineta',
        capitulo: i + 1,
        vineta: v,
        enCapitulo: v - primera + 1,
        delCapitulo: cuantas
      })
    }
    primera = fin + 1
  })
  const ultima = paginas.length - 1
  // La primera caratula: leyendo el comic las flechas no bajan de aqui, para
  // volver al indice o a la portada esta el boton VOLVER
  const PRIMERA_DEL_COMIC = 2
  const ir = (paso: number) =>
    setPagina((n) => {
      const destino = Math.min(Math.max(n + paso, 0), ultima)
      const enElComic = paginas[n].tipo === 'caratula' || paginas[n].tipo === 'vineta'
      return enElComic ? Math.max(destino, PRIMERA_DEL_COMIC) : destino
    })
  const actual = paginas[pagina]
  const codigo = String(actual.vineta).padStart(3, '0')
  const texto = actual.tipo === 'vineta' ? t(`vinetas.${comic}.${codigo}`) : ''
  // El texto de debajo no cambia hasta que la imagen de la pagina nueva ha
  // cargado: si no, se lee lo que viene mientras todavia gira el spinner
  const paginaDelTexto = cargadaEn >= 0 && cargadaEn < paginas.length ? paginas[cargadaEn] : actual
  const textoVisible =
    paginaDelTexto.tipo === 'vineta'
      ? t(`vinetas.${comic}.${String(paginaDelTexto.vineta).padStart(3, '0')}`)
      : ''
  // Lo que va dentro de la vineta que se esta viendo. Mientras sus marcas no esten
  // completas, todo su texto sigue debajo como siempre
  const partes =
    paginaDelTexto.tipo === 'vineta' ? partesDe(textoVisible, idioma) : { elementos: [], narracion: '' }
  const codigoVisible = String(paginaDelTexto.vineta).padStart(3, '0')
  const marcasVisibles = marcas[comic]?.[codigoVisible] ?? []
  const completas = marcasCompletas(partes.elementos, marcasVisibles)
  const textoDebajo = completas ? partes.narracion : textoVisible
  // Fuera del editor solo se dibujan las vinetas completas; en el editor, tambien
  // lo que se lleva marcado
  const marcasDibujadas =
    completas || EDITOR_BOCADILLOS
      ? marcasVisibles.slice(0, partes.elementos.length).map((m, i) => (marcaCuadra(partes.elementos[i], m) ? m : null))
      : []
  const hayCapa = actual.tipo === 'vineta' && paginaDelTexto.tipo === 'vineta'
  // Cada capitulo guarda su caratula y sus vinetas en su propia carpeta
  const capituloCod = String(actual.capitulo).padStart(2, '0')
  const carpetaCapitulo = `${datos.carpeta}/capitulo-${capituloCod}`
  const tituloCapitulo = t(`capitulos.${comic}.${actual.capitulo}`)
  // El contador lleva delante el capitulo, y cuenta dentro de el. El indice no
  // pertenece a ningun capitulo, asi que en su sitio lleva su propio rotulo
  const romano = ROMANOS[actual.capitulo - 1]
  const contador =
    actual.tipo === 'vineta'
      ? `${romano} · ${actual.enCapitulo}/${actual.delCapitulo}`
      : actual.tipo === 'indice'
        ? t('lector.indice')
        : romano

  // Flechas superpuestas en los laterales de la imagen, en caratulas y vinetas.
  // Cada una va en un circulo crema opaco para que se lea sobre cualquier fondo,
  // y se desvanece cuando no hay pagina a la que ir
  const ladoFlecha =
    // Sin anillo de foco: su zona ocupa todo el alto y el borde cruzaria la vineta
    'group pointer-events-auto absolute inset-y-0 flex cursor-pointer items-end outline-none disabled:cursor-default disabled:opacity-0'
  const circuloFlecha =
    'flex items-center justify-center rounded-full border border-black bg-claro/50 text-deep shadow-lg transition-colors group-hover:bg-accent group-hover:text-claro group-focus-visible:bg-accent group-focus-visible:text-claro'
  const medidaCirculo = { width: '13.75cqw', height: '13.75cqw' }
  // Chevron dibujado, no el caracter < o >: asi queda centrado de verdad en el
  // circulo y su tamanio y grosor no dependen de la tipografia
  const chevron = (haciaDelante: boolean, medida = '13cqw') => (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ width: medida, height: medida }}
    >
      <path d={haciaDelante ? 'M9 4.5 L16.5 12 L9 19.5' : 'M15 4.5 L7.5 12 L15 19.5'} />
    </svg>
  )
  // Van ancladas arriba y con el alto exacto de una vineta, 976/576 del ancho,
  // para quedar a la misma altura en las vinetas y en las caratulas, que se
  // centran en su hueco
  const flechasLaterales = (
    <div
      className="pointer-events-none absolute inset-x-0 top-0 z-10"
      style={{ height: '169.44cqw' }}
    >
      <button
        type="button"
        onClick={() => ir(-1)}
        disabled={pagina <= PRIMERA_DEL_COMIC}
        aria-label={t('paneles.anterior')}
        className={`${ladoFlecha} left-0 justify-start`}
        style={{ width: '17%', paddingLeft: '2.5cqw', paddingBottom: '3cqw' }}
      >
        <span className={circuloFlecha} style={medidaCirculo}>
          {chevron(false)}
        </span>
      </button>
      <button
        type="button"
        onClick={() => ir(1)}
        disabled={pagina === ultima}
        aria-label={t('paneles.siguiente')}
        className={`${ladoFlecha} right-0 justify-end`}
        style={{ width: '17%', paddingRight: '2.5cqw', paddingBottom: '3cqw' }}
      >
        <span className={circuloFlecha} style={medidaCirculo}>
          {chevron(true)}
        </span>
      </button>
    </div>
  )

  useEffect(() => {
    const mirar = () => {
      const dentro = document.fullscreenElement === caja.current
      setAPantalla(dentro)
    }
    document.addEventListener('fullscreenchange', mirar)
    return () => document.removeEventListener('fullscreenchange', mirar)
  }, [])

  // Al volver a la portada se sale de la pantalla completa, venga de donde venga:
  // del boton VOLVER, de la flecha o del teclado
  useEffect(() => {
    if (pagina === 0 && document.fullscreenElement === caja.current) {
      void document.exitFullscreen()
    }
  }, [pagina])

  // Las flechas del teclado pasan pagina sin que el lector tenga el foco, pero
  // solo con el comic abierto: en la portada y en el indice no hacen nada
  const leyendo = actual.tipo === 'caratula' || actual.tipo === 'vineta'
  useEffect(() => {
    if (!leyendo) return
    const teclas = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
      e.preventDefault()
      ir(e.key === 'ArrowLeft' ? -1 : 1)
    }
    window.addEventListener('keydown', teclas)
    return () => window.removeEventListener('keydown', teclas)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leyendo, ultima])

  useEffect(() => {
    const consulta = window.matchMedia('(min-width: 640px) and (min-aspect-ratio: 6/5)')
    const mirar = () => setConTeclado(consulta.matches)
    mirar()
    consulta.addEventListener('change', mirar)
    return () => consulta.removeEventListener('change', mirar)
  }, [])

  // Sale al abrir el comic y no se va solo: hay que pulsar el boton
  useEffect(() => {
    if (!leyendo || aviso || !conTeclado) return
    try {
      if (localStorage.getItem(AVISO_TECLADO)) return
    } catch {
      return
    }
    setAviso(true)
  }, [leyendo, aviso, conTeclado])

  // La marca se guarda al pulsar, no al ensenarlo: si no, bastaria con recargar
  // sin leerlo para perderlo para siempre
  const cerrarAviso = () => {
    setAviso(false)
    try {
      localStorage.setItem(AVISO_TECLADO, '1')
    } catch {
      // si el navegador no deja guardar, el aviso volvera a salir
    }
  }

  const alternarPantalla = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen()
      return
    }
    void caja.current?.requestFullscreen?.().catch(() => undefined)
  }

  // Icono de pantalla completa: cuatro esquinas que se abren o se cierran
  const iconoPantalla = (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ width: '6.5cqw', height: '6.5cqw' }}
    >
      {aPantalla ? (
        <>
          <path d="M9 4v5H4" />
          <path d="M15 4v5h5" />
          <path d="M9 20v-5H4" />
          <path d="M15 20v-5h5" />
        </>
      ) : (
        <>
          <path d="M4 9V4h5" />
          <path d="M20 9V4h-5" />
          <path d="M4 15v5h5" />
          <path d="M20 15v5h-5" />
        </>
      )}
    </svg>
  )

  // Si la vineta cambia de tamanio (ventana, pantalla completa) se vuelven a medir
  // los bocadillos
  useEffect(() => {
    const el = capa.current
    if (!hayCapa || !el) return
    const observador = new ResizeObserver(() => setAnchoCapa(el.getBoundingClientRect().width))
    observador.observe(el)
    return () => observador.disconnect()
  }, [hayCapa])

  // La letra de las onomatopeyas se pide al abrir el lector, para que este lista
  // cuando salga la primera, y al llegar se vuelve a medir todo
  useEffect(() => {
    const llegada = () => setFuentes((n) => n + 1)
    document.fonts.addEventListener('loadingdone', llegada)
    document.fonts.load("1em 'Bangers'").catch(() => {
      // sin la letra se ve la de repuesto, y ya queda medida con ella
    })
    return () => document.fonts.removeEventListener('loadingdone', llegada)
  }, [])

  const claveDibujo = JSON.stringify([codigoVisible, idioma, marcasDibujadas])
  useLayoutEffect(() => {
    const r = capa.current?.getBoundingClientRect()
    const nuevo: {
      globos: string[]
      colas: boolean[]
      circulos: Circulo[][]
      cajas: (Caja | null)[]
      ajustes: Punto[]
    } = {
      globos: [],
      colas: [],
      circulos: [],
      cajas: [],
      ajustes: []
    }
    if (r && r.width && r.height) {
      marcasDibujadas.forEach((m, i) => {
        const nodo = nodos.current[i]
        let b = nodo?.getBoundingClientRect()
        // Las lineas de un bocadillo van equilibradas y no llenan su caja, que se
        // queda con el ancho maximo: se mide lo que ocupa el texto de verdad
        if (m && nodo && 'boca' in m) {
          const rango = document.createRange()
          rango.selectNodeContents(nodo)
          const texto = rango.getBoundingClientRect()
          if (texto.width && texto.height) b = texto
        }
        if (!m || !b) {
          nuevo.globos.push('')
          nuevo.colas.push(false)
          nuevo.circulos.push([])
          nuevo.cajas.push(null)
          nuevo.ajustes.push([0, 0])
          return
        }
        // Todo en las unidades del svg: el ancho de la vineta vale 100 y el alto
        // va en esas mismas unidades. De un bocadillo se mide su texto y la elipse
        // se calcula alrededor; la onomatopeya ya trae medido todo su marco
        const escala = 100 / r.width
        const { rx, ry } =
          'boca' in m
            ? elipseDe(b.width * escala, b.height * escala)
            : { rx: (b.width / 2) * escala, ry: (b.height / 2) * escala }
        const elipse = {
          cx: (b.left + b.width / 2 - r.left) * escala,
          cy: (b.top + b.height / 2 - r.top) * escala,
          rx,
          ry
        }
        // Hueco que ocupa, en tanto por ciento de la vineta
        const caja: Caja = {
          x: elipse.cx - rx,
          y: ((elipse.cy - ry) / ALTO_VINETA) * 100,
          w: 2 * rx,
          h: ((2 * ry) / ALTO_VINETA) * 100
        }
        nuevo.cajas.push(caja)
        // Se calcula desde donde caeria sin ajuste, asi el resultado no cambia de
        // una pasada a otra
        const previo = ajustes[i] ?? [0, 0]
        nuevo.ajustes.push([encajar(caja.x - previo[0], caja.w, 1.5), encajar(caja.y - previo[1], caja.h, 1)])
        const cola = 'boca' in m && !m.piensa ? colaDe(elipse, m.boca) : null
        nuevo.globos.push('boca' in m ? globoDe(elipse, cola) : '')
        nuevo.colas.push(!!cola)
        nuevo.circulos.push('boca' in m && m.piensa ? circulosDe(elipse, m.boca) : [])
      })
    }
    setDibujo((viejo) => {
      // Diferencias de medicion minimas no cuentan: asi no se entra en un bucle
      const iguales = nuevo.ajustes.every(
        (a, i) =>
          Math.abs(a[0] - (viejo.ajustes[i]?.[0] ?? 0)) < 0.05 && Math.abs(a[1] - (viejo.ajustes[i]?.[1] ?? 0)) < 0.05
      )
      if (iguales && nuevo.ajustes.length === viejo.ajustes.length) nuevo.ajustes = viejo.ajustes
      return JSON.stringify(viejo) === JSON.stringify(nuevo) ? viejo : nuevo
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claveDibujo, anchoCapa, JSON.stringify(ajustes), fuentes])

  // ---- Editor de bocadillos (solo en local) ----
  const guardarMarcas = (lista: Marca[]) => {
    const nuevas: TablaMarcas = { ...marcas, [comic]: { ...marcas[comic], [codigoVisible]: lista } }
    setMarcas(nuevas)
    try {
      localStorage.setItem(CLAVE_MARCAS, JSON.stringify(nuevas))
    } catch {
      // sin sitio en el navegador: las marcas duran hasta recargar
    }
  }
  const redondear = (n: number) => Math.round(Math.min(Math.max(n, 0), 100) * 10) / 10
  const lista = cargadaEn === pagina && paginaDelTexto.tipo === 'vineta'
  // Punto del raton en tanto por ciento de la vineta
  const puntoDe = (e: { clientX: number; clientY: number }): Punto | null => {
    const r = editor.current?.getBoundingClientRect()
    if (!r || !r.width || !r.height) return null
    return [((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100]
  }
  const clicEditor = (e: EventoRaton<HTMLDivElement>) => {
    setElegida(null)
    if (!lista) return
    const crudo = puntoDe(e)
    if (!crudo) return
    const punto: Punto = [redondear(crudo[0]), redondear(crudo[1])]
    const hechas = marcasVisibles.slice(0, partes.elementos.length)
    const siguiente = partes.elementos[hechas.length]
    if (!siguiente) return
    if (siguiente.tipo === 'sfx') {
      // Recien puesta queda elegida, para darle ya su marco
      guardarMarcas([...hechas, { sfx: punto, forma: 'estallido' }])
      setElegida({ codigo: codigoVisible, indice: hechas.length })
    } else if (!pendiente || pendiente.codigo !== codigoVisible) {
      setPendiente({ codigo: codigoVisible, punto })
    } else {
      guardarMarcas([...hechas, { boca: pendiente.punto, globo: punto }])
      setPendiente(null)
    }
  }
  // Todo lo marcado se puede arrastrar: el bocadillo, su boca y las onomatopeyas.
  // Se guarda la distancia entre el raton y el punto para que no pegue un salto.
  // Lo que se coge queda elegido
  const empezarArrastre = (e: EventoPuntero<HTMLElement>, indice: number, parte: Parte, punto: Punto) => {
    e.stopPropagation()
    const p = puntoDe(e)
    if (!lista || !p) return
    e.currentTarget.setPointerCapture(e.pointerId)
    setArrastre({ indice, parte, dx: p[0] - punto[0], dy: p[1] - punto[1] })
    setElegida({ codigo: codigoVisible, indice })
  }
  const moverArrastre = (e: EventoPuntero<HTMLDivElement>) => {
    const p = puntoDe(e)
    if (!arrastre || !p) return
    const punto: Punto = [redondear(p[0] - arrastre.dx), redondear(p[1] - arrastre.dy)]
    const nuevas = marcasVisibles.slice()
    const m = nuevas[arrastre.indice]
    if (!m) return
    if ('sfx' in m) nuevas[arrastre.indice] = { ...m, sfx: punto }
    else if (arrastre.parte === 'boca') nuevas[arrastre.indice] = { ...m, boca: punto }
    else nuevas[arrastre.indice] = { ...m, globo: punto }
    guardarMarcas(nuevas)
  }
  const soltarArrastre = () => setArrastre(null)
  // Doble clic en un bocadillo: pasa de hablar a pensar y al reves
  const alternarPensamiento = (indice: number) => {
    const nuevas = marcasVisibles.slice()
    const m = nuevas[indice]
    if (!m || !('boca' in m)) return
    const { piensa, ...resto } = m
    nuevas[indice] = piensa ? resto : { ...resto, piensa: true }
    guardarMarcas(nuevas)
  }
  const rehacer = () => {
    if (!lista) return
    guardarMarcas([])
    setPendiente(null)
    setElegida(null)
  }
  // Lo elegido: de un bocadillo se cambia la transparencia, y de una onomatopeya
  // tambien su marco, sus colores, su tamanio y su giro. Al cambiar de marco vuelve
  // a los colores de partida del nuevo, sin transparencia, y conserva el tamanio y
  // el giro si se habia cambiado
  const indiceElegida = elegida?.codigo === codigoVisible ? elegida.indice : -1
  const marcaElegida = marcasDibujadas[indiceElegida]
  const sonidoElegido = marcaElegida && 'sfx' in marcaElegida ? marcaElegida : null
  const formaElegida = sonidoElegido ? formaDe(sonidoElegido) : 'estallido'
  const cambiarSonido = (cambio: Omit<MarcaSonido, 'sfx'>) => {
    if (!sonidoElegido) return
    const nuevas = marcasVisibles.slice()
    nuevas[indiceElegida] = limpiarSonido(
      cambio.forma
        ? { sfx: sonidoElegido.sfx, forma: cambio.forma, escala: sonidoElegido.escala, giro: sonidoElegido.giro }
        : { ...sonidoElegido, ...cambio }
    )
    guardarMarcas(nuevas)
  }
  const cambiarTransparencia = (transparencia: number) => {
    if (!marcaElegida) return
    if ('sfx' in marcaElegida) {
      cambiarSonido({ transparencia })
      return
    }
    const nuevas = marcasVisibles.slice()
    nuevas[indiceElegida] = limpiarGlobo({ ...marcaElegida, transparencia })
    guardarMarcas(nuevas)
  }
  // Salta a la siguiente vineta que tenga algo sin marcar
  const pendienteDe = (n: number) => {
    const p = paginas[n]
    if (p.tipo !== 'vineta') return false
    const cod = String(p.vineta).padStart(3, '0')
    const { elementos } = partesDe(t(`vinetas.${comic}.${cod}`), idioma)
    return elementos.length > 0 && !marcasCompletas(elementos, marcas[comic]?.[cod] ?? [])
  }
  const siguientePendiente = () => {
    for (let paso = 1; paso <= ultima; paso++) {
      const n = (pagina + paso) % (ultima + 1)
      if (pendienteDe(n)) {
        setPendiente(null)
        setPagina(n)
        return
      }
    }
  }
  const copiarMarcas = () => {
    const ordenadas: TablaMarcas = {}
    for (const c of Object.keys(marcas).sort()) {
      ordenadas[c] = {}
      for (const cod of Object.keys(marcas[c]).sort()) {
        if (marcas[c][cod].length) ordenadas[c][cod] = marcas[c][cod]
      }
    }
    void navigator.clipboard?.writeText(JSON.stringify(ordenadas, null, 2)).then(() => {
      setCopiado(true)
      window.setTimeout(() => setCopiado(false), 1500)
    })
  }
  let rotuloEditor = ''
  if (EDITOR_BOCADILLOS && actual.tipo === 'vineta') {
    let total = 0
    let hechas = 0
    for (let v = 1; v <= datos.vinetas; v++) {
      const cod = String(v).padStart(3, '0')
      const { elementos } = partesDe(t(`vinetas.${comic}.${cod}`), idioma)
      if (!elementos.length) continue
      total++
      if (marcasCompletas(elementos, marcas[comic]?.[cod] ?? [])) hechas++
    }
    const cuenta = `${hechas}/${total}`
    const siguiente = partes.elementos[marcasVisibles.length]
    const cuadran = marcasVisibles.every((m, i) => marcaCuadra(partes.elementos[i], m))
    // Un bocadillo que tapa la boca se queda sin cola: hay que colocarlo mas lejos
    const tapaBoca = marcasDibujadas.some(
      (m, i) => !!m && 'boca' in m && !colas[i] && !(circulos[i]?.length ?? 0)
    )
    const ayudas = ['arrastra para mover', 'clic para elegir']
    if (partes.elementos.some((el) => el.tipo === 'globo')) ayudas.push('doble clic en un bocadillo para que piense')
    rotuloEditor = !lista
      ? 'Cargando...'
      : !partes.elementos.length
        ? `Sin bocadillos · ${cuenta}`
        : !cuadran
          ? `Las marcas no cuadran con el texto: pulsa Rehacer · ${cuenta}`
          : completas
            ? tapaBoca
              ? `Un bocadillo tapa la boca y se queda sin cola: Rehacer · ${cuenta}`
              : `Lista: ${ayudas.join(', ')} · ${cuenta}`
            : siguiente?.tipo === 'sfx'
              ? `Clic donde va «${siguiente.texto}» · ${cuenta}`
              : pendiente?.codigo === codigoVisible
                ? `Ahora clic en el CENTRO del bocadillo · ${cuenta}`
                : `Clic en la BOCA de quien dice «${siguiente?.texto ?? ''}» · ${cuenta}`
  }

  // Spinner mientras la imagen de la pagina no ha cargado
  const marcarCargada = () => setCargadaEn(pagina)
  const spinner = cargadaEn !== pagina && <Spinner />

  // La barra inferior es la misma en las caratulas y en las vinetas
  const barra = (
    <div
      className="flex items-center justify-between border-t border-line/60"
      style={{ padding: '3cqw 3cqw' }}
    >
      <button
        type="button"
        onClick={() => setPagina(actual.tipo === 'indice' ? 0 : 1)}
        className="cursor-pointer whitespace-nowrap font-mono uppercase text-enlace transition-colors hover:text-accent"
        style={{ fontSize: '6.5cqw', letterSpacing: '0.1em', lineHeight: 1 }}
      >
        {`<< ${t('subs.volver')}`}
      </button>

      {/* Ya sin flechas: la navegacion va en los laterales de la imagen */}
      <div className="flex items-center" style={{ gap: '4cqw' }}>
        <span
          className="whitespace-nowrap font-mono text-muted"
          style={{ fontSize: '4.8cqw', letterSpacing: '0.1em', lineHeight: 1 }}
        >
          {contador}
        </span>
        <button
          type="button"
          onClick={alternarPantalla}
          aria-label={t('lector.pantalla')}
          title={t('lector.pantalla')}
          className="flex cursor-pointer items-center text-enlace transition-colors hover:text-accent"
        >
          {iconoPantalla}
        </button>
      </div>
    </div>
  )

  return (
    <div ref={caja} className={aPantalla ? 'relative h-full w-full bg-fondo' : 'h-full w-full'}>
      {/* La capa de dentro lleva la proporcion: al elemento que entra en pantalla
          completa el navegador le impone el 100% y no se le puede ganar */}
      <div
        className={aPantalla ? 'absolute inset-y-0 left-1/2 -translate-x-1/2' : 'h-full w-full'}
        style={aPantalla ? { aspectRatio: '720 / 1606' } : undefined}
      >
        <div
          className="relative flex h-full w-full flex-col border border-crema bg-fondo"
          style={{ containerType: 'size' }}
        >
          {/* El titulo principal de la pagina. En la portada va dibujado en la imagen, y en
              el indice se ve; en el resto queda para los lectores de pantalla y los buscadores */}
          {actual.tipo !== 'indice' && <h1 className="sr-only">{t(`fichas.${comic}.titulo`)}</h1>}
          {pagina === 0 ? (
            <>
              {/* La misma sinopsis que se lee en el indice, al pulsar LEER COMIC */}
              <p className="sr-only">{t(`fichas.${comic}.sinopsis`)}</p>
              <img
                src={`${datos.carpeta}/portada-${idioma}.webp`}
                alt={t('comics.portada')}
                width={576}
                height={1280}
                className="h-full w-full object-cover"
                onLoad={marcarCargada}
                onError={marcarCargada}
              />
              {/* Mes y ano en que se creo, debajo del numero, en pequeno y sin llamar la atencion */}
              <time
                dateTime={datos.fecha}
                className="pointer-events-none absolute whitespace-nowrap text-claro/75"
                style={{
                  left: '1.7cqw',
                  bottom: '1.2cqw',
                  fontFamily: "'IBM Plex Sans Variable', sans-serif",
                  fontWeight: 400,
                  fontSize: '4.1cqw',
                  lineHeight: 1,
                  textShadow: '0 0 0.8cqw rgb(0 0 0 / 0.9)'
                }}
              >
                {datos.fecha.split('-').reverse().join('-')}
              </time>
              {/* Centrado en la franja inferior de la portada, entre el numero y el sello */}
              <button
                type="button"
                onClick={() => ir(1)}
                className="absolute left-1/2 -translate-x-1/2 cursor-pointer whitespace-nowrap bg-deep font-mono uppercase text-claro shadow-lg transition-colors motion-safe:animate-pulse hover:animate-none hover:bg-accent hover:text-claro"
                style={{ bottom: '3.5cqw', padding: '3cqw 4.5cqw', fontSize: '5.5cqw', letterSpacing: '0.12em', lineHeight: 1, borderRadius: '1cqw' }}
              >
                {t('lector.leer')}
              </button>
            </>
          ) : actual.tipo === 'indice' ? (
            <>
              {/* El indice: el titulo del comic y su sinopsis, y debajo los capitulos con
                  su romano y su titulo, cada uno lleva directo a su caratula */}
              <div className={`min-h-0 flex-1 overflow-y-auto ${SIN_BARRA}`} style={{ padding: '7cqw 6cqw' }}>
                <h1
                  className="font-mono uppercase text-accent"
                  style={{ fontSize: '6.389cqw', letterSpacing: '0.278cqw', lineHeight: 1.25 }}
                >
                  {t(`fichas.${comic}.titulo`)}
                </h1>
                <p
                  className="text-ink/92"
                  style={{ fontSize: '5.972cqw', lineHeight: 1.38, marginTop: '2cqw', marginBottom: '8cqw' }}
                >
                  {t(`fichas.${comic}.sinopsis`)}
                </p>
                <h2
                  className="text-center font-mono uppercase text-muted"
                  style={{ fontSize: '6cqw', letterSpacing: '0.3em', lineHeight: 1 }}
                >
                  {t('lector.indice')}
                </h2>
                <ul style={{ marginTop: '6cqw' }}>
                  {datos.capitulos.map((_, i) => (
                    <li key={ROMANOS[i]} className="border-b border-line/40">
                      <button
                        type="button"
                        onClick={() => setPagina(inicioCapitulo[i])}
                        className="flex w-full cursor-pointer items-baseline text-left text-enlace transition-colors hover:text-accent"
                        style={{ gap: '4cqw', padding: '3.5cqw 1cqw' }}
                      >
                        <span
                          className="shrink-0 text-right font-mono text-muted"
                          style={{ width: '12cqw', fontSize: '5.6cqw', letterSpacing: '0.1em', lineHeight: 1 }}
                        >
                          {ROMANOS[i]}
                        </span>
                        <span
                          className="uppercase"
                          style={{ fontSize: '7.6cqw', letterSpacing: '0.04em', lineHeight: 1.2 }}
                        >
                          {t(`capitulos.${comic}.${i + 1}`)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              {barra}
            </>
          ) : actual.tipo === 'caratula' ? (
            <>
              {/* La caratula es un pergamino de 576x976 con el tercio de arriba
                  limpio: ahi es donde cae el rotulo del capitulo */}
              <div className="flex min-h-0 flex-1 items-center justify-center">
                <div className="relative w-full">
                  <img
                    src={`${carpetaCapitulo}/caratula-${capituloCod}.webp`}
                    alt={tituloCapitulo}
                    width={576}
                    height={976}
                    className="aspect-[576/976] w-full object-cover"
                    onLoad={marcarCargada}
                    onError={marcarCargada}
                  />
                  <div
                    className="absolute inset-x-0 top-0 flex flex-col items-center justify-center text-center"
                    style={{ height: '33%', padding: '0 9cqw' }}
                  >
                    <span
                      className="font-mono uppercase text-deep/70"
                      style={{ fontSize: '5.6cqw', letterSpacing: '0.3em', lineHeight: 1 }}
                    >
                      {`${t('lector.capitulo')} ${romano}`}
                    </span>
                    <span
                      className="uppercase text-deep"
                      style={{ fontSize: '12.6cqw', letterSpacing: '0.05em', lineHeight: 1.15, marginTop: '4cqw' }}
                    >
                      {tituloCapitulo}
                    </span>
                  </div>
                </div>
              </div>

              {barra}
            </>
          ) : (
            <>
              {/* Las vinetas se dibujan a 576x976: ocupan todo el ancho, tocando los
                  bordes, y dejan debajo sitio para textos de hasta tres lineas */}
              <img
                src={`${carpetaCapitulo}/vineta-${capituloCod}-${codigo}.webp`}
                alt={texto}
                width={576}
                height={976}
                className="aspect-[576/976] w-full shrink-0 object-cover"
                onLoad={marcarCargada}
                onError={marcarCargada}
              />
              <div className={`min-h-0 flex-1 overflow-y-auto ${SIN_BARRA}`} style={{ padding: '3cqw 5cqw' }}>
                <p className="text-ink/92" style={{ fontSize: '7.8cqw', lineHeight: 1.35 }}>
                  {textoDebajo}
                </p>
              </div>
              {barra}
            </>
          )}

          {(actual.tipo === 'caratula' || actual.tipo === 'vineta') && flechasLaterales}
          {/* Bocadillos y onomatopeyas, encima de la vineta y por debajo de las
              flechas. El bocadillo, con su cola o sus circulitos, se dibuja debajo
              en el svg, y su texto encima */}
          {hayCapa && (
            <div
              ref={capa}
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 z-[5]"
              style={{ height: `${ALTO_VINETA}cqw` }}
            >
              <svg className="absolute inset-0 h-full w-full" viewBox={`0 0 100 ${ALTO_VINETA}`}>
                {globos.map((d, i) => {
                  const m = marcasDibujadas[i]
                  if (!d || !m) return null
                  const relleno = 1 - transparenciaDe(m) / 100
                  return (
                    <g key={i}>
                      <path
                        d={d}
                        fill="#fff"
                        fillOpacity={relleno}
                        stroke="#111"
                        strokeWidth={0.55}
                        strokeLinejoin="round"
                      />
                      {circulos[i]?.map((c) => (
                        <circle
                          key={`${c.cx}-${c.cy}`}
                          cx={c.cx}
                          cy={c.cy}
                          r={c.r}
                          fill="#fff"
                          fillOpacity={relleno}
                          stroke="#111"
                          strokeWidth={0.55}
                        />
                      ))}
                    </g>
                  )
                })}
              </svg>
              {partes.elementos.map((el, i) => {
                const m = marcasDibujadas[i]
                if (!m) return null
                if ('sfx' in m) {
                  return (
                    <div
                      key={i}
                      className="absolute"
                      style={{ left: `${m.sfx[0] + (ajustes[i]?.[0] ?? 0)}%`, top: `${m.sfx[1] + (ajustes[i]?.[1] ?? 0)}%` }}
                    >
                      <Onomatopeya
                        texto={el.texto}
                        marca={m}
                        medida={(nodo) => {
                          nodos.current[i] = nodo
                        }}
                      />
                    </div>
                  )
                }
                return (
                  <div
                    key={i}
                    className="absolute"
                    style={{ left: `${m.globo[0] + (ajustes[i]?.[0] ?? 0)}%`, top: `${m.globo[1] + (ajustes[i]?.[1] ?? 0)}%` }}
                  >
                    {/* El texto manda: se mide este bloque y el svg dibuja el bocadillo
                        a su alrededor */}
                    <div
                      ref={(nodo) => {
                        nodos.current[i] = nodo
                      }}
                      className="text-center font-semibold"
                      style={{
                        width: 'max-content',
                        maxWidth: '40cqw',
                        transform: 'translate(-50%, -50%)',
                        fontSize: '4.2cqw',
                        lineHeight: 1.2,
                        color: '#111',
                        textWrap: 'balance'
                      }}
                    >
                      {el.texto}
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* Editor de bocadillos: solo en local y con ?bocadillos. Tapa las flechas
              para que los clics no pasen pagina; se pasa con las flechas del teclado */}
          {EDITOR_BOCADILLOS && actual.tipo === 'vineta' && (
            <div
              ref={editor}
              className="absolute inset-x-0 top-0 z-20 cursor-crosshair select-none"
              style={{ height: `${ALTO_VINETA}cqw`, touchAction: 'none' }}
              onClick={clicEditor}
              // Sin esto, tras un doble clic el navegador empezaba a arrastrar la
              // seleccion y cortaba el arrastre al primer movimiento
              onDragStart={(e) => e.preventDefault()}
              onPointerMove={moverArrastre}
              onPointerUp={soltarArrastre}
              onPointerCancel={soltarArrastre}
            >
              {/* Asas para arrastrar lo ya marcado. El bocadillo y la onomatopeya se
                  cogen por todo su hueco; la boca, por su punto rojo */}
              {marcasDibujadas.map((m, i) => {
                const caja = cajas[i]
                if (!m || !caja) return null
                const parar = (e: EventoRaton) => e.stopPropagation()
                const centro: Punto = 'sfx' in m ? m.sfx : m.globo
                return (
                  <div key={i}>
                    <div
                      className={`absolute cursor-move outline-2 outline-dashed ${
                        i === indiceElegida ? 'outline-[#ffc93c]' : 'outline-transparent hover:outline-[#ffc93c]'
                      }`}
                      style={{
                        left: `${caja.x}%`,
                        top: `${caja.y}%`,
                        width: `${caja.w}%`,
                        height: `${caja.h}%`,
                        borderRadius: 'sfx' in m ? '0.5rem' : '50%',
                        touchAction: 'none'
                      }}
                      onPointerDown={(e) => empezarArrastre(e, i, 'sfx' in m ? 'sfx' : 'globo', centro)}
                      onDoubleClick={(e) => {
                        e.stopPropagation()
                        alternarPensamiento(i)
                      }}
                      onClick={parar}
                    />
                    {'boca' in m && (
                      <span
                        className="absolute cursor-grab rounded-full border-2 border-white"
                        style={{
                          left: `${m.boca[0]}%`,
                          top: `${m.boca[1]}%`,
                          width: 14,
                          height: 14,
                          transform: 'translate(-50%, -50%)',
                          background: '#dc2626',
                          touchAction: 'none'
                        }}
                        onPointerDown={(e) => empezarArrastre(e, i, 'boca', m.boca)}
                        onClick={parar}
                      />
                    )}
                  </div>
                )
              })}
              {/* Las flechas de pantalla siguen funcionando: estas dos zonas invisibles
                  van justo encima de sus circulos, y el resto de la vineta queda para marcar */}
              {[false, true].map((adelante) =>
                (adelante ? pagina === ultima : pagina <= PRIMERA_DEL_COMIC) ? null : (
                  <button
                    key={String(adelante)}
                    type="button"
                    aria-label={t(adelante ? 'paneles.siguiente' : 'paneles.anterior')}
                    className="absolute cursor-pointer rounded-full"
                    style={{
                      bottom: '3cqw',
                      left: adelante ? undefined : '2.5cqw',
                      right: adelante ? '2.5cqw' : undefined,
                      width: '13.75cqw',
                      height: '13.75cqw'
                    }}
                    onClick={(e) => {
                      e.stopPropagation()
                      setPendiente(null)
                      ir(adelante ? 1 : -1)
                    }}
                  />
                )
              )}
              <div
                className="absolute inset-x-0 top-0 flex flex-wrap items-center gap-1.5 bg-black/80 px-2 py-1 font-mono text-[11px] leading-tight text-white"
                onClick={(e) => e.stopPropagation()}
              >
                <span className="min-w-0 grow">{rotuloEditor}</span>
                <button type="button" onClick={rehacer} className="cursor-pointer rounded bg-white/20 px-2 py-0.5">
                  Rehacer
                </button>
                <button
                  type="button"
                  onClick={siguientePendiente}
                  className="cursor-pointer rounded bg-white/20 px-2 py-0.5"
                >
                  Siguiente pendiente
                </button>
                <button
                  type="button"
                  onClick={copiarMarcas}
                  className="cursor-pointer rounded px-2 py-0.5 text-black"
                  style={{ background: '#ffc93c' }}
                >
                  {copiado ? 'Copiado' : 'Copiar JSON'}
                </button>
              </div>
              {/* Lo que se puede cambiar de lo elegido. Va justo debajo de la vineta,
                  encima del texto, para no tapar nada del dibujo */}
              {marcaElegida && (
                <div
                  className="absolute inset-x-0 flex cursor-default flex-col gap-1 bg-black px-2 py-1.5 font-mono text-[11px] leading-tight text-white"
                  style={{ top: '100%' }}
                  onClick={(e) => e.stopPropagation()}
                >
                  {sonidoElegido && (
                    <>
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="w-12 shrink-0">Marco</span>
                        {LISTA_FORMAS.map((f) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => cambiarSonido({ forma: f })}
                            className="cursor-pointer rounded px-1.5 py-0.5"
                            style={
                              f === formaElegida
                                ? { background: '#ffc93c', color: '#000' }
                                : { background: 'rgba(255, 255, 255, 0.2)' }
                            }
                          >
                            {FORMAS[f].nombre}
                          </button>
                        ))}
                      </div>
                      {(['letras', 'fondo'] as const).map((parte) => {
                        const deForma = FORMAS[formaElegida][parte]
                        // Las ondas y la onomatopeya sin marco no llevan fondo
                        if (!deForma) return null
                        const color = sonidoElegido[parte] ?? deForma
                        const poner = (nuevo: string) =>
                          cambiarSonido(parte === 'letras' ? { letras: nuevo } : { fondo: nuevo })
                        return (
                          <div key={parte} className="flex flex-wrap items-center gap-1">
                            <span className="w-12 shrink-0">{parte === 'letras' ? 'Letras' : 'Fondo'}</span>
                            {PALETA.map(([nombre, valor]) => (
                              <button
                                key={valor}
                                type="button"
                                title={nombre}
                                aria-label={nombre}
                                onClick={() => poner(valor)}
                                className="size-4 cursor-pointer rounded-full border border-white/50"
                                style={{
                                  background: valor,
                                  outline: valor === color ? '2px solid #ffc93c' : undefined,
                                  outlineOffset: 1
                                }}
                              />
                            ))}
                            <input
                              type="color"
                              value={color}
                              title="Otro color"
                              aria-label={`Otro color de ${parte}`}
                              onChange={(e) => poner(e.target.value)}
                              className="h-5 w-7 cursor-pointer"
                            />
                          </div>
                        )
                      })}
                    </>
                  )}
                  {sonidoElegido && (
                    <div className="flex items-center gap-1">
                      <span className="shrink-0">Tamaño</span>
                      <input
                        type="range"
                        min={30}
                        max={200}
                        step={5}
                        value={escalaDe(sonidoElegido)}
                        aria-label="Tamaño de la onomatopeya"
                        onChange={(e) => cambiarSonido({ escala: Number(e.target.value) })}
                        className="min-w-0 grow cursor-pointer"
                        style={{ accentColor: '#ffc93c' }}
                      />
                      <span className="w-10 shrink-0 text-right">{escalaDe(sonidoElegido)} %</span>
                    </div>
                  )}
                  {sonidoElegido && (
                    <div className="flex items-center gap-1">
                      <span className="shrink-0">Giro</span>
                      <input
                        type="range"
                        min={-90}
                        max={90}
                        step={1}
                        value={giroDe(sonidoElegido)}
                        aria-label="Giro de la onomatopeya"
                        onChange={(e) => cambiarSonido({ giro: Number(e.target.value) })}
                        className="min-w-0 grow cursor-pointer"
                        style={{ accentColor: '#ffc93c' }}
                      />
                      <span className="w-10 shrink-0 text-right">{giroDe(sonidoElegido)}°</span>
                    </div>
                  )}
                  {(!sonidoElegido || FORMAS[formaElegida].fondo) && (
                    <div className="flex items-center gap-1">
                      <span className="shrink-0">Transparencia</span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={transparenciaDe(marcaElegida)}
                        aria-label="Transparencia del fondo"
                        onChange={(e) => cambiarTransparencia(Number(e.target.value))}
                        className="min-w-0 grow cursor-pointer"
                        style={{ accentColor: '#ffc93c' }}
                      />
                      <span className="w-10 shrink-0 text-right">{transparenciaDe(marcaElegida)} %</span>
                    </div>
                  )}
                </div>
              )}
              {pendiente?.codigo === codigoVisible && (
                <span
                  className="absolute rounded-full border-2 border-white"
                  style={{
                    left: `${pendiente.punto[0]}%`,
                    top: `${pendiente.punto[1]}%`,
                    width: 12,
                    height: 12,
                    transform: 'translate(-50%, -50%)',
                    background: '#dc2626'
                  }}
                />
              )}
            </div>
          )}


          {aviso && conTeclado && leyendo && (
            <div className="absolute inset-x-0 z-30 flex justify-center" style={{ bottom: '17cqw' }}>
              {/* En dos lineas: el texto con sus teclas arriba y el boton debajo,
                  porque todo seguido no cabe en el ancho del lector */}
              <div
                className="flex flex-col items-center rounded-[3cqw] bg-deep/90 font-mono uppercase text-claro shadow-lg"
                style={{ padding: '3cqw 4cqw', gap: '2.6cqw', fontSize: '2.9cqw', letterSpacing: '0.08em', lineHeight: 1 }}
              >
                <span className="flex items-center" style={{ gap: '2.5cqw' }}>
                  {t('lector.teclado')}
                  {/* Las dos teclas que se pueden usar, dibujadas */}
                  <span className="flex items-center" style={{ gap: '1.2cqw' }}>
                    {[false, true].map((haciaDelante) => (
                      <span
                        key={String(haciaDelante)}
                        className="flex items-center justify-center rounded border border-claro/70"
                        style={{ width: '5.2cqw', height: '5.2cqw' }}
                      >
                        {chevron(haciaDelante, '3cqw')}
                      </span>
                    ))}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={cerrarAviso}
                  className="cursor-pointer whitespace-nowrap rounded-full bg-accent font-mono uppercase text-claro transition-colors motion-safe:animate-pulse hover:animate-none hover:bg-claro hover:text-deep"
                  style={{ padding: '1.8cqw 4cqw', letterSpacing: '0.08em', lineHeight: 1 }}
                >
                  {t('lector.entendido')}
                </button>
              </div>
            </div>
          )}
          {actual.tipo !== 'indice' && spinner}
        </div>
      </div>
    </div>
  )
}

// Direccion de contacto con boton de copiar, en la pantalla de contacto
function BloqueCorreo() {
  const { t } = useTranslation()
  const [copiado, setCopiado] = useState(false)

  const copiar = () => {
    if (!navigator.clipboard) return
    void navigator.clipboard.writeText(CORREO).then(() => {
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    })
  }

  return (
    <div className="flex flex-wrap items-center" style={{ gap: '4cqw', marginTop: '6cqw' }}>
      <a
        href={`mailto:${CORREO}`}
        className="break-all font-mono text-crema underline decoration-accent/70 underline-offset-4 transition-colors hover:text-accent"
        style={{ fontSize: '6.6cqw', letterSpacing: 0 }}
      >
        {CORREO}
      </a>
      <button
        type="button"
        onClick={copiar}
        className="cursor-pointer border border-accent bg-accent font-mono uppercase text-claro transition-colors hover:border-crema hover:bg-crema"
        style={{ fontSize: '4.9cqw', letterSpacing: '0.04em', padding: '2cqw 3cqw' }}
      >
        {copiado ? t('contacto.copiado') : t('contacto.copiar')}
      </button>
    </div>
  )
}

// Pantalla de la seccion de contacto: texto y la direccion como enlace
function PantallaContacto() {
  const { t } = useTranslation()

  return (
    <div
      className={`flex h-full w-full flex-col overflow-y-auto border border-crema bg-fondo ${SIN_BARRA}`}
      style={{ containerType: 'size' }}
    >
      <ImagenConSpinner
        caja="w-full shrink-0"
        estiloCaja={{ height: '31cqh' }}
        src="/contacto.webp"
        alt={t('contacto.titulo')}
        width={900}
        height={900}
        className="h-full w-full object-cover"
      />
      <div style={{ padding: '6cqw' }}>
        <h1
          className="font-mono uppercase text-accent"
          style={{ fontSize: '8.5cqw', letterSpacing: '0.08em', marginBottom: '3cqw' }}
        >
          {t('contacto.titulo')}
        </h1>
        <p className="text-ink/92" style={{ fontSize: '7cqw', lineHeight: 1.5 }}>
          {t('contacto.texto')}
        </p>
        <BloqueCorreo />
      </div>
    </div>
  )
}

// Entradas que no se pulsan mientras su pagina esta a la vista: dentro se entra con el boton de
// su dibujo, ENTRAR, en el cartel de la saga y en las portadas de sus comics
const SIN_PULSAR = ['sagas/toletum-saga', 'sagas/toletum-saga/toletum-saga-webcomics', 'toletum-saga-extras']

// La pagina de las sagas ensena sus carteles: en el menu, su boton es el unico y se llama SAGAS
const MARCA: Record<string, string> = { sagas: 'sagas/toletum-saga' }
// Lo mismo en EXTRAS: el boton de sus carteles se llama igual que la seccion
const EXTRAS = 'toletum-saga-extras'

// Primer nivel que se ve al abrir una seccion: en los webcomics, directamente las sagas
const nivelRaiz = (indice: number) => (SLUGS.en[indice] === 'webcomics' ? 'sagas' : null)

// Nivel del menu con el que se llega a una pagina
function nivelAlLlegar(indice: number, sub: number | null) {
  const slug = sub === null ? undefined : subsDe(indice)?.en[sub]
  return slug && SIN_PULSAR.includes(slug) ? padreDe(slug) : nivelAbierto(indice, sub)
}

// Nivel al que se sube desde otro. El de los comics de una saga no se ensena: es el nombre de cada
// uno, que va en la direccion, y se sigue hasta el menu de la saga, con las portadas a la vista
function nivelAlSubir(desde: string) {
  const arriba = padreDe(desde)
  return arriba && PORTADAS[claveDe(arriba)] ? padreDe(arriba) : arriba
}

// Las sagas que vienen despues de la primera, con su cartel provisional
const SAGAS_SIGUIENTES: Siguiente[] = [
  { clave: 'creatures', imagen: 'saga-creatures', efecto: 'ojos', brillos: [[290, 1010], [70, 1000], [478, 900], [200, 1185], [400, 1200], [90, 860], [330, 900]] },
  { clave: 'golden-horn', imagen: 'saga-golden-horn', efecto: 'oro', brillos: [[506, 690], [360, 670], [70, 806], [240, 975], [480, 850], [350, 1000], [130, 560], [440, 480]] },
  { clave: 'mooons', imagen: 'saga-mooons', efecto: 'neon', brillos: [[0, 400], [0, 590], [0, 690], [0, 500], [0, 860]] }
]
// Los mismos dibujos en EXTRAS, con su rotulo
const EXTRAS_SIGUIENTES: Siguiente[] = SAGAS_SIGUIENTES.map((saga) => ({
  ...saga,
  clave: `${saga.clave}-extras`,
  imagen: saga.imagen.replace('saga-', 'extras-')
}))

// Antorchas del cartel de TOLETUM
const ANTORCHAS = [[101, 918], [151, 893], [240, 868], [285, 855], [369, 868], [414, 888], [462, 922], [526, 950]]

// Carteles de presentacion de las sagas, por el slug de su pagina: el dibujo, sus letras, el
// comic por el que se empieza y donde estan las antorchas del dibujo (576x1280)
// textos es el grupo de «sagas» con su nombre, su lema y su descripcion;
// siguientes, los carteles que van a su lado
const SAGAS: Record<
  string,
  { textos: string; fondo: string; letras: string; primero: string; antorchas: number[][]; siguientes: Siguiente[] }
> = {
  sagas: {
    textos: 'toletum-saga',
    fondo: 'cartel-toletum.webp',
    letras: 'titulo-toletum.webp',
    primero: 'toletum-saga-webcomics',
    antorchas: ANTORCHAS,
    siguientes: SAGAS_SIGUIENTES
  },
  'toletum-saga-extras': {
    textos: 'toletum-saga-extras',
    fondo: 'cartel-toletum.webp',
    letras: 'titulo-toletum.webp',
    primero: 'extras-overview',
    antorchas: ANTORCHAS,
    siguientes: EXTRAS_SIGUIENTES
  }
}

// Estrellas que titilan sobre las dibujadas: x, y, radio y segundos de retraso
const ESTRELLAS = [
  [253, 322, 1.4, 2.9], [32, 423, 2.4, 3.7], [72, 239, 2.4, 2.1], [120, 280, 1.4, 3.8], [38, 278, 1.8, 0.8],
  [329, 308, 2.4, 3.5], [357, 409, 2.4, 1.0], [265, 496, 1.8, 0.4], [319, 19, 1.8, 2.3], [331, 532, 1.4, 1.7],
  [307, 453, 1.8, 0.6], [324, 277, 1.4, 0.3], [485, 299, 2.4, 2.1], [494, 363, 1.4, 4.0], [434, 219, 2.4, 2.5],
  [376, 458, 2.4, 2.4], [215, 343, 1.4, 3.4], [246, 296, 2.4, 2.5], [309, 482, 1.4, 0.2], [96, 304, 2.4, 2.7],
  [346, 30, 1.8, 1.2], [168, 432, 2.4, 2.7], [91, 312, 2.4, 0.8], [466, 311, 1.4, 1.0], [174, 351, 2.4, 0.0],
  [57, 477, 1.4, 1.5], [383, 309, 2.4, 0.4], [224, 446, 1.4, 0.5], [75, 68, 2.4, 0.7], [165, 53, 2.4, 2.0]
]

// Los carteles de las cuatro sagas en partes iguales. En el de la primera, el dibujo a toda su parte, con las estrellas y las antorchas en
// movimiento, sus letras y un boton que lleva a su primer comic
function CartelSaga({
  pagina,
  idioma,
  abrir
}: {
  pagina: string
  idioma: SupportedLanguage
  abrir: (slug: string, capitulo: number | null) => void
}) {
  const { t } = useTranslation()
  const { textos, fondo, letras, primero, antorchas, siguientes } = SAGAS[pagina]
  const { indice, sub } = destinoDe(primero)
  const antes = t(`sagas.${textos}.antes`)
  const mascara = `url(/${letras})`
  return (
    <div className="grid h-full w-full grid-cols-2 grid-rows-2 border border-crema bg-deep">
    <div
      className="relative min-h-0 min-w-0 overflow-hidden border-b border-r border-crema"
      style={{ containerType: 'size' }}
    >
      <ImagenConSpinner
        caja="h-full w-full"
        src={'/' + fondo}
        alt={t(`sagas.${textos}.alt`)}
        width={576}
        height={1280}
        className="h-full w-full object-cover"
      />
      <svg
        viewBox="0 0 576 1280"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="antorcha">
            <stop offset="0" stopColor="#ffe9a0" stopOpacity="0.9" />
            <stop offset="0.35" stopColor="#ffb13b" stopOpacity="0.45" />
            <stop offset="1" stopColor="#ff8a1f" stopOpacity="0" />
          </radialGradient>
        </defs>
        {ESTRELLAS.map(([x, y, r, d]) => (
          <circle key={`${x}-${y}`} className="estrella" cx={x} cy={y} r={r} fill="#fff" style={{ animationDelay: `-${d}s` }} />
        ))}
        {antorchas.map(([x, y], i) => (
          <circle key={x} className="antorcha" cx={x} cy={y} r={38} fill="url(#antorcha)" style={{ animationDelay: `-${i * 0.37}s` }} />
        ))}
      </svg>
      <div className="absolute inset-x-0 top-0 text-center text-claro" style={{ padding: '9cqw 5cqw 0' }}>
        <h1>
          <span className="block font-mono uppercase" style={{ fontSize: '10cqw', letterSpacing: antes.length > 5 ? '0.15em' : '0.5em', marginRight: antes.length > 5 ? '-0.15em' : '-0.5em', lineHeight: 1 }}>
            {antes}
          </span>
          <span className="relative block" style={{ marginTop: '2.7cqw' }}>
            <img src={'/' + letras} alt={t(`sagas.${textos}.nombre`)} width={1290} height={230} className="h-auto w-full drop-shadow-[0_2px_6px_rgb(0_0_0/0.8)]" />
            <span
              aria-hidden="true"
              className="destello absolute inset-0"
              style={{ maskImage: mascara, WebkitMaskImage: mascara, maskSize: '100% 100%', WebkitMaskSize: '100% 100%' }}
            />
          </span>
        </h1>
        {PAGINAS[idioma][pagina] && <p className="sr-only">{PAGINAS[idioma][pagina].bloques[0].texto}</p>}
        <p className="font-mono uppercase" style={{ fontSize: '7.8cqw', letterSpacing: '0.02em', lineHeight: 1.25, marginTop: '4cqw' }}>
          {t(`sagas.${textos}.lema`)}
        </p>
      </div>
      <a
        {...enlaceA(rutaDe(idioma, indice, sub), () => abrir(primero, null))}
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap bg-accent font-mono uppercase text-claro shadow-lg transition-colors motion-safe:animate-pulse hover:animate-none hover:bg-claro hover:text-deep"
        style={{ padding: '4cqw 6cqw', fontSize: '9.5cqw', letterSpacing: '0.12em', lineHeight: 1, borderRadius: '1.6cqw' }}
      >
        {t('sagas.empezar')}
      </a>
    </div>
      {siguientes.map((siguiente, i) => (
        <PortadaProvisional key={siguiente.clave} {...siguiente} idioma={idioma} bordes={['border-b', 'border-r', ''][i]} />
      ))}
    </div>
  )
}

// Pagina de las portadas de una saga, con el comic por el que se empieza
const PORTADAS: Record<string, string> = { 'toletum-saga-webcomics': 'celestial-invader' }

function PortadasSaga({
  pagina,
  idioma,
  abrir
}: {
  pagina: string
  idioma: SupportedLanguage
  abrir: (slug: string, capitulo: number | null) => void
}) {
  const { t } = useTranslation()
  const comic = PORTADAS[pagina]
  const { indice, sub } = destinoDe(PAGINA_DE[comic])
  const aPortada = enlaceA(rutaDe(idioma, indice, sub), () => abrir(PAGINA_DE[comic], null))
  return (
    <div className="relative flex h-full w-full flex-col border border-crema bg-fondo">
      <h1 className="sr-only">{t(`subs.${pagina}`)}</h1>
      {/* Las cuatro portadas de la saga en partes iguales: la primera se lee y las otras
          tres, de los comics que vienen, solo se ven */}
      <div className="grid h-full w-full grid-cols-2 grid-rows-2">
        <div className="relative min-h-0 min-w-0 overflow-hidden border-b border-r border-crema" style={{ containerType: 'size' }}>
          {/* El dibujo y su boton, ENTRAR, llevan a la portada entera */}
          <a {...aPortada} tabIndex={-1} className="block h-full w-full">
          <img
            src={`${COMICS[comic].carpeta}/portada-${idioma}.webp`}
            alt={t('comics.portada')}
            width={576}
            height={1280}
            className="h-full w-full object-cover"
          />
          </a>
          <a
            {...aPortada}
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 cursor-pointer whitespace-nowrap bg-accent font-mono uppercase text-claro shadow-lg transition-colors motion-safe:animate-pulse hover:animate-none hover:bg-claro hover:text-deep"
            style={{ padding: '4cqw 6cqw', fontSize: '9.5cqw', letterSpacing: '0.12em', lineHeight: 1, borderRadius: '1.6cqw' }}
          >
            {t('sagas.empezar')}
          </a>
        </div>
        {(SIGUIENTES[comic] ?? []).map((siguiente, i) => (
          <PortadaProvisional key={siguiente.clave} {...siguiente} idioma={idioma} bordes={['border-b', 'border-r', ''][i]} />
        ))}
      </div>
    </div>
  )
}

// Pagina de texto: imagen, bloques, boton del capitulo si lo tiene y dos enlaces para
// seguir
function PantallaTexto({
  slug,
  idioma,
  abrir
}: {
  slug: string
  idioma: SupportedLanguage
  abrir: (slug: string, capitulo: number | null) => void
}) {
  const { t } = useTranslation()
  const pagina = PAGINAS[idioma][slug]
  const cap = CAPITULOS[slug]
  const caminoA = (destino: string) => {
    const { indice, sub } = destinoDe(destino)
    return rutaDe(idioma, indice, sub)
  }

  // El nombre de una pagina como en el menu: el apartado del que cuelga y el de su boton
  const nombreEnElMenu = (destino: string) => {
    const { indice, sub } = destinoDe(destino)
    const padre = padreDe(subsDe(indice)?.en[sub] ?? '')
    const suyo = CAPITULOS[destino]
      ? `${t('paginas.resumen', { capitulo: ROMANOS[CAPITULOS[destino].capitulo - 1] })}: ${t(`subs.${destino}`)}`
      : t(`subs.${destino}`)
    return `${padre ? t(`subs.${claveDe(padre)}`) : t(`secciones.v${indice}`)} \u203a ${suyo}`
  }

  return (
    <CajaTexto clave={`${slug}-${idioma}`}>
      <div className="w-full overflow-hidden" style={{ aspectRatio: '576 / 400' }}>
        <ImagenConSpinner
          caja="h-full w-full"
          src={'/' + pagina.imagen}
          alt={pagina.alt}
          width={576}
          height={400}
          className="vaiven h-full w-full object-cover"
        />
      </div>
      <article style={{ padding: '5cqw 6cqw 17cqw' }}>
        <h1
          className="font-mono uppercase text-accent"
          style={{ fontSize: '8cqw', lineHeight: 1.15, letterSpacing: '0.04em' }}
        >
          {/* El mismo nombre que lleva su boton en el menu */}
          {cap ? `${t('paginas.resumen', { capitulo: ROMANOS[cap.capitulo - 1] })}: ${t(`subs.${slug}`)}` : t(`subs.${slug}`)}
        </h1>
        {pagina.bloques.map((bloque) => (
          <section key={bloque.titulo} style={{ marginTop: '5cqw' }}>
            <h2 className="font-mono uppercase text-accent" style={{ fontSize: '6.389cqw', lineHeight: 1.2 }}>
              {bloque.titulo}
            </h2>
            <p className="text-ink/92" style={{ fontSize: '5.972cqw', lineHeight: 1.38, marginTop: '1.5cqw' }}>
              {bloque.texto}
            </p>
          </section>
        ))}
        {cap && (
          <a
            {...enlaceA(caminoA(PAGINA_DE[cap.comic]), () => abrir(PAGINA_DE[cap.comic], cap.capitulo))}
            className="block bg-accent text-center font-mono uppercase text-claro transition-colors motion-safe:animate-pulse hover:animate-none hover:bg-claro hover:text-deep"
            style={{ fontSize: '6cqw', lineHeight: 1.2, padding: '4cqw 3cqw', marginTop: '7cqw' }}
          >
            {t('paginas.leer')}
          </a>
        )}
        <nav aria-label={t('paginas.sigue')} style={{ marginTop: '7cqw' }}>
          <p className="font-mono uppercase text-crema" style={{ fontSize: '5cqw' }}>
            {t('paginas.sigue')}
          </p>
          {SIGUE[slug].map((destino) => (
            <a
              key={destino}
              {...enlaceA(caminoA(destino), () => abrir(destino, null))}
              className="block border border-crema/60 text-crema transition-colors hover:border-accent hover:text-accent"
              style={{ fontSize: '5.6cqw', lineHeight: 1.25, padding: '3cqw 4cqw', marginTop: '2.5cqw' }}
            >
              {nombreEnElMenu(destino)}
            </a>
          ))}
        </nav>
      </article>
    </CajaTexto>
  )
}

// ruta solo la pasa servidor.tsx al compilar; en el navegador sale de la direccion
export default function App({ ruta = RUTA_INICIAL }: { ruta?: Destino | null }) {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage ?? 'en'
  const [intro, setIntro] = useState<'dentro' | 'saliendo' | 'fuera'>(() =>
    tocaPresentacion() ? 'dentro' : 'fuera'
  )
  const [seccion, setSeccion] = useState(ruta?.indice ?? 0)
  const [subActiva, setSubActiva] = useState<number | null>(() => subInicial(ruta))
  // El submenu se abre al entrar en la seccion y tambien al llegar por una ruta anidada
  const [enSubmenu, setEnSubmenu] = useState(
    ruta ? abreSubmenu(ruta.indice) : false
  )
  // Nivel abierto del submenu: la entrada de la que cuelgan los botones que se ven, o null si
  // es el primero. En el HTML que leen los buscadores sale siempre abierto el de dentro, para que
  // cada pagina enlace con las que cuelgan de ella
  const [grupo, setGrupo] = useState<string | null>(() => {
    if (!ruta) return null
    return ruta === RUTA_INICIAL ? nivelAlLlegar(ruta.indice, ruta.sub) : nivelAbierto(ruta.indice, ruta.sub)
  })
  // Capitulo por el que se abre el comic cuando se llega desde su pagina
  const [capitulo, setCapitulo] = useState<number | null>(null)
  // Cambia cada vez que se elige una pagina: asi el comic se abre siempre por donde toca
  const [visita, setVisita] = useState(0)
  const [pantallaCompleta, setPantallaCompleta] = useState(false)
  const menu = useRef<HTMLElement>(null)
  const [borde, setBorde] = useState({ izq: 0, der: 0, ancho: 0, arriba: 0, caja: 0, ordenador: false })
  const [esEscritorio, setEsEscritorio] = useState(false)
  const [esTableta, setEsTableta] = useState(false)
  const zonaImagen = useRef<HTMLDivElement>(null)
  const pie = useRef<HTMLElement>(null)
  const logoIntro = useRef<HTMLImageElement>(null)
  const logoCabecera = useRef<HTMLImageElement>(null)
  const sloganIntro = useRef<HTMLParagraphElement>(null)
  const sloganCabecera = useRef<HTMLSpanElement>(null)
  const [viaje, setViaje] = useState<string | undefined>(undefined)
  const [viajeSlogan, setViajeSlogan] = useState<(string | undefined)[]>([])

  // La presentacion entra, se mantiene el tiempo de leer el eslogan, y se corta
  // sola o con cualquier clic o tecla
  useEffect(() => {
    if (intro !== 'dentro') return
    try {
      sessionStorage.setItem(INTRO_VISTA, '1')
    } catch {
      // Sin sessionStorage la presentacion sale en cada carga, que era lo de antes
    }

    const saltar = () => setIntro((actual) => (actual === 'dentro' ? 'saliendo' : actual))
    const aSalir = setTimeout(saltar, 8000)
    const sucesos = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const
    sucesos.forEach((suceso) => window.addEventListener(suceso, saltar, { passive: true }))

    return () => {
      clearTimeout(aSalir)
      sucesos.forEach((suceso) => window.removeEventListener(suceso, saltar))
    }
  }, [intro])

  // El vuelo del logo dura 900ms: al terminar se retira la presentacion entera
  useEffect(() => {
    if (intro !== 'saliendo') return
    const aFuera = setTimeout(() => setIntro('fuera'), 1100)
    return () => clearTimeout(aFuera)
  }, [intro])

  // El destino se mide en pantalla, asi encaja con la cabecera en cualquier tamano
  useEffect(() => {
    if (intro !== 'saliendo') return
    const recorrido = (a?: DOMRect, b?: DOMRect) =>
      a && b ? `translate(${b.left - a.left}px, ${b.top - a.top}px) scale(${b.width / a.width})` : undefined

    setViaje(recorrido(logoIntro.current?.getBoundingClientRect(), logoCabecera.current?.getBoundingClientRect()))
    // En la presentacion el eslogan va en una linea si cabe y arriba va en dos: cada mitad vuela a su sitio
    setViajeSlogan(
      [0, 1].map((i) =>
        recorrido(
          sloganIntro.current?.querySelectorAll('span')[i]?.getBoundingClientRect(),
          sloganCabecera.current?.querySelectorAll('span')[i]?.getBoundingClientRect()
        )
      )
    )
  }, [intro])

  // Si el navegador no admite pantalla completa sobre el contenedor (Safari en iPhone),
  // se expande por CSS y el resultado visual es el mismo
  const alternarPantallaCompleta = () => {
    const zona = zonaImagen.current
    if (!zona) return
    if (document.fullscreenElement) {
      void document.exitFullscreen()
      return
    }
    if (typeof zona.requestFullscreen === 'function') {
      zona.requestFullscreen().catch(() => setPantallaCompleta((v) => !v))
      return
    }
    setPantallaCompleta((v) => !v)
  }

  // En escritorio todo se agrupa en un escenario del ancho de menu mas imagen
  useEffect(() => {
    const consulta = window.matchMedia('(min-width: 640px) and (min-aspect-ratio: 6/5)')
    const vertical = window.matchMedia('(min-width: 640px) and (max-aspect-ratio: 1199/1000)')
    const mirar = () => {
      setEsEscritorio(consulta.matches)
      setEsTableta(vertical.matches)
    }
    mirar()
    consulta.addEventListener('change', mirar)
    vertical.addEventListener('change', mirar)
    return () => {
      consulta.removeEventListener('change', mirar)
      vertical.removeEventListener('change', mirar)
    }
  }, [])

  // Si el menu no cabe ni con los botones al alto de su texto, se aprieta: menos aire dentro de cada
  // boton y entre las letras, sin cambiar su tamano (clase menu-apretado de index.css)
  useEffect(() => {
    const n = menu.current
    if (!n) return
    const ajustar = () => {
      n.classList.remove('menu-apretado')
      if (n.scrollHeight > n.clientHeight + 1) n.classList.add('menu-apretado')
    }
    const observador = new ResizeObserver(ajustar)
    observador.observe(n)
    ajustar()
    void document.fonts.ready.then(ajustar)
    return () => observador.disconnect()
  }, [grupo, enSubmenu, seccion, i18n.resolvedLanguage])

  // Los bordes del grupo salen de la imagen, que no se mueve de su sitio
  useEffect(() => {
    const n = menu.current
    const z = zonaImagen.current
    if (!n || !z) return
    const medir = () => {
      const r = z.getBoundingClientRect()
      setBorde({
        izq: Math.round(r.left - n.offsetWidth),
        caja: Math.round(r.left),
        der: Math.round(r.right),
        ancho: n.offsetWidth,
        // El alto libre que queda por encima de la caja: en movil es lo que ocupa el logo
        arriba: Math.round(r.top),
        // Desde 1200px de ancho no es una tableta: el pie va mas grande
        ordenador: window.innerWidth >= 1200
      })
    }
    const observador = new ResizeObserver(medir)
    observador.observe(z)
    observador.observe(n)
    medir()
    window.addEventListener('resize', medir)
    return () => {
      observador.disconnect()
      window.removeEventListener('resize', medir)
    }
  }, [])

  useEffect(() => {
    const alCambiar = () => setPantallaCompleta(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', alCambiar)
    return () => document.removeEventListener('fullscreenchange', alCambiar)
  }, [])

  const mostrar = (indice: number, sub: number | null = null, porCapitulo: number | null = null) => {
    setCapitulo(porCapitulo)
    setVisita((n) => n + 1)
    // Al abrir el comic por un capitulo ya se esta dentro de el
    setGrupo(porCapitulo === null ? nivelAlLlegar(indice, sub) : nivelAbierto(indice, sub))
    setSeccion(indice)
    setSubActiva(sub)
  }

  // Pulsar en el menu anade una entrada al historial: el boton atras funciona
  const elegirSeccion = (indice: number) => {
    // Las secciones con submenu abren ya su primera subruta, para no dejar el hueco vacio
    const sub = abreSubmenu(indice) ? 0 : null
    mostrar(indice, sub)
    setEnSubmenu(abreSubmenu(indice))
    setGrupo(nivelRaiz(indice))
    window.history.pushState(null, '', rutaDe(language, indice, sub))
  }

  // Una entrada del submenu: si tiene paginas dentro, abre su nivel
  const elegirEntrada = (entrada: string) => {
    const sub = subDe(seccion, entrada)
    mostrar(seccion, sub)
    setGrupo(abreNivel(seccion, entrada) && !SIN_PULSAR.includes(entrada) ? entrada : padreDe(entrada))
    window.history.pushState(null, '', rutaDe(language, seccion, sub))
  }

  // Pagina que queda a la vista al subir desde un nivel: la suya. Si es un grupo sin pagina, la del
  // nivel de arriba si sale en ese menu (las portadas, los carteles), y si no, la primera del menu
  const subAlSubir = (desde: string) => {
    const slugs = subsDe(seccion)?.en ?? []
    const arriba = padreDe(desde)
    if (slugs.includes(desde) || !arriba) return subDe(seccion, desde)
    const enElMenu = arriba !== nivelAlSubir(desde) || MARCA[arriba]
    return subDe(seccion, enElMenu ? arriba : nivelDe(seccion, arriba)[0])
  }

  // VOLVER desde un nivel de dentro: sube uno, con lo suyo a la vista
  const subirNivel = (desde: string) => {
    const sub = subAlSubir(desde)
    mostrar(seccion, sub)
    setGrupo(nivelAlSubir(desde))
    window.history.pushState(null, '', rutaDe(language, seccion, sub))
  }

  // Enlaces de dentro de una pagina de texto: pueden llevar a otra seccion
  const abrirPagina = (slug: string, porCapitulo: number | null) => {
    const { indice, sub } = destinoDe(slug)
    mostrar(indice, sub, porCapitulo)
    setEnSubmenu(abreSubmenu(indice))
    window.history.pushState(null, '', rutaDe(language, indice, sub))
  }

  // VOLVER cierra el submenu y baja al primer punto de la lista: la seccion con
  // submenu es solo un enlace, no debe quedarse marcada ni dejar el hueco vacio
  const salirDelSubmenu = () => {
    setEnSubmenu(false)
    mostrar(0)
    window.history.pushState(null, '', rutaDe(language, 0))
  }

  // Atras y adelante del navegador
  useEffect(() => {
    const alNavegar = () => {
      const ruta = leerRuta(window.location.pathname)
      if (!ruta) return
      mostrar(ruta.indice, abreSubmenu(ruta.indice) ? (ruta.sub ?? 0) : ruta.sub)
      setEnSubmenu(abreSubmenu(ruta.indice))
      if (ruta.idioma !== language) void i18n.changeLanguage(ruta.idioma)
    }
    window.addEventListener('popstate', alNavegar)
    return () => window.removeEventListener('popstate', alNavegar)
  })

  const tabla = subsDe(seccion)
  const lang = (language === 'es' ? 'es' : 'en') as SupportedLanguage
  // INTRODUCCION tampoco tiene subrutas: es una escena dibujada. Las secciones con
  // submenu no tienen nada propio que ensenar
  const conEscena = SLUGS.en[seccion] === 'home'
  const sinMedia = subActiva === null && tabla !== null && abreSubmenu(seccion)

  const rutaSub = subActiva !== null && tabla ? claveDe(tabla.en[subActiva]) : null
  // Entradas del menu en las que esta la pagina activa: ella y las que tiene por encima
  const rama = subActiva !== null && tabla ? ramaDe(MARCA[tabla.en[subActiva]] ?? tabla.en[subActiva]) : []
  // Contacto tampoco tiene subrutas: es una sola pantalla
  const enContacto = SLUGS.en[seccion] === 'contact' && subActiva === null

  const paginaTexto = rutaSub ? PAGINAS[lang][rutaSub] : undefined

  const nombreActual =
    subActiva === null || !tabla
      ? t(`secciones.v${seccion}`)
      : t(`subs.${claveDe(tabla.en[subActiva])}`)

  // Entradas del submenu de la seccion activa, con VOLVER delante
  const menuSubs: (string | null)[] = tabla ? [null, ...nivelDe(seccion, grupo)] : []

  // El idioma y la seccion activa deben reflejarse en el documento y en la
  // direccion. Tambien cubre la entrada por la raiz, que no tiene camino valido
  useEffect(() => {
    const camino = rutaDe(language, seccion, subActiva)
    if (window.location.pathname !== camino) {
      window.history.replaceState(null, '', camino)
    }

    // La portada lleva el titulo de la marca, el mismo que trae el HTML de
    // partida: asi la pestana no cambia al arrancar. Un comic puede llevar el suyo en «titulos»
    const title =
      seccion === 0 && subActiva === null
        ? t('meta.title')
        : (paginaTexto?.seo ?? t(`titulos.${rutaSub}`, `${nombreActual} | ${t('hero.title')}`))
    // Cada pagina tiene la suya, con el slug ingles por clave, igual que en vite.config.ts
    const description = paginaTexto?.descripcion ?? t(`descripciones.${rutaSub ?? SLUGS.en[seccion]}`)
    // La portada en espanol tiene por direccion oficial la raiz, igual que en vite.config.ts
    const url = `${DOMINIO}${language === 'es' && seccion === 0 && subActiva === null ? '/' : camino}`

    document.documentElement.lang = language
    document.title = title
    setMeta('meta[name="description"]', description)
    setMeta('meta[property="og:title"]', title)
    setMeta('meta[property="og:description"]', description)
    setMeta('meta[property="og:url"]', url)
    setMeta('meta[property="og:locale"]', OG_LOCALES[language] ?? 'en_US')

    const canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (canonical) canonical.href = url
  }, [language, seccion, subActiva, nombreActual, rutaSub, paginaTexto, t])

  // En movil el logo y los botones llegan hasta el marco de la imagen. El tope es para
  // el movil tumbado, donde el marco queda muy lejos y el logo se comeria el sitio del menu.
  // En tableta en vertical van al ancho del texto mas largo (CÓMICS WEB >>), pegados al marco y con el conjunto centrado
  const logoJunto = esTableta ? ANCHO_TABLETA : Math.min(borde.caja, 110)
  const izqTableta = esTableta ? borde.caja - ANCHO_TABLETA : 0
  // La letra de los botones, lo mas grande que deja el ancho: caben 7 letras por linea
  const letraMenu = { '--letra': `${Math.min(20, (logoJunto - 9) / 4.1).toFixed(1)}px` } as CSSProperties

  return (
    <div className="relative min-h-dvh overflow-hidden">

      <div aria-hidden="true" className="field pointer-events-none absolute inset-0" />
      <div aria-hidden="true" className="halo pointer-events-none absolute inset-0" />


      <nav
        ref={menu}
        aria-label="Secciones"
        // En movil arranca justo debajo del logo, que crece con la pantalla
        style={
          esEscritorio && !pantallaCompleta
            ? { left: borde.caja - ANCHO_MENU }
            : borde.arriba > 0
              ? { top: Math.max(66, borde.arriba, logoJunto + 8), left: izqTableta, width: logoJunto, ...letraMenu }
              : undefined
        }
        className={[
          'absolute bottom-[44px] left-0 top-[66px] z-10 flex w-[70px] flex-col gap-1 pc:bottom-[60px] pc:top-[266px] pc:w-[189px] apaisado:bottom-auto apaisado:top-[calc(var(--logo)+37.8px)] apaisado:h-[calc((100dvh-var(--logo)-41.8px)/0.7)] apaisado:origin-top-right apaisado:scale-70',
          // En un movil muy bajo, un menu largo se desliza con el dedo en vez de salirse
          'overflow-x-hidden overflow-y-auto',
          SIN_BARRA,
          pantallaCompleta ? 'hidden' : ''
        ].join(' ')}
      >
        {enSubmenu
          ? menuSubs.flatMap((entrada) => {
              const activo = entrada !== null && rama.includes(entrada)
              const texto = t(entrada === null ? 'subs.volver' : entrada === EXTRAS ? 'secciones.v2' : `subs.${entrada === MARCA.sagas ? 'sagas' : claveDe(entrada)}`)
              // La pagina de un capitulo es su resumen: se dice encima de su nombre
              const cap = entrada === null ? undefined : CAPITULOS[claveDe(entrada)]
              const enlace =
                entrada !== null
                  ? enlaceA(rutaDe(language, seccion, subDe(seccion, entrada)), () => elegirEntrada(entrada))
                  : grupo !== null && grupo !== nivelRaiz(seccion)
                    ? enlaceA(rutaDe(language, seccion, subAlSubir(grupo)), () => subirNivel(grupo))
                    : enlaceA(rutaDe(language, 0), salirDelSubmenu)
              const rotulo = (
              <span {...encaje(texto)}>
                {cap && (
                  <span className="mb-1 block border-b border-current pb-1 hyphens-none wrap-normal tracking-[-0.085em] tableta:tracking-[-0.02em] pc:tracking-[0.14em]">
                    {t('paginas.resumen', { capitulo: ROMANOS[cap.capitulo - 1] })}
                  </span>
                )}
                {entrada === null
                  ? `<< ${texto}`
                  : sinCortes(texto)}
              </span>
              )
              return [
                entrada && SIN_PULSAR.includes(entrada) && activo ? (
                  <span
                    key={entrada}
                    aria-current={activo ? 'true' : undefined}
                    className={`${claseBoton(activo)} boton-quieto`}
                  >
                    {rotulo}
                  </span>
                ) : (
                  <a
                    key={entrada ?? 'volver'}
                    {...enlace}
                    aria-current={activo ? 'true' : undefined}
                    className={claseBoton(activo, entrada === null)}
                  >
                    {rotulo}
                  </a>
                ),
              ]
            })
          : SLUGS.en.map((_, i) => (
              <a
                key={i}
                {...enlaceA(rutaDe(language, i, abreSubmenu(i) ? 0 : null), () => elegirSeccion(i))}
                aria-current={i === seccion ? 'true' : undefined}
                className={claseBoton(i === seccion)}
              >
                <span {...encaje(t(`secciones.v${i}`))}>{t(`secciones.v${i}`)}</span>
              </a>
            ))}
      </nav>

      <div
        ref={zonaImagen}
        className={
          pantallaCompleta
            ? 'fixed inset-0 z-40 bg-fondo'
            : 'absolute bottom-[48px] left-[70px] right-0 top-[58px] m-auto aspect-[720/1606] h-[min(calc(100dvh-106px),calc((100vw-70px)*2.2306))] tableta:left-[172px] tableta:h-[min(calc(100dvh-106px),calc((100vw-172px)*2.2306))] pc:bottom-0 pc:left-[220px] pc:top-0 pc:mx-auto pc:my-0 pc:h-dvh'
        }
      >
        {conEscena && (
          <EscenaIntroduccion
            titulo={t(`secciones.v${seccion}`)}
            bloques={BLOQUES_INTRO.map((clave) => ({
              titulo: t(`paneles.what-it-is.${clave}.titulo`),
              texto: t(`paneles.what-it-is.${clave}.texto`)
            }))}
          />
        )}

        {!conEscena && !sinMedia && enContacto && (
          <PantallaContacto />
        )}

        {!conEscena && !sinMedia && rutaSub && COMIC_DE[rutaSub] && (
          <LectorComic key={`${rutaSub}-${visita}`} comic={COMIC_DE[rutaSub]} capitulo={capitulo} />
        )}

        {!conEscena && !sinMedia && rutaSub && PORTADAS[rutaSub] && (
          <PortadasSaga pagina={rutaSub} idioma={lang} abrir={abrirPagina} />
        )}

        {!conEscena && !sinMedia && rutaSub && paginaTexto && !SAGAS[rutaSub] && (
          <PantallaTexto key={rutaSub} slug={rutaSub} idioma={lang} abrir={abrirPagina} />
        )}

        {!conEscena && !sinMedia && rutaSub && SAGAS[rutaSub] && (
          <CartelSaga
            pagina={rutaSub}
            idioma={lang}
            abrir={abrirPagina}
          />
        )}

        {!conEscena && !sinMedia && !enContacto && !paginaTexto && !(rutaSub && (COMIC_DE[rutaSub] || PORTADAS[rutaSub] || SAGAS[rutaSub])) && (
          <ImagenConSpinner
            caja="h-full w-full"
            src={portadaDe(lang)}
            alt={nombreActual}
            width={720}
            height={1606}
            onDoubleClick={alternarPantallaCompleta}
            className="h-full w-full border border-crema object-contain"
          />
        )}
      </div>

      {/* El logo lleva a la portada */}
      <a
        {...enlaceA(rutaDe(language, 0), salirDelSubmenu)}
        style={
          esEscritorio && !pantallaCompleta
            ? { left: borde.caja - ANCHO_MENU }
            : borde.arriba > 0
              ? { left: izqTableta, width: Math.max(borde.arriba, logoJunto), height: Math.max(borde.arriba, logoJunto) }
              : undefined
        }
        className={[
          'absolute left-0 top-0 z-10 block w-[68px] pc:w-[189px] apaisado:ml-[calc(122.85px-var(--logo)/2)] apaisado:w-[var(--logo)]',
          intro === 'fuera' ? 'opacity-100' : 'opacity-0'
        ].join(' ')}
      >
        <img
          ref={logoCabecera}
          src="/logo-tajopages.webp"
          alt={t('hero.title')}
          width={800}
          height={800}
          className="block aspect-square w-full"
        />
      </a>

      <p
        style={
          esEscritorio && !pantallaCompleta
            ? { left: borde.caja - ANCHO_MENU }
            : borde.arriba > 0
              ? {
                  left: izqTableta + Math.max(borde.arriba, logoJunto) + 4,
                  ...(esTableta ? { right: `calc(100vw - ${borde.der - 99}px)` } : {}),
                  // A media altura entre el borde de arriba y el marco
                  top: borde.arriba / 2,
                  // Un poco menos de lo que cabe entre el logo y las banderas, hasta 21px; en tableta en vertical, hasta 23px
                  fontSize: `min(${esTableta ? 1.4375 : 1.3125}rem, calc((${esTableta ? `${borde.der}px` : '100vw'} - ${izqTableta + Math.max(borde.arriba, logoJunto) + 107}px) / ${esTableta ? 7.3 : 8}))`
                }
              : undefined
        }
        className={[
          // En movil va en dos lineas, centrado en el hueco entre el logo y las
          // banderas, y a la misma altura que ellas
          'absolute left-[84px] right-[99px] top-[29px] z-10 -translate-y-1/2 pl-[0.06em] text-center font-mono text-[1.05rem] uppercase leading-[1.1] tracking-[0.06em] text-crema',
          // En escritorio va tambien en dos lineas, centrado en el hueco entre el logo, que
          // acaba en 189, y el menu, que empieza en 266
          'pc:left-0 pc:right-auto pc:top-[204px] pc:w-[189px] pc:translate-y-0 pc:pl-0 pc:text-[22px] pc:leading-[1.05] pc:tracking-[0em] pc:min-[1200px]:top-[200px] pc:min-[1200px]:text-[26px] apaisado:top-[calc(var(--logo)+2.8px)] apaisado:origin-top-right apaisado:scale-70',
          intro === 'fuera' ? 'opacity-100' : 'opacity-0'
        ].join(' ')}
      >
        {/* El bloque va centrado en su hueco y las dos lineas alineadas entre si */}
        <span ref={sloganCabecera} className="inline-block text-left align-top">
          <span className="inline-block">{t('hero.slogan').split(' ')[0]}</span>
          <br />{' '}
          <span className="inline-block">{t('hero.slogan').split(' ').slice(1).join(' ')}</span>
        </span>
      </p>

      {intro !== 'fuera' && (
        <>
          <div
            aria-hidden="true"
            className={[
              'fixed inset-0 z-40 bg-fondo transition-opacity duration-[900ms]',
              intro === 'saliendo' ? 'opacity-0' : 'opacity-100'
            ].join(' ')}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center gap-0 px-6"
          >
            <img
              ref={logoIntro}
              src="/logo-tajopages.webp"
              alt=""
              width={800}
              height={800}
              style={intro === 'saliendo' ? { transform: viaje } : undefined}
              className={[
                'w-full max-w-none pc:w-[min(480px,calc(100dvh-180px))] apaisado:w-[calc(100dvh-32px-11vw)]',
                intro === 'dentro'
                  ? 'intro-logo origin-center'
                  : 'origin-top-left transition-transform duration-[900ms] ease-[cubic-bezier(0.65,0,0.35,1)]'
              ].join(' ')}
            />
            <p
              ref={sloganIntro}
              className={[
                'mt-6 w-min min-[900px]:w-max tableta:w-max whitespace-pre-line text-center font-mono text-[min(2rem,9.2vw)] uppercase leading-tight tracking-[0.2em] text-crema pc:text-5xl apaisado:mt-2 apaisado:w-max apaisado:text-[4vw] apaisado:leading-tight',
                intro === 'dentro' ? 'intro-slogan' : ''
              ].join(' ')}
            >
              {[t('hero.slogan').split(' ')[0], t('hero.slogan').split(' ').slice(1).join(' ')].map((mitad, i) => (
                <Fragment key={i}>
                  {i === 1 && ' '}
                  <span
                    style={intro === 'saliendo' ? { transform: viajeSlogan[i] } : undefined}
                    className={[
                      'inline-block origin-top-left',
                      intro === 'dentro' ? '' : 'transition-transform duration-[900ms] ease-[cubic-bezier(0.65,0,0.35,1)]'
                    ].join(' ')}
                  >
                    {mitad}
                  </span>
                </Fragment>
              ))}
            </p>
            {/* 28-12-2026: que se vea que son cómics web. Igual en los dos idiomas; no viaja a la cabecera: se va con el fondo */}
            <p
              className={[
                'mt-6 whitespace-nowrap text-center font-mono text-[min(2rem,9.2vw)] font-bold leading-tight tracking-[0.2em] text-accent pc:text-5xl apaisado:mt-2 apaisado:text-[4vw] apaisado:leading-tight',
                intro === 'dentro' ? 'intro-slogan' : 'opacity-0 transition-opacity duration-[900ms]'
              ].join(' ')}
            >
              WebComics
            </p>
          </div>
        </>
      )}

      {/* A la derecha de la imagen; si no caben las dos banderas en fila, una debajo de otra */}
      <header
        style={
          esEscritorio && !pantallaCompleta
            ? { left: `min(${borde.der}px, calc(100vw - 70px))`, maxWidth: `max(70px, calc(100vw - ${borde.der}px))` }
            : esTableta
              ? { right: `calc(100vw - ${borde.der - 4}px)` }
              : undefined
        }
        className="absolute right-1 top-[5px] z-20 rounded-lg bg-fondo pc:right-auto pc:top-4 apaisado:top-2 apaisado:w-max apaisado:max-w-none! apaisado:origin-top-left apaisado:scale-50"
      >
        <LanguageSwitcher caminoEn={(idioma) => rutaDe(idioma, seccion, subActiva)} />
      </header>

      <footer
        ref={pie}
        style={
          esEscritorio && !pantallaCompleta
            ? {
                left: borde.der + SEPARACION,
                // El sitio que queda hasta el borde: si no cabe en una linea, parte en dos
                maxWidth: `calc((100vw - ${borde.der + SEPARACION + 4}px) / var(--pie, 1))`,
                // En el ordenador, a 21px o lo justo para que «Todos los derechos» quepa en una linea
                ...(borde.ordenador
                  ? { fontSize: `min(1.3125rem, calc((100vw - ${borde.der + SEPARACION + 4}px) / 14.8))`, lineHeight: 1.25, letterSpacing: '0.02em' }
                  : { fontSize: `min(0.75rem, calc((100vw - ${borde.der + SEPARACION + 4}px) / 11.6))` })
              }
            : undefined
        } className="absolute bottom-1 left-[70px] tableta:left-[172px] right-0 z-20 flex flex-col items-center gap-y-0.5 font-mono text-[min(0.9rem,calc((100vw-84px)/21.6))] leading-[1.3] tracking-[0.03em] text-ink pc:bottom-2 pc:left-2 pc:right-auto pc:items-start pc:text-left pc:text-xs pc:leading-4 pc:tracking-[0.1em] apaisado:w-max apaisado:origin-bottom-left apaisado:scale-85 apaisado:[--pie:0.85]">
        <span className="order-2 flex items-center whitespace-nowrap pc:items-start pc:whitespace-normal">
          {`©${new Date().getFullYear()}`}
          <span className="ml-1.5">{t('footer.rights')}</span></span><span className="order-1 flex items-center gap-1.5 whitespace-nowrap font-bold pc:flex-wrap pc:gap-y-0">By<a href="https://iamjosepunto.dev" target="_blank" rel="noopener noreferrer" className="text-ink underline decoration-accent decoration-2 underline-offset-3 transition-colors hover:text-accent">IamJosePunto.dev</a>
        </span>
      </footer>
    </div>
  )
}


