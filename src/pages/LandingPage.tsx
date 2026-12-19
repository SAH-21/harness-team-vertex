import { ArrowRight, Hexagon, Sparkles } from 'lucide-react'
import NeuralBrain3D from '../components/NeuralBrain3D'
import { PageId } from '../types/harness'

interface LandingPageProps {
  onNavigate: (page: PageId) => void
  onEnterStudio: () => void
}

export default function LandingPage({ onNavigate, onEnterStudio }: LandingPageProps) {
  const jumpTo = (page: PageId) => {
    onEnterStudio()
    onNavigate(page)
  }

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#030305] text-white">
      {/* Subtle radial ambient glow behind the 3D brain */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[-10%] top-[10%] h-[680px] w-[680px] rounded-full opacity-25 blur-[130px]"
        style={{
          background:
            'radial-gradient(circle, rgba(250,204,21,0.4) 0%, rgba(124,58,237,0.35) 45%, rgba(0,0,0,0) 72%)',
        }}
      />

      {/* Minimal Top Header */}
      <header className="relative z-20 mx-auto flex max-w-7xl items-center justify-between px-6 py-7 lg:px-10">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400/15 ring-1 ring-amber-400/40">
            <Hexagon className="h-5 w-5 fill-amber-400/20 text-amber-400" />
          </div>
          <span className="text-base font-bold tracking-wider text-white">HARNESS</span>
          <span className="hidden rounded-full border border-white/15 px-2.5 py-0.5 text-[10px] font-medium tracking-widest text-white/60 sm:inline-block">
            TEAM VERTEX
          </span>
        </div>

        <nav className="flex items-center gap-6">
          <button
            onClick={() => jumpTo('dashboard')}
            className="hidden text-xs font-medium tracking-[0.16em] text-white/70 transition hover:text-white md:inline-block"
          >
            OVERVIEW
          </button>
          <button
            onClick={() => jumpTo('grounding')}
            className="hidden text-xs font-medium tracking-[0.16em] text-white/70 transition hover:text-white md:inline-block"
          >
            OLOSTEP
          </button>
          <button
            onClick={() => jumpTo('agents')}
            className="hidden text-xs font-medium tracking-[0.16em] text-white/70 transition hover:text-white md:inline-block"
          >
            AGENTS
          </button>
          <button
            onClick={() => jumpTo('dashboard')}
            className="rounded-full bg-[#7c5cfc] px-5 py-2.5 text-xs font-semibold tracking-wider text-white shadow-[0_0_24px_rgba(124,92,252,0.5)] transition hover:scale-[1.03] hover:bg-[#8e72ff]"
          >
            OPEN STUDIO
          </button>
        </nav>
      </header>

      {/* Main Split Hero */}
      <main className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 items-center gap-6 px-6 pb-16 pt-6 lg:min-h-[calc(100vh-110px)] lg:grid-cols-12 lg:px-10 lg:pb-10 lg:pt-0">
        {/* Left Typography Block */}
        <div className="lg:col-span-5">
          <h1 className="text-6xl font-medium leading-[1.02] tracking-tight text-white sm:text-7xl lg:text-[84px]">
            Unlock
            <br />
            verified
            <br />
            AI agents.
          </h1>

          <p className="mt-8 text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-400">
            Stop guessing. Start evaluating.
          </p>

          <p className="mt-4 max-w-md text-base leading-relaxed text-white/65">
            Plug into automated testing for reliability, accuracy, safety, and latency.
            Powered by live <span className="text-white/90">Olostep</span> web grounding to catch
            AI hallucinations before they reach your users.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-4">
            <button
              onClick={() => jumpTo('dashboard')}
              className="inline-flex items-center gap-2 rounded-full bg-[#7c5cfc] px-7 py-3.5 text-xs font-semibold uppercase tracking-widest text-white shadow-[0_0_32px_rgba(124,92,252,0.55)] transition hover:scale-[1.03] hover:bg-[#8e72ff]"
            >
              Launch Studio <ArrowRight className="h-4 w-4" />
            </button>
            <button
              onClick={() => jumpTo('grounding')}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-6 py-3.5 text-xs font-medium tracking-wider text-white/85 backdrop-blur-md transition hover:bg-white/10"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              Try Olostep Live
            </button>
          </div>
        </div>

        {/* Right Interactive 3D Particle Brain */}
        <div className="relative flex h-[420px] items-center justify-center sm:h-[520px] lg:col-span-7 lg:h-[640px]">
          <NeuralBrain3D className="h-full w-full" />
        </div>
      </main>
    </div>
  )
}
