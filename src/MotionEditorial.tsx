import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Pause, Play } from 'lucide-react'
import { editorialWatches } from './editorialWatches'
import EditorialWatchImage from './EditorialWatchImage'

const films = [
  { number: '01', chapter: 'LONGINES', title: 'Conquest.', subtitle: editorialWatches[0].specifications, watch: editorialWatches[0], treatment: 'emerald' },
  { number: '02', chapter: 'TUDOR', title: 'Black Bay 58.', subtitle: editorialWatches[1].specifications, watch: editorialWatches[1], treatment: 'nocturne' },
  { number: '03', chapter: 'BULOVA', title: 'Lunar Pilot.', subtitle: editorialWatches[2].specifications, watch: editorialWatches[2], treatment: 'steel' },
  { number: '04', chapter: 'SEIKO', title: 'Prospex SPB143.', subtitle: editorialWatches[3].specifications, watch: editorialWatches[3], treatment: 'steel' },
] as const

export default function MotionEditorial({ motionEnabled }: { motionEnabled: boolean }) {
  const reducedMotion = !motionEnabled
  const [active, setActive] = useState(0)
  const [playing, setPlaying] = useState(true)
  useEffect(() => {
    if (!playing || reducedMotion) return
    const interval = window.setInterval(() => setActive(current => (current + 1) % films.length), 6500)
    return () => window.clearInterval(interval)
  }, [playing, reducedMotion])
  const film = films[active]
  return <section id="editorial" className="motion-editorial" aria-labelledby="editorial-title">
    <div className="editorial-marquee" aria-hidden="true"><div>DialHarbor IN MOTION <span>✦</span> DialHarbor IN MOTION <span>✦</span> DialHarbor IN MOTION <span>✦</span></div></div>
    <div className="editorial-inner">
      <div className="editorial-heading"><div><p className="eyebrow"><span className="eyebrow-line"/> Edição em movimento</p><h2 id="editorial-title">O tempo também<br/><em>pode ser visto.</em></h2></div><p>Quatro referências reais de relojoaria. Fotografias dos modelos originais; consulte o fabricante para conhecer cada referência.</p></div>
      <div className="editorial-layout">
        <div className={`editorial-feature feature-${film.treatment}`}>
          <div className="feature-grid" aria-hidden="true"/><div className="feature-aura" aria-hidden="true"/>
          <AnimatePresence mode="wait"><motion.div key={film.number} className="feature-watch" initial={reducedMotion ? false : { opacity: 0, rotate: -19, scale: .82, x: 90 }} animate={{ opacity: 1, rotate: 0, scale: 1, x: 0 }} exit={reducedMotion ? undefined : { opacity: 0, rotate: 16, scale: 1.1, x: -80 }} transition={{ duration: .85, ease: [.22, 1, .36, 1] }}><EditorialWatchImage watch={film.watch}/></motion.div></AnimatePresence>
          <span className="feature-index">DialHarbor / REFERÊNCIAS &nbsp;—&nbsp; {film.number} / 04 · FOTO DO MODELO</span>
          <div className="feature-copy"><AnimatePresence mode="wait"><motion.div key={film.title} initial={reducedMotion ? false : { opacity: 0, y: 25 }} animate={{ opacity: 1, y: 0 }} exit={reducedMotion ? undefined : { opacity: 0, y: -15 }} transition={{ duration: .55 }}><span>{film.chapter} · REF. {film.watch.reference}</span><h3>{film.title}</h3><p>{film.subtitle}</p><small>Fotografia de referência · não é anúncio de venda · <a className="editorial-photo-credit" href={film.watch.imageSourceUrl} target="_blank" rel="noopener noreferrer">Fonte da foto ↗</a></small></motion.div></AnimatePresence><a href={film.watch.manufacturerUrl} target="_blank" rel="noopener noreferrer" aria-label={`Ver ${film.watch.name} no site do fabricante`}><ArrowRight size={21}/></a></div>
          {playing && !reducedMotion && <div key={`progress-${active}`} className="feature-timer"/>}
        </div>
        <div className="editorial-side"><div className="editorial-side-head"><span>SELECIONE UM MODELO</span><button aria-label={playing ? 'Pausar alternância dos ensaios' : 'Reproduzir alternância dos ensaios'} onClick={() => setPlaying(value => !value)}>{playing ? <Pause size={15}/> : <Play size={15}/>}<span>{playing ? 'Pausar' : 'Reproduzir'}</span></button></div>{films.map((item, index) => <button key={item.number} className={`editorial-story ${active === index ? 'is-active' : ''}`} onClick={() => { setActive(index); setPlaying(false) }} aria-pressed={active === index}><div className={`editorial-thumb thumb-${item.treatment}`}><EditorialWatchImage watch={item.watch}/></div><div className="editorial-story-copy"><span>REFERÊNCIA {item.number} / {item.chapter}</span><h3>{item.title}</h3><p>Ref. {item.watch.reference}</p></div><ArrowRight className="editorial-story-arrow" size={17}/></button>)}<div className="editorial-side-note"><span>MODELOS ORIGINAIS</span><p>Confira as fotos e especificações oficiais nos sites dos fabricantes.</p></div></div>
      </div>
    </div>
  </section>
}
