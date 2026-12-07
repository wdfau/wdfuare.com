import { useEffect, useRef } from 'react'
import { MotionConfig } from 'framer-motion'
import { AboutSection } from './components/AboutSection'
import { ContactDialog } from './components/ContactDialog'
import { FooterSection } from './components/FooterSection'
import { HeroSection } from './components/HeroSection'
import { MarqueeSection } from './components/MarqueeSection'
import { ProjectsSection } from './components/ProjectsSection'
import { ResumeDialog } from './components/ResumeDialog'
import { ServicesSection } from './components/ServicesSection'
import { bindSmoothAnchorJumps } from './utils/smoothJump'
import { openTopLayerDialog } from './utils/topLayerDialog'

export function App() {
  const contactDialogRef = useRef<HTMLDialogElement>(null)
  const resumeDialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => bindSmoothAnchorJumps(), [])

  const handleOpenContact = () => {
    openTopLayerDialog(contactDialogRef.current)
  }

  const handleOpenResume = () => {
    openTopLayerDialog(resumeDialogRef.current)
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="scroll-progress-bar" aria-hidden="true" />
      <main>
        <HeroSection onContact={handleOpenContact} />
        <MarqueeSection />
        <AboutSection onContact={handleOpenContact} onOpenResume={handleOpenResume} />
        <ServicesSection />
        <ProjectsSection onContact={handleOpenContact} />
      </main>
      <FooterSection onContact={handleOpenContact} />
      <ContactDialog dialogRef={contactDialogRef} />
      <ResumeDialog dialogRef={resumeDialogRef} />
    </MotionConfig>
  )
}

export default App
