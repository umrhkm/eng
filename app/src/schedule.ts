// Event rundown (lamaran). Each step lists who is involved so their seats can
// be highlighted, and where the camera should look.

export interface Step {
  title: string
  detail: string
  /** people to highlight; matched against seat labels (see ALIASES) */
  people: string[]
  /** camera focus on the floor (x, z) and how far to stand back */
  focus: { x: number; z: number; dist: number }
}

/** Different spellings/nicknames of the same person (first = how it is shown). */
export const ALIASES: string[][] = [
  ['Mas Naufal', 'Mas Nopal'],
  ['Bapak Santo', 'Bapak', 'Pak Santo'],
]

const LONG_TABLE = { x: 7.75, z: 4.8, dist: 9 }

export const STEPS: Step[] = [
  {
    title: 'Keluarga Umar datang',
    detail: 'Keluarga Umar tiba. Mas Hanif, Mas Naufal, Zulfan, Kevin, Bryan, Rifat dan Alaya membawa hantaran.',
    people: ['Mas Hanif', 'Mas Naufal', 'Zulfan', 'Kevin', 'Bryan', 'Rifat', 'Alaya'],
    focus: { x: 0, z: 14.6, dist: 8 },
  },
  {
    title: 'Penyambutan di lorong entrance',
    detail:
      'Keluarga Windy menyambut keluarga Umar di lorong entrance, salam-salaman. Hantaran diberikan ke Mas Nanda, Mba Tya, Mba Vinny, Aufa, Mba Irin, Mba Ratih dan Ayik.',
    people: ['Mas Nanda', 'Mba Tya', 'Mba Vinny', 'Aufa', 'Mba Irin', 'Mba Ratih', 'Ayik'],
    focus: { x: 0, z: 10.5, dist: 7 },
  },
  {
    title: 'Pembukaan oleh Om Agus',
    detail: 'Om Agus mempersilakan duduk, menyambut dan membuka acara, memperkenalkan anggota keluarga CPW, dan menanyakan maksud dan tujuan.',
    people: ['Om Agus'],
    focus: LONG_TABLE,
  },
  {
    title: 'Tanggapan Om Gatot',
    detail: 'Om Gatot menanggapi, memperkenalkan anggota keluarga CPP, lalu menyerahkan ke Ayah untuk melanjutkan.',
    people: ['Om Gatot', 'Ayah'],
    focus: LONG_TABLE,
  },
  {
    title: 'Ayah melanjutkan',
    detail: 'Ayah melanjutkan, lalu meminta Umar menyampaikan maksud dan tujuan.',
    people: ['Ayah', 'Umar'],
    focus: LONG_TABLE,
  },
  {
    title: 'Umar menyampaikan maksud',
    detail: 'Umar menyampaikan maksud dan tujuan.',
    people: ['Umar'],
    focus: LONG_TABLE,
  },
  {
    title: 'Tanggapan Bapak Santo & Windy',
    detail: 'Bapak Santo dan Windy menanggapi.',
    people: ['Bapak Santo', 'Windy'],
    focus: LONG_TABLE,
  },
  {
    title: 'Tukar cincin',
    detail: 'Tukar cincin: Ibu memasangkan ke Windy, Tante Ina memasangkan ke Umar.',
    people: ['Ibu', 'Windy', 'Tante Ina', 'Umar'],
    focus: LONG_TABLE,
  },
  {
    title: 'Doa & penutupan',
    detail: 'Pembacaan doa dan penutupan oleh Pakde Wit.',
    people: ['Pakde Wit'],
    focus: LONG_TABLE,
  },
  {
    title: 'Foto-foto & makan',
    detail: 'Foto bersama dan makan-makan.',
    people: [],
    focus: { x: 1, z: 6, dist: 16 },
  },
]

/** Normalised name; notes in parentheses are ignored ("Umar (CPP)" = "umar"). */
export const norm = (s: string) =>
  s
    .replace(/\([^)]*\)/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')

/** All spellings that should match a person's name. */
export function namesFor(person: string): string[] {
  const n = norm(person)
  const group = ALIASES.find((g) => g.some((a) => norm(a) === n))
  return group ? group.map(norm) : [n]
}
