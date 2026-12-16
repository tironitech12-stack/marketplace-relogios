/** Referências de fabricantes para as cenas editoriais. Não são anúncios nem estoque. */
export type EditorialWatch = {
  id: string
  name: string
  brand: string
  collection: string
  reference: string
  design?: 'diver' | 'chrono' | 'field' | 'gmt'
  tone: string
  accent: string
  description: string
  specifications: string
  manufacturerUrl: string
  imageUrl: string
  imageSourceUrl: string
}

export const editorialWatches: EditorialWatch[] = [
  {
    id: 'longines-conquest-l38304029', name: 'Longines Conquest', brand: 'Longines',
    collection: 'Conquest', reference: 'L3.830.4.02.9', tone: 'green', accent: '#607668',
    description: 'Mostrador verde, movimento automático e presença esportiva.',
    specifications: '41 mm · automático · reserva de até 72 h · 100 m',
    manufacturerUrl: 'https://www.longines.com/p/watch-conquest-l3-830-4-02-9',
    imageUrl: '/editorial/longines.png',
    imageSourceUrl: 'https://manijewellers.com/longines-conquest-automatic-sunray-green-dial-with-swiss-super-luminova-rubber-strap-41-mm-l3-830-4-02-9/',
  },
  {
    id: 'tudor-black-bay-58-79030n', name: 'Tudor Black Bay 58', brand: 'Tudor',
    collection: 'Black Bay 58', reference: '79030N', design: 'diver', tone: 'black', accent: '#bdb09a',
    description: 'Uma leitura contemporânea do relógio de mergulho clássico.',
    specifications: '39 mm · calibre MT5402 · reserva de cerca de 70 h · 200 m',
    manufacturerUrl: 'https://www.tudorwatch.com/en/watch-family/black-bay-58',
    imageUrl: '/editorial/tudor.png',
    imageSourceUrl: 'https://www.thehourglass.com/product/tudor/black-bay-58/m79030n-0001',
  },
  {
    id: 'bulova-lunar-pilot-96b251', name: 'Bulova Lunar Pilot', brand: 'Bulova',
    collection: 'Lunar Pilot', reference: '96B251', design: 'chrono', tone: 'charcoal', accent: '#8b9995',
    description: 'Cronógrafo de alta precisão inspirado no legado lunar da Bulova.',
    specifications: '45 mm · quartzo de alta precisão · cronógrafo · 50 m',
    manufacturerUrl: 'https://www.bulova.com/uk/product/96B251',
    imageUrl: '/editorial/bulova.png',
    imageSourceUrl: 'https://au.bulova.com/products/96b251',
  },
  {
    id: 'seiko-prospex-spb143j1', name: 'Seiko Prospex SPB143', brand: 'Seiko',
    collection: 'Prospex', reference: 'SPB143J1', design: 'diver', tone: 'charcoal', accent: '#8e989b',
    description: 'Mergulhador automático inspirado na herança da Seiko de 1965.',
    specifications: '40,5 mm · calibre 6R35 · reserva de cerca de 70 h · 200 m',
    manufacturerUrl: 'https://www.seikowatches.com/ph-en/products/prospex/spb143j1',
    imageUrl: '/editorial/seiko.png',
    imageSourceUrl: 'https://www.seikowatches.com/nz-en/products/prospex/spb143j1',
  },
]
