import { motion } from 'motion/react'
import Lightfall from './Lightfall'
import './intro-lightfall.css'

export default function IntroOpening({ onSkip }: { onSkip: () => void }) {
  return <motion.div className="intro-screen intro-lightfall-screen" initial={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: .65, ease: 'easeInOut' } }} aria-label="Apresentação DialHarbor">
    <Lightfall
      className="intro-lightfall"
      colors={['#ffffff']}
      backgroundColor="#88b795"
      speed={0.3}
      streakCount={2}
      streakWidth={0.8}
      twinkle={0.3}
      backgroundGlow={0.1}
      headGlow={0.6}
      bloom={0.35}
      mouseInteraction
      holdToWarp
      intro
      streakLength={1}
      density={0.6}
      glow={1}
      depth={0.5}
      zoom={3}
      mouseStrength={0.4}
      mouseRadius={0.45}
      lens={0.5}
      fade={0}
      lightMode={false}
      dpr={1.5}
    />
    <motion.img className="intro-logo" src="/dialharbor-intro-logo.png" alt="DialHarbor" initial={{ opacity: 0, scale: .86, y: 24 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: .95, delay: .25, ease: [ .2, .65, .16, 1 ] }} />
    <div className="intro-bottom"><span>UMA NOVA PERSPECTIVA SOBRE O TEMPO</span><button className="intro-skip" onClick={onSkip}>Pular abertura</button></div>
    <div className="intro-progress" />
  </motion.div>
}
