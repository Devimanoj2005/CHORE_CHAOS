import { motion } from 'motion/react';
import { Swords, Users, Trophy, Sparkles, ShieldCheck, PawPrint, ArrowRight } from 'lucide-react';
import { ASSETS } from '../data/gameCatalog';
import { ChoreChaosLogo, ResilientImage } from './Artwork';

interface LandingPageProps {
  onOpenAuth: (mode: 'login' | 'register') => void;
  inviteCode?: string;
}

export function LandingPage({ onOpenAuth, inviteCode }: LandingPageProps) {
  return (
    <div className="min-h-screen chaos-bg text-white flex flex-col">
      {/* Top Bar Contract: 1-line brand, concise nav links, 1 primary action */}
      <header className="w-full border-b border-purple-400/15 bg-[#1B0638]/75 backdrop-blur-md sticky top-0 z-30">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a href="#top" className="whitespace-nowrap shrink-0">
            <ChoreChaosLogo />
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-purple-100/80">
            <a href="#modes" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Game Modes
            </a>
            <a href="#bosses" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Boss Battles
            </a>
            <a href="#rewards" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Pets & Shop
            </a>
            <a href="#squad" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Multiplayer
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="hidden sm:inline-flex px-3.5 py-2 text-sm font-semibold text-purple-100 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="btn-chaos-orange rounded-xl px-4 py-2 text-sm font-bold text-white whitespace-nowrap shrink-0"
            >
              Join Game
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Split */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="lg:col-span-6 space-y-6"
            >
              {inviteCode && (
                <div className="inline-flex items-center gap-2 rounded-xl bg-[#FF8A24]/15 border border-[#FF8A24]/40 px-3.5 py-2 text-xs font-semibold text-[#FFB02E]">
                  <Sparkles className="h-4 w-4 shrink-0" />
                  Room invite ready: <span className="font-mono font-bold text-white">{inviteCode}</span>
                </div>
              )}

              <p className="text-sm font-semibold text-[#FF8A24] tracking-wide">
                Multiplayer Chore RPG · Real-Time Squads
              </p>

              <h1
                className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.06] text-white"
                style={{ textWrap: 'balance' }}
              >
                Your chores. Your chaos.{' '}
                <span className="bg-gradient-to-r from-[#FFB02E] via-[#FF8A24] to-[#FF3D8B] bg-clip-text text-transparent">
                  Your victory!
                </span>
              </h1>

              <p className="text-base sm:text-lg text-purple-100/80 max-w-xl leading-relaxed">
                Turn everyday cleaning, cooking, and laundry into cooperative boss battles, friendly races, and XP
                showdowns. Invite your roommates or friends, raise a virtual pet, and conquer the Leaderboard together.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="btn-chaos-orange inline-flex items-center gap-2 rounded-2xl px-7 py-3.5 text-base font-bold text-white whitespace-nowrap shrink-0"
                >
                  Create Account
                  <ArrowRight className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="btn-chaos-purple inline-flex items-center gap-2 rounded-2xl px-7 py-3.5 text-base font-bold text-white whitespace-nowrap shrink-0"
                >
                  Join Game
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-purple-200/70">
                <span>4 Multiplayer Modes</span>
                <span aria-hidden="true">·</span>
                <span>5 Fantasy Bosses</span>
                <span aria-hidden="true">·</span>
                <span>Photo Proof Verification</span>
                <span aria-hidden="true">·</span>
                <span>Live Group Chat</span>
              </div>
            </motion.div>

            {/* Animated Monster + Hero Showcase */}
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4, delay: 0.08 }}
              className="lg:col-span-6"
            >
              <div className="chaos-card rounded-3xl p-4 sm:p-6 relative overflow-hidden">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-stretch">
                  <div className="sm:col-span-7 relative rounded-2xl overflow-hidden border border-purple-300/20">
                    <motion.div
                      animate={{ y: [0, -5, 0] }}
                      transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
                      className="h-full"
                    >
                      <ResilientImage
                        src={ASSETS.bossLaundryHydra}
                        alt="The Laundry Hydra Boss"
                        className="w-full h-56 sm:h-64 object-cover"
                        fallbackTitle="The Laundry Hydra"
                      />
                    </motion.div>
                    <div className="bg-gradient-to-t from-[#16052F] via-[#16052F]/75 to-transparent p-4">
                      <div className="flex items-center justify-between text-xs font-semibold text-purple-100 mb-1.5">
                        <span>THE LAUNDRY HYDRA</span>
                        <span className="font-mono tabular-nums text-[#FF8A24]">120 / 200 HP</span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-black/50 overflow-hidden">
                        <div className="h-full w-3/5 boss-hp-fill rounded-full" />
                      </div>
                    </div>
                  </div>

                  <div className="sm:col-span-5 flex flex-col gap-4">
                    <div className="chaos-card-subtle rounded-2xl p-3.5 flex items-center gap-3">
                      <ResilientImage
                        src={ASSETS.heroAdventurer}
                        alt="Hoodie Hero"
                        className="h-14 w-14 rounded-xl object-cover shrink-0"
                        fallbackTitle="Hero"
                      />
                      <div className="min-w-0">
                        <div className="font-display font-bold text-sm truncate">Lv. 4 Chaos Master</div>
                        <div className="text-xs text-purple-200/75 tabular-nums">650 / 1000 XP · 320 Coins</div>
                      </div>
                    </div>

                    <div className="chaos-card-subtle rounded-2xl p-3.5 flex items-center gap-3 flex-1">
                      <ResilientImage
                        src={ASSETS.petHeadphoneCat}
                        alt="Headphone Calico Pet"
                        className="h-14 w-14 rounded-xl object-cover shrink-0"
                        fallbackTitle="Pet"
                      />
                      <div className="min-w-0">
                        <div className="font-display font-bold text-sm">Your Virtual Pet</div>
                        <div className="text-xs text-emerald-300">Happy! · +10% XP Boost</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Four Game Modes */}
        <section id="modes" className="mx-auto max-w-7xl px-4 sm:px-6 py-12 border-t border-purple-400/15">
          <div className="max-w-2xl mb-8">
            <h2 className="font-display text-3xl font-bold text-white">Four Multiplayer Game Modes</h2>
            <p className="mt-2 text-sm text-purple-200/75">
              Switch modes anytime in your room lobby to keep household missions fresh.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                icon: Trophy,
                title: 'Friendly Competition',
                desc: 'Individual quests where the highest daily XP earner claims the leaderboard crown.',
                accent: '#FF8A24',
              },
              {
                icon: Users,
                title: 'Team Challenge',
                desc: 'Unite toward a shared group chore target—when the squad wins, everyone gets paid.',
                accent: '#38BDF8',
              },
              {
                icon: Sparkles,
                title: 'Chore Race',
                desc: 'Compete head-to-head on the same task. First verified photo proof scores bonus XP.',
                accent: '#FBBF24',
              },
              {
                icon: Swords,
                title: 'Boss Battle',
                desc: 'Every approved chore deals live damage to giant monsters until their HP hits zero.',
                accent: '#EC4899',
              },
            ].map((mode) => (
              <div key={mode.title} className="chaos-card rounded-2xl p-6 flex flex-col gap-3">
                <div
                  className="h-11 w-11 rounded-xl flex items-center justify-center"
                  style={{ backgroundColor: `${mode.accent}22`, color: mode.accent }}
                >
                  <mode.icon className="h-5 w-5" />
                </div>
                <h3 className="font-display text-lg font-bold text-white">{mode.title}</h3>
                <p className="text-sm text-purple-200/75 leading-relaxed">{mode.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Bosses & Social Loop */}
        <section id="bosses" className="mx-auto max-w-7xl px-4 sm:px-6 py-12 border-t border-purple-400/15">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
            <div className="grid grid-cols-2 gap-4">
              <div className="chaos-card rounded-2xl overflow-hidden">
                <ResilientImage
                  src={ASSETS.bossDishMountain}
                  alt="The Dish Mountain"
                  className="w-full h-40 object-cover"
                  fallbackTitle="Dish Mountain"
                />
                <div className="p-3.5">
                  <div className="font-display font-bold text-sm">THE DISH MOUNTAIN</div>
                  <div className="text-xs text-purple-200/75">Wash all dirty dishes · 160 HP</div>
                </div>
              </div>
              <div className="chaos-card rounded-2xl overflow-hidden">
                <ResilientImage
                  src={ASSETS.bossDustDragon}
                  alt="The Dust Dragon"
                  className="w-full h-40 object-cover"
                  fallbackTitle="Dust Dragon"
                />
                <div className="p-3.5">
                  <div className="font-display font-bold text-sm">THE DUST DRAGON</div>
                  <div className="text-xs text-purple-200/75">Sweep & mop the floor · 280 HP</div>
                </div>
              </div>
            </div>

            <div id="rewards" className="space-y-5">
              <h2 className="font-display text-3xl font-bold text-white">
                Verified Teamwork, Virtual Pets & Custom Rewards
              </h2>
              <p className="text-sm sm:text-base text-purple-200/80 leading-relaxed">
                Upload quick photo proof when you finish a chore so teammates can verify and approve it. Once approved,
                XP, coins, boss damage, and achievement progress are awarded atomically—never duplicated.
              </p>
              <div id="squad" className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="chaos-card-subtle rounded-2xl p-4 flex items-start gap-3">
                  <ShieldCheck className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-sm">Peer Verification</div>
                    <p className="text-xs text-purple-200/70 mt-1">
                      Submit photo proof and earn guaranteed once-only rewards on teammate approval.
                    </p>
                  </div>
                </div>
                <div className="chaos-card-subtle rounded-2xl p-4 flex items-start gap-3">
                  <PawPrint className="h-5 w-5 text-[#FF8A24] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-sm">Pets & Real-Life Shop</div>
                    <p className="text-xs text-purple-200/70 mt-1">
                      Unlock outfits, pet skins, or redeem room-owner rewards like picking movie night.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-purple-400/15 py-6 text-center text-xs text-purple-200/60">
        Chore Chaos · Your chores. Your chaos. Your victory!
      </footer>
    </div>
  );
}
