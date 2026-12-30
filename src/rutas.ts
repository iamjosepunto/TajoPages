// UBICACION: src/rutas.ts
import type { SupportedLanguage } from './i18n'
import slugs from './slugs.json'

// Solo se importa el tipo, nunca i18next: asi vite.config.ts puede leer este
// archivo durante la compilacion sin arrastrar la libreria entera
const IDIOMAS: readonly SupportedLanguage[] = ['en', 'es']

type TablaIdiomas = Record<SupportedLanguage, readonly string[]>

// La tabla vive en slugs.json para que vite.config.ts pueda leerla al compilar.
// Los slugs son fijos a proposito y no se derivan de los diccionarios: si cambia
// el texto de un menu, los enlaces ya compartidos siguen valiendo
export const SLUGS: TablaIdiomas = slugs.principal

// Las subrutas cuelgan de su seccion y se indexan por el slug ingles del padre,
// que es el identificador estable: el orden del menu puede cambiar sin romper
// ningun enlace ya compartido
const SUBS = slugs.subs as Record<string, TablaIdiomas>

// Tabla de subrutas de una seccion, o null si esa seccion no tiene
export function subsDe(indice: number): TablaIdiomas | null {
  const padre = SLUGS.en[indice]
  return padre && SUBS[padre] ? SUBS[padre] : null
}

// Nombre propio de una subruta, sin lo que lleva delante: es su clave en los textos
export function claveDe(slug: string) {
  return slug.split('/').pop() as string
}

// La direccion de cada pagina sigue el camino de los botones que llevan a ella, asi que el
// menu sale de la propia direccion: webcomics-saga-toletum/invasor-celeste/caos
// cuelga de webcomics-saga-toletum/invasor-celeste. De que entrada cuelga otra; null si esta en el primer nivel de su seccion
export function padreDe(entrada: string): string | null {
  const corte = entrada.lastIndexOf('/')
  return corte > 0 ? entrada.slice(0, corte) : null
}

// Una entrada y todas las que tiene por encima
export function ramaDe(entrada: string): string[] {
  const padre = padreDe(entrada)
  return padre === null ? [entrada] : [entrada, ...ramaDe(padre)]
}

// Si una entrada del menu abre otro nivel: un comic con sus capitulos o un grupo de paginas
export function abreNivel(indice: number, entrada: string) {
  return (subsDe(indice)?.en ?? []).some((slug) => ramaDe(slug).slice(1).includes(entrada))
}

// Pagina que ensena una entrada: la suya o, si es un grupo sin pagina, la primera de dentro
export function subDe(indice: number, entrada: string) {
  const slugs = subsDe(indice)?.en ?? []
  const propia = slugs.indexOf(entrada)
  return propia !== -1 ? propia : slugs.findIndex((slug) => ramaDe(slug).includes(entrada))
}

// Entradas de un nivel del menu, cada una una vez y en su orden. grupo es la entrada
// abierta; null, el primer nivel de la seccion
export function nivelDe(indice: number, grupo: string | null) {
  const entradas = (subsDe(indice)?.en ?? []).flatMap((slug) =>
    ramaDe(slug).filter((entrada) => padreDe(entrada) === grupo)
  )
  return [...new Set(entradas)]
}

// Nivel del menu que sale abierto al entrar directamente en una pagina
export function nivelAbierto(indice: number, sub: number | null) {
  const slug = sub === null ? undefined : subsDe(indice)?.en[sub]
  if (!slug) return null
  return abreNivel(indice, slug) ? slug : padreDe(slug)
}

// Cuantas subrutas tiene una seccion. Cero significa que no abre submenu
export function cuantasSubs(indice: number) {
  return subsDe(indice)?.en.length ?? 0
}

// Indices de las secciones que abren submenu en vez de mostrar contenido propio
export const CON_SUBS = SLUGS.en
  .map((_, i) => i)
  .filter((i) => cuantasSubs(i) > 0)

export type Destino = {
  idioma: SupportedLanguage
  indice: number
  sub: number | null
}

export function esIdiomaValido(valor: string): valor is SupportedLanguage {
  return (IDIOMAS as readonly string[]).includes(valor)
}

// Camino del navegador. Con sub se compone la ruta anidada /idioma/seccion/parte/.
// Acaba en barra, igual que en vite.config.ts
export function rutaDe(idioma: string, indice: number, sub: number | null = null) {
  const lang = esIdiomaValido(idioma) ? idioma : 'en'
  const base = `/${lang}/${SLUGS[lang][indice]}/`
  if (sub === null) return base
  const tabla = subsDe(indice)
  return tabla ? `${base}${tabla[lang][sub]}/` : base
}

// Interpreta el camino actual; null si no corresponde a nada conocido
export function leerRuta(camino: string): Destino | null {
  const partes = camino.split('/').filter(Boolean)
  if (partes.length < 2) return null

  const idioma = partes[0]
  if (!esIdiomaValido(idioma)) return null

  // Una direccion que cambio de nombre sigue valiendo: abre la misma pagina
  const antiguas: Record<string, string> = slugs.antiguas[idioma]
  const pedida = partes.slice(1).join('/')
  const [slug, ...resto] = (antiguas[pedida] ?? pedida).split('/')
  const indice = SLUGS[idioma].indexOf(slug)
  if (indice === -1) return null
  if (!resto.length) return { idioma, indice, sub: null }

  // Lo que sigue solo existe si la seccion tiene subrutas declaradas. Las paginas de dentro
  // de un comic llevan delante la suya: webcomics-saga-toletum/invasor-celeste/cielo-de-fuego
  const tabla = subsDe(indice)
  if (!tabla) return null
  const propio = resto.join('/')
  // La direccion de un grupo (toledo-medieval) abre su primera pagina
  const exacta = tabla[idioma].indexOf(propio)
  const sub = exacta !== -1 ? exacta : tabla[idioma].findIndex((otro) => otro.startsWith(`${propio}/`))
  return sub === -1 ? null : { idioma, indice, sub }
}
