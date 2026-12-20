const relicJewels = {
  pearl: ['#8edbd5', `<path d="M9 23Q8 40 32 56Q56 40 55 23L32 9Z" fill="url(#enamel)"/>
    <path d="M9 23l11 6 12 27 12-27 11-6M20 29l12-20 12 20" fill="none"/>
    <circle cx="32" cy="30" r="13" fill="url(#pearl)"/><circle cx="28" cy="25" r="3" fill="#fff"/>`],
  ember: ['#ffa36b', `<path d="M32 4C37 18 54 21 49 40Q45 54 31 55Q11 50 14 35Q15 30 22 22L24 33Q36 23 32 4Z" fill="url(#enamel)"/>
    <path d="M31 53Q17 46 34 28Q36 38 41 39Q42 48 31 53Z" fill="#ffdf92"/>
    <path d="M9 37Q10 54 32 59Q54 54 55 37M32 39L28 46 32 52 36 46Z"/>`],
  star: ['#ffda82', `<circle cx="32" cy="32" r="21" fill="#182936"/><circle cx="32" cy="32" r="17" fill="none" stroke-dasharray="2 3"/>
    <path d="M32 3L37 25 52 13 40 28 61 32 40 36 51 51 36 40 32 61 28 40 13 51 24 36 3 32 24 28 13 13 27 25Z" fill="url(#enamel)"/>
    <path d="M32 5V59M5 32H59"/><path d="M32 23L39 32 32 41 25 32Z" fill="#fff2b8"/>`],
  leaf: ['#abd59a', `<path d="M51 5C49 31 55 54 20 49C7 33 14 17 51 5Z" fill="url(#enamel)"/>
    <path d="M11 57L49 8M20 47L17 30M28 36L25 21M37 26L37 15M25 41L43 38M34 30L46 27"/>
    <path d="M14 17l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#ffe3a4"/>`],
  lens: ['#95c7ff', `<path d="M31 6a24 24 0 1 0 25 33Q26 44 31 6Z" fill="url(#enamel)"/>
    <circle cx="34" cy="29" r="15" fill="url(#pearl)"/><ellipse cx="34" cy="29" rx="8" ry="15" fill="none"/>
    <path d="M14 29H55M43 8l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#ffedc9"/>`],
  sand: ['#efb8a5', `<path d="M14 10H50V14H14ZM14 50H50V54H14Z" fill="#dba960"/>
    <path d="M18 14Q20 26 30 32Q19 39 18 50H46Q44 39 34 32Q45 25 46 14Z" fill="url(#enamel)"/>
    <path d="M15 16V48M49 16V48M23 22h18L32 31ZM21 49l11-7 11 7Z" fill="#ffe6b3"/>
    <path d="M32 33v8" stroke-dasharray="2 2"/>`],
} as const

const extraArts = {
  stone: ['#7bd4e8', `<polygon points="32,6 52,18 56,42 36,58 14,48 10,22" fill="#182738"/>
    <polygon points="32,6 52,18 32,32 10,22" fill="url(#enamel)"/>
    <polygon points="32,32 52,18 56,42 36,58" fill="#1b5972"/>
    <polygon points="32,32 10,22 14,48 36,58" fill="#2a8ea8"/>
    <path d="M32 6v52M10 22l22 10 20-14" fill="none"/><path d="M26 16l4 4-4 4-4-4z" fill="#fff"/>`],
  tome: ['#8fb8f5', `<path d="M12 10Q12 6 18 6h30a4 4 0 0 1 4 4v42a4 4 0 0 1-4 4H18a6 6 0 0 1-6-6Z" fill="url(#enamel)"/>
    <path d="M12 46h38a2 2 0 0 1 0 10H18a6 6 0 0 1-6-6Z" fill="#e9dfc7"/>
    <path d="M20 6v40M28 20h14M32 14l2 8 6 2-6 2-2 8-2-8-6-2 6-2z" fill="#ffe6a8"/>`],
  shard: ['#f5d78c', `<polygon points="32,4 44,24 60,32 44,40 32,60 20,40 4,32 20,24" fill="url(#enamel)"/>
    <polygon points="32,12 40,26 52,32 40,38 32,52 24,38 12,32 24,26" fill="#fff3c7" fill-opacity="0.72"/>
    <circle cx="32" cy="32" r="5" fill="#fff"/>`],
  crown: ['#f8cb6e', `<path d="M10 46L6 18l14 11 12-19 12 19 14-11-4 28Z" fill="url(#enamel)"/>
    <path d="M10 46h44v6a2 2 0 0 1-2 2H12a2 2 0 0 1-2-2Z" fill="#c9953e"/>
    <circle cx="32" cy="34" r="5.5" fill="url(#pearl)"/>
    <circle cx="18" cy="38" r="2.6" fill="#7be4f5"/><circle cx="46" cy="38" r="2.6" fill="#7be4f5"/>`],
  gift: ['#d8a1f5', `<rect x="10" y="26" width="44" height="30" rx="2" fill="url(#enamel)"/>
    <rect x="7" y="18" width="50" height="9" rx="1.5" fill="#f3dcb0"/>
    <rect x="28" y="18" width="8" height="38" fill="#ffe5a3"/>
    <path d="M32 18C26 6 12 8 18 18ZM32 18C38 6 52 8 46 18Z" fill="#ffe5a3"/>`],
  mooncrest: ['#c4e4ff', `<circle cx="32" cy="32" r="24" fill="#131f30" stroke-dasharray="2 4"/>
    <path d="M38 10a20 20 0 1 0 14 34A17 17 0 1 1 38 10Z" fill="url(#enamel)"/>
    <path d="M44 14l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#fff2be"/>`],
  astral: ['#f2cf7e', `<circle cx="32" cy="32" r="24" fill="#101a2c"/><circle cx="32" cy="32" r="19" fill="none" stroke-dasharray="3 3"/>
    <path d="M32 6l4 20 20 6-20 6-4 20-4-20-20-6 20-6z" fill="url(#enamel)"/>
    <circle cx="32" cy="32" r="5" fill="#82e1f5"/>`],
  harbor: ['#7fd4c9', `<path d="M32 6l20 8v16c0 14-9 23-20 28C21 53 12 44 12 30V14Z" fill="url(#enamel)"/>
    <path d="M32 16v28M20 28h24M24 40q8 6 16 0" fill="none"/>
    <circle cx="32" cy="20" r="3" fill="#fff3c4"/>`],
} as const

export const relicTints: Record<keyof typeof relicJewels, string> = {
  pearl: relicJewels.pearl[0],
  ember: relicJewels.ember[0],
  star: relicJewels.star[0],
  leaf: relicJewels.leaf[0],
  lens: relicJewels.lens[0],
  sand: relicJewels.sand[0],
}

export type ItemArtId = keyof typeof relicJewels | keyof typeof extraArts

function buildSvg(tint: string, art: string, prefix: string, cls: string) {
  return `<svg class="${cls}" viewBox="0 0 64 64" fill="none" stroke="#f6d6a0" stroke-width="1.35"
      stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
    <defs>
      <linearGradient id="${prefix}-enamel" x2="85%" y2="100%">
        <stop stop-color="#ffefc9"/><stop offset=".42" stop-color="${tint}"/><stop offset=".56" stop-color="${tint}" stop-opacity=".72"/><stop offset="1" stop-color="#142230"/>
      </linearGradient>
      <radialGradient id="${prefix}-pearl" cx=".32" cy=".26" r=".78">
        <stop stop-color="#fff"/><stop offset=".5" stop-color="${tint}"/><stop offset="1" stop-color="#1d3c4d"/>
      </radialGradient>
    </defs>${art.replaceAll('url(#', 'url(#' + prefix + '-')}</svg>`
}

export function relicJewelSvg(id: keyof typeof relicJewels, prefix: string, cls = 'jewel') {
  const [tint, art] = relicJewels[id]
  return buildSvg(tint, art, prefix, cls)
}

export function itemArtSvg(id: string, prefix: string, cls = 'item-art-svg') {
  if (id in relicJewels) {
    const [tint, art] = relicJewels[id as keyof typeof relicJewels]
    return buildSvg(tint, art, prefix, cls)
  }
  const key = (id in extraArts ? id : 'star') as keyof typeof extraArts
  const [tint, art] = extraArts[key]
  return buildSvg(tint, art, prefix, cls)
}
