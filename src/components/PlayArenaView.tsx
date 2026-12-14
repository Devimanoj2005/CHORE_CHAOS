import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Coins,
  Flame,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Swords,
  Timer,
  Trophy,
  Zap,
} from 'lucide-react';
import { DIFFICULTY_REWARDS } from '../data/gameCatalog';
import { completeQuestDirect, recordArcadeBattleRun } from '../services/gameService';
import type { AppPage, BossBattle, PlayerProfile, Quest, Room } from '../types/game';
import {
  playCoinCollect,
  playCountdownTick,
  playCritHit,
  playHazardHit,
  playLevelUp,
  playLootOpen,
  playQuestComplete,
  playSlashHit,
  playStartHorn,
  playUltBlast,
  playUltReady,
  playVictory,
} from '../utils/sound';
import { AvatarBadge, BossArtwork, PetPortrait } from './Artwork';

interface PlayArenaViewProps {
  profile: PlayerProfile;
  room: Room | null;
  quests: Quest[];
  activeBoss: BossBattle | null;
  initialMode?: 'blitz' | 'speedrun';
  initialQuestId?: string | null;
  onNavigate: (page: AppPage) => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

type TargetKind = 'sock' | 'suds' | 'dust' | 'coin' | 'fever' | 'bomb';

interface ArenaTarget {
  id: number;
  kind: TargetKind;
  emoji: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  points: number;
  damage: number;
  ultGain: number;
  color: string;
  bornAt: number;
  lifeMs: number;
  wobblePhase: number;
}

interface FloatingPopup {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  bornAt: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
}

interface BlitzSummary {
  score: number;
  hits: number;
  maxCombo: number;
  bonusCoinsFound: number;
  bossDamage: number;
  xpEarned: number;
  coinsEarned: number;
  bossDefeated: boolean;
  leveledUp: boolean;
  newLevel: number;
  grade: 'S' | 'A' | 'B' | 'C';
}

const TARGET_SPECS: Array<{
  kind: TargetKind;
  emoji: string;
  weight: number;
  points: number;
  damage: number;
  ultGain: number;
  radius: number;
  color: string;
}> = [
  { kind: 'sock', emoji: '🧦', weight: 30, points: 15, damage: 7, ultGain: 12, radius: 28, color: '#A855F7' },
  { kind: 'suds', emoji: '🫧', weight: 26, points: 18, damage: 9, ultGain: 14, radius: 29, color: '#38BDF8' },
  { kind: 'dust', emoji: '💨', weight: 20, points: 22, damage: 11, ultGain: 16, radius: 27, color: '#C084FC' },
  { kind: 'coin', emoji: '🪙', weight: 12, points: 30, damage: 5, ultGain: 10, radius: 25, color: '#FFC928' },
  { kind: 'fever', emoji: '⚡', weight: 6, points: 40, damage: 18, ultGain: 28, radius: 26, color: '#FF8A24' },
  { kind: 'bomb', emoji: '💣', weight: 14, points: -25, damage: 0, ultGain: 0, radius: 27, color: '#F43F5E' },
];

const PET_CHEERS = [
  'Stay sharp! Every minute crushes the mess!',
  'Your combo aura is glowing brighter!',
  'The Boss is sweating — keep that momentum!',
  'Speedrun pace unlocked! You got this, Hero!',
  'Almost there — claim that shiny loot chest!',
];

function pickTargetSpec() {
  const total = TARGET_SPECS.reduce((sum, s) => sum + s.weight, 0);
  let r = Math.random() * total;
  for (const spec of TARGET_SPECS) {
    r -= spec.weight;
    if (r <= 0) return spec;
  }
  return TARGET_SPECS[0];
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function PlayArenaView({
  profile,
  room,
  quests,
  activeBoss,
  initialMode = 'blitz',
  initialQuestId = null,
  onNavigate,
  onNotify,
}: PlayArenaViewProps) {
  const [mode, setMode] = useState<'blitz' | 'speedrun'>(initialMode);

  // === CHAOS BLITZ ARCADE STATE ===
  const [phase, setPhase] = useState<'ready' | 'playing' | 'saving' | 'result'>('ready');
  const [timeLeft, setTimeLeft] = useState(30);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [ultCharge, setUltCharge] = useState(0);
  const [damageTotal, setDamageTotal] = useState(0);
  const [shaking, setShaking] = useState(false);
  const [summary, setSummary] = useState<BlitzSummary | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const targetsRef = useRef<ArenaTarget[]>([]);
  const popupsRef = useRef<FloatingPopup[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const slashTrailRef = useRef<Array<{ x: number; y: number; bornAt: number }>>([]);
  const pointerDownRef = useRef(false);
  const lastSlicedIdRef = useRef<number | null>(null);
  const nextIdRef = useRef(1);

  // Mutable live game stats for smooth 60fps loop
  const gameStatsRef = useRef({
    score: 0,
    hits: 0,
    combo: 0,
    maxCombo: 0,
    ultCharge: 0,
    damageTotal: 0,
    bonusCoins: 0,
    ultReadyPlayed: false,
    lastTickSecond: 30,
  });

  // === QUEST SPEEDRUN STATE ===
  const openQuests = useMemo(() => quests.filter((q) => q.status !== 'completed'), [quests]);
  const [selectedQuestId, setSelectedQuestId] = useState<string>(
    initialQuestId || openQuests[0]?.id || '',
  );
  const selectedQuest = useMemo(
    () => openQuests.find((q) => q.id === selectedQuestId) || openQuests[0] || null,
    [openQuests, selectedQuestId],
  );
  const [runActive, setRunActive] = useState(false);
  const [runPaused, setRunPaused] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [completingRun, setCompletingRun] = useState(false);
  const [speedrunWin, setSpeedrunWin] = useState<{
    questTitle: string;
    xpEarned: number;
    coinsEarned: number;
    bossDefeated: boolean;
    speedBonus: boolean;
  } | null>(null);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (initialQuestId) {
      setSelectedQuestId(initialQuestId);
      setMode('speedrun');
    }
  }, [initialQuestId]);

  // Speedrun clock
  useEffect(() => {
    if (!runActive || runPaused) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [runActive, runPaused]);

  const triggerShake = useCallback(() => {
    setShaking(true);
    window.setTimeout(() => setShaking(false), 280);
  }, []);

  const spawnBurst = useCallback((x: number, y: number, color: string, count = 12) => {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 1.8 + Math.random() * 4.5;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 3 + Math.random() * 4,
        color,
        alpha: 1,
      });
    }
  }, []);

  const addPopup = useCallback((x: number, y: number, text: string, color: string) => {
    popupsRef.current.push({
      id: nextIdRef.current++,
      x,
      y,
      text,
      color,
      bornAt: performance.now(),
    });
  }, []);

  const hitTarget = useCallback(
    (target: ArenaTarget) => {
      const stats = gameStatsRef.current;
      if (target.kind === 'bomb') {
        stats.combo = 0;
        stats.score = Math.max(0, stats.score + target.points);
        stats.ultCharge = Math.max(0, stats.ultCharge - 20);
        stats.ultReadyPlayed = false;
        playHazardHit();
        triggerShake();
        spawnBurst(target.x, target.y, '#F43F5E', 16);
        addPopup(target.x, target.y, 'BOMB! -25', '#FDA4AF');
      } else {
        stats.hits += 1;
        stats.combo += 1;
        stats.maxCombo = Math.max(stats.maxCombo, stats.combo);
        const mult = stats.combo >= 12 ? 2.0 : stats.combo >= 6 ? 1.5 : 1.0;
        const pts = Math.round(target.points * mult);
        const dmg = Math.round(target.damage * mult);
        stats.score += pts;
        stats.damageTotal += dmg;
        if (target.kind === 'coin') {
          stats.bonusCoins += 2;
          playCoinCollect();
        } else if (mult >= 1.5) {
          playCritHit();
        } else {
          playSlashHit(stats.combo);
        }

        const nextUlt = Math.min(100, stats.ultCharge + target.ultGain);
        if (nextUlt >= 100 && !stats.ultReadyPlayed) {
          stats.ultReadyPlayed = true;
          playUltReady();
        }
        stats.ultCharge = nextUlt;

        spawnBurst(target.x, target.y, target.color, target.kind === 'fever' ? 18 : 11);
        const label =
          target.kind === 'coin'
            ? `+${pts} · +2c`
            : mult >= 2
              ? `FEVER -${dmg}!`
              : mult >= 1.5
                ? `CRIT -${dmg}!`
                : `+${pts}`;
        addPopup(target.x, target.y, label, target.color);
      }

      setScore(stats.score);
      setCombo(stats.combo);
      setMaxCombo(stats.maxCombo);
      setUltCharge(stats.ultCharge);
      setDamageTotal(stats.damageTotal);
    },
    [addPopup, spawnBurst, triggerShake],
  );

  const unleashUltimate = useCallback(() => {
    if (phase !== 'playing') return;
    const stats = gameStatsRef.current;
    if (stats.ultCharge < 100) return;

    stats.ultCharge = 0;
    stats.ultReadyPlayed = false;

    const cleared = targetsRef.current.filter((t) => t.kind !== 'bomb');
    targetsRef.current = [];

    const bonusDmg = 35 + cleared.length * 10;
    const bonusPts = 75 + cleared.length * 20;
    stats.score += bonusPts;
    stats.damageTotal += bonusDmg;
    stats.combo += Math.max(1, cleared.length);
    stats.maxCombo = Math.max(stats.maxCombo, stats.combo);

    const canvas = canvasRef.current;
    if (canvas) {
      const cx = canvas.clientWidth / 2;
      const cy = canvas.clientHeight / 2;
      spawnBurst(cx, cy, '#FFC928', 28);
      addPopup(cx, cy - 20, `CHORE NOVA! -${bonusDmg} HP!`, '#FFE259');
    }

    playUltBlast();
    triggerShake();

    setScore(stats.score);
    setCombo(stats.combo);
    setMaxCombo(stats.maxCombo);
    setUltCharge(0);
    setDamageTotal(stats.damageTotal);
  }, [addPopup, phase, spawnBurst, triggerShake]);

  // Keyboard Spacebar shortcut for Ultimate Nova
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && mode === 'blitz' && phase === 'playing') {
        e.preventDefault();
        unleashUltimate();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, phase, unleashUltimate]);

  const finishBlitzRun = useCallback(async () => {
    setPhase('saving');
    const stats = gameStatsRef.current;
    const rawScore = stats.score;
    const grade: 'S' | 'A' | 'B' | 'C' =
      rawScore >= 750 ? 'S' : rawScore >= 450 ? 'A' : rawScore >= 220 ? 'B' : 'C';

    const calculatedBossDmg = activeBoss
      ? Math.max(15, Math.min(300, Math.round(stats.damageTotal * 0.45 + stats.maxCombo * 2)))
      : 0;
    const calculatedXp = Math.max(15, Math.min(180, Math.round(rawScore / 6 + stats.maxCombo * 2)));
    const calculatedCoins = Math.max(
      10,
      Math.min(120, Math.round(rawScore / 14 + stats.bonusCoins + (grade === 'S' ? 20 : grade === 'A' ? 10 : 0))),
    );

    if (!room) {
      setSummary({
        score: rawScore,
        hits: stats.hits,
        maxCombo: stats.maxCombo,
        bonusCoinsFound: stats.bonusCoins,
        bossDamage: calculatedBossDmg,
        xpEarned: calculatedXp,
        coinsEarned: calculatedCoins,
        bossDefeated: false,
        leveledUp: false,
        newLevel: profile.level,
        grade,
      });
      setPhase('result');
      playLootOpen();
      return;
    }

    try {
      const res = await recordArcadeBattleRun(room.id, profile, activeBoss, {
        score: rawScore,
        bossDamage: calculatedBossDmg,
        xpEarned: calculatedXp,
        coinsEarned: calculatedCoins,
        maxCombo: stats.maxCombo,
        runLabel: `Chaos Blitz (${grade}-Rank)`,
      });

      if (res.bossDefeated) {
        playVictory();
      } else if (res.leveledUp) {
        playLevelUp();
      } else {
        playLootOpen();
      }

      setSummary({
        score: rawScore,
        hits: stats.hits,
        maxCombo: stats.maxCombo,
        bonusCoinsFound: stats.bonusCoins,
        bossDamage: res.damageDealt,
        xpEarned: res.xpEarned,
        coinsEarned: res.coinsEarned,
        bossDefeated: res.bossDefeated,
        leveledUp: res.leveledUp,
        newLevel: res.newLevel,
        grade,
      });
      setPhase('result');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not save battle rewards.', 'error');
      setPhase('ready');
    }
  }, [activeBoss, onNotify, profile, room]);

  const startBlitz = () => {
    targetsRef.current = [];
    popupsRef.current = [];
    particlesRef.current = [];
    slashTrailRef.current = [];
    gameStatsRef.current = {
      score: 0,
      hits: 0,
      combo: 0,
      maxCombo: 0,
      ultCharge: 0,
      damageTotal: 0,
      bonusCoins: 0,
      ultReadyPlayed: false,
      lastTickSecond: 30,
    };
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setUltCharge(0);
    setDamageTotal(0);
    setTimeLeft(30);
    setSummary(null);
    playStartHorn();
    setPhase('playing');
  };

  // Main 60fps Canvas Loop for Chaos Blitz
  useEffect(() => {
    if (mode !== 'blitz' || phase !== 'playing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const startMs = performance.now();
    let lastSpawnMs = startMs - 400;
    const durationMs = 30000;
    let finished = false;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || 720;
      const h = canvas.clientHeight || 420;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const frame = (now: number) => {
      resize();
      const w = canvas.clientWidth || 720;
      const h = canvas.clientHeight || 420;
      const elapsed = now - startMs;
      const remainingMs = Math.max(0, durationMs - elapsed);
      const remainingSec = Math.ceil(remainingMs / 1000);

      if (remainingSec !== gameStatsRef.current.lastTickSecond) {
        gameStatsRef.current.lastTickSecond = remainingSec;
        setTimeLeft(remainingSec);
        if (remainingSec > 0 && remainingSec <= 5) {
          playCountdownTick(remainingSec === 1);
        }
      }

      if (remainingMs <= 0 && !finished) {
        finished = true;
        void finishBlitzRun();
        return;
      }

      // Dynamic spawn pacing
      const spawnInterval = Math.max(360, 680 - elapsed * 0.01);
      if (now - lastSpawnMs >= spawnInterval && targetsRef.current.length < 11) {
        lastSpawnMs = now;
        const spec = pickTargetSpec();
        const fromLeft = Math.random() < 0.5;
        const x = 44 + Math.random() * Math.max(80, w - 88);
        const y = h - 24;
        const vx = (fromLeft ? 1 : -1) * (0.4 + Math.random() * 1.4) + (w / 2 - x) * 0.004;
        const vy = -(5.4 + Math.random() * 3.1);
        targetsRef.current.push({
          id: nextIdRef.current++,
          kind: spec.kind,
          emoji: spec.emoji,
          x,
          y,
          vx,
          vy,
          radius: spec.radius,
          points: spec.points,
          damage: spec.damage,
          ultGain: spec.ultGain,
          color: spec.color,
          bornAt: now,
          lifeMs: 2600 + Math.random() * 900,
          wobblePhase: Math.random() * Math.PI * 2,
        });
      }

      // Draw Arena Background
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#1B073B');
      grad.addColorStop(0.65, '#2A0E58');
      grad.addColorStop(1, '#14042B');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Arena Grid Glow Rings
      ctx.save();
      ctx.strokeStyle = 'rgba(139, 53, 255, 0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(w / 2, h * 0.86, w * 0.38, 42, 0, 0, Math.PI * 2);
      ctx.stroke();

      if (gameStatsRef.current.combo >= 6) {
        ctx.strokeStyle = 'rgba(255, 138, 36, 0.38)';
        ctx.lineWidth = 4;
        ctx.strokeRect(4, 4, w - 8, h - 8);
      }
      ctx.restore();

      // Update & Draw Targets
      const aliveTargets: ArenaTarget[] = [];
      for (const tg of targetsRef.current) {
        tg.x += tg.vx;
        tg.y += tg.vy;
        tg.vy += 0.125; // gravity arc
        if (tg.x < tg.radius) {
          tg.x = tg.radius;
          tg.vx = Math.abs(tg.vx);
        } else if (tg.x > w - tg.radius) {
          tg.x = w - tg.radius;
          tg.vx = -Math.abs(tg.vx);
        }

        if (tg.y < h + 50 && now - tg.bornAt < tg.lifeMs) {
          aliveTargets.push(tg);

          // Target Glow Bubble
          ctx.save();
          ctx.beginPath();
          ctx.arc(tg.x, tg.y, tg.radius, 0, Math.PI * 2);
          ctx.fillStyle =
            tg.kind === 'bomb' ? 'rgba(244, 63, 94, 0.26)' : 'rgba(255, 255, 255, 0.14)';
          ctx.fill();
          ctx.lineWidth = tg.kind === 'bomb' ? 3 : 2.5;
          ctx.strokeStyle = tg.color;
          ctx.stroke();

          ctx.font = '28px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(tg.emoji, tg.x, tg.y + 1);
          ctx.restore();
        } else if (tg.kind !== 'bomb' && tg.y >= h + 50) {
          // Missed non-bomb target resets combo gently
          if (gameStatsRef.current.combo > 0) {
            gameStatsRef.current.combo = 0;
            setCombo(0);
          }
        }
      }
      targetsRef.current = aliveTargets;

      // Update & Draw Particles
      const nextParticles: Particle[] = [];
      for (const p of particlesRef.current) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.1;
        p.alpha -= 0.035;
        if (p.alpha > 0) {
          nextParticles.push(p);
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      particlesRef.current = nextParticles;

      // Draw Slash Trail
      slashTrailRef.current = slashTrailRef.current.filter((pt) => now - pt.bornAt < 140);
      if (slashTrailRef.current.length > 1) {
        ctx.save();
        ctx.strokeStyle = gameStatsRef.current.combo >= 6 ? '#FFC928' : '#42B9FF';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        slashTrailRef.current.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();
        ctx.restore();
      }

      // Draw Floating Popups
      const nextPopups: FloatingPopup[] = [];
      for (const pop of popupsRef.current) {
        const age = now - pop.bornAt;
        if (age < 750) {
          nextPopups.push(pop);
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - age / 750);
          ctx.font = 'bold 16px "Fredoka", sans-serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = 4;
          ctx.strokeStyle = '#14032c';
          ctx.strokeText(pop.text, pop.x, pop.y - age * 0.055);
          ctx.fillStyle = pop.color;
          ctx.fillText(pop.text, pop.x, pop.y - age * 0.055);
          ctx.restore();
        }
      }
      popupsRef.current = nextPopups;

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [finishBlitzRun, mode, phase]);

  const handleCanvasInteract = (clientX: number, clientY: number) => {
    if (phase !== 'playing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    slashTrailRef.current.push({ x, y, bornAt: performance.now() });

    const remaining: ArenaTarget[] = [];
    let struck = false;
    for (const tg of targetsRef.current) {
      const dist = Math.hypot(tg.x - x, tg.y - y);
      if (!struck && dist <= tg.radius + 14 && lastSlicedIdRef.current !== tg.id) {
        struck = true;
        lastSlicedIdRef.current = tg.id;
        hitTarget(tg);
      } else {
        remaining.push(tg);
      }
    }
    targetsRef.current = remaining;
  };

  // === QUEST SPEEDRUN HANDLERS ===
  const handleStartSpeedrun = () => {
    if (!selectedQuest) {
      onNotify('Create a quest in the Workshop first!', 'error');
      onNavigate('quests');
      return;
    }
    setSpeedrunWin(null);
    setElapsedSec(0);
    setRunPaused(false);
    setRunActive(true);
    playStartHorn();
  };

  const handleFinishSpeedrun = async () => {
    if (!room || !selectedQuest) return;

    const targetSec = Math.max(60, selectedQuest.estimatedMinutes * 60);
    const speedBonus = elapsedSec > 0 && elapsedSec <= targetSec;

    if (room.memberCount > 1) {
      setRunActive(false);
      onNotify('Speedrun timer complete! Upload your proof photo in Workshop to claim XP.', 'success');
      onNavigate('quests');
      return;
    }

    setCompletingRun(true);
    try {
      const res = await completeQuestDirect(room.id, selectedQuest, profile, activeBoss);
      setRunActive(false);
      if (res.bossDefeated) {
        playVictory();
      } else if (res.leveledUp) {
        playLevelUp();
      } else {
        playQuestComplete();
      }
      setSpeedrunWin({
        questTitle: selectedQuest.title,
        xpEarned: res.xpEarned,
        coinsEarned: res.coinsEarned,
        bossDefeated: res.bossDefeated,
        speedBonus,
      });
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not complete quest run.', 'error');
    } finally {
      setCompletingRun(false);
    }
  };

  const bossHpPct = activeBoss
    ? Math.max(0, Math.round((activeBoss.currentHealth / Math.max(1, activeBoss.maxHealth)) * 100))
    : 100;

  const targetSec = selectedQuest ? Math.max(60, selectedQuest.estimatedMinutes * 60) : 600;
  const speedrunPct = Math.min(100, Math.round((elapsedSec / targetSec) * 100));
  const cheerText = PET_CHEERS[Math.floor(elapsedSec / 8) % PET_CHEERS.length];

  return (
    <div className="space-y-5">
      {/* === ARENA HEADER & MODE SWITCHER === */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="game-btn-3d game-btn-dark h-10 px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-display font-bold text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Lobby
          </button>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white game-text-outline">
              CHAOS <span className="text-[#FFC928]">ARENA</span>
            </h1>
            <p className="text-xs text-purple-200/80">
              Slice chore chaos for real Boss Damage, XP &amp; Coins — or launch a live Quest Speedrun!
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-[#160530]/95 border-2 border-[#4C1D95]">
          <button
            type="button"
            onClick={() => setMode('blitz')}
            className={`rounded-xl px-4 py-2 text-xs font-display font-bold inline-flex items-center gap-1.5 transition-all ${
              mode === 'blitz' ? 'game-btn-3d game-btn-orange text-white' : 'text-purple-200 hover:text-white'
            }`}
          >
            <Swords className="h-4 w-4" />
            Chaos Blitz (Arcade)
          </button>
          <button
            type="button"
            onClick={() => setMode('speedrun')}
            className={`rounded-xl px-4 py-2 text-xs font-display font-bold inline-flex items-center gap-1.5 transition-all ${
              mode === 'speedrun' ? 'game-btn-3d game-btn-blue text-white' : 'text-purple-200 hover:text-white'
            }`}
          >
            <Timer className="h-4 w-4" />
            Quest Speedrun
          </button>
        </div>
      </div>

      {/* === MODE 1: CHAOS BLITZ ARCADE BOSS RAID === */}
      {mode === 'blitz' && (
        <div className="space-y-4">
          {/* Top Combat HUD */}
          <div className="game-panel rounded-3xl p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            {/* Hero Fighter Card */}
            <div className="lg:col-span-4 flex items-center gap-3">
              <AvatarBadge
                avatarId={profile.avatar}
                size="sm"
                frameId={profile.profileFrame}
                hatId={profile.characterHat}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-white truncate">{profile.username}</span>
                  <span
                    className={`rounded-lg px-2 py-0.5 text-[11px] font-display font-bold tabular-nums ${
                      combo >= 6
                        ? 'bg-[#FF8A24] text-white animate-pulse'
                        : 'bg-[#2B1059] text-[#42B9FF] border border-purple-400/30'
                    }`}
                  >
                    {combo >= 12 ? `FEVER x${combo}` : `${combo}x Combo`}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <Zap className="h-3.5 w-3.5 text-[#FFC928] shrink-0" />
                  <div className="h-2.5 flex-1 rounded-full bg-[#120329] border border-purple-500/40 overflow-hidden">
                    <div
                      className="h-full xp-bar-fill transition-all duration-150"
                      style={{ width: `${ultCharge}%` }}
                    />
                  </div>
                  <span className="font-mono text-[10px] font-bold text-[#FFC928] tabular-nums">{ultCharge}%</span>
                </div>
              </div>
            </div>

            {/* Center Score & Timer */}
            <div className="lg:col-span-4 flex items-center justify-center gap-4">
              <div className="rounded-2xl bg-[#14032c] border-2 border-[#4C1D95] px-4 py-2 text-center min-w-[100px]">
                <div className="text-[10px] font-bold uppercase tracking-wider text-purple-300">Score</div>
                <div className="font-display text-2xl font-bold text-[#FFC928] tabular-nums">{score}</div>
              </div>

              <div
                className={`rounded-2xl border-2 px-4 py-2 text-center min-w-[96px] ${
                  timeLeft <= 5 && phase === 'playing'
                    ? 'bg-rose-950 border-rose-400 animate-pulse'
                    : 'bg-[#14032c] border-[#4C1D95]'
                }`}
              >
                <div className="text-[10px] font-bold uppercase tracking-wider text-purple-300">Time</div>
                <div className="font-mono text-2xl font-bold text-white tabular-nums">{timeLeft}s</div>
              </div>

              <div className="rounded-2xl bg-[#14032c] border-2 border-[#4C1D95] px-4 py-2 text-center min-w-[96px]">
                <div className="text-[10px] font-bold uppercase tracking-wider text-purple-300">Hits</div>
                <div className="font-display text-2xl font-bold text-[#42B9FF] tabular-nums">{damageTotal}</div>
              </div>
            </div>

            {/* Active Boss Target */}
            <div className="lg:col-span-4 flex items-center gap-3">
              {activeBoss ? (
                <>
                  <BossArtwork
                    bossKey={activeBoss.bossKey}
                    className="h-12 w-12 rounded-2xl object-cover border-2 border-[#FF8A24] shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="font-display text-white truncate">{activeBoss.bossName}</span>
                      <span className="font-mono text-[#FF8A24] tabular-nums">
                        {activeBoss.currentHealth}/{activeBoss.maxHealth}
                      </span>
                    </div>
                    <div className="mt-1.5 h-3 w-full rounded-full bg-[#120329] border border-rose-400/30 overflow-hidden">
                      <div className="h-full boss-hp-fill rounded-full transition-all" style={{ width: `${bossHpPct}%` }} />
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex items-center justify-between w-full gap-2 rounded-2xl bg-[#160530] border border-purple-400/25 px-3 py-2">
                  <span className="text-xs font-bold text-purple-200">Training Dummy Mode (No Active Boss)</span>
                  <button
                    type="button"
                    onClick={() => onNavigate('battle')}
                    className="text-xs font-bold text-[#FFC928] hover:underline shrink-0"
                  >
                    Spawn Boss
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Playable Arena Viewport */}
          <div
            className={`game-panel relative rounded-3xl overflow-hidden min-h-[390px] sm:min-h-[430px] ${
              shaking ? 'animate-arena-shake' : ''
            }`}
          >
            <canvas
              ref={canvasRef}
              onPointerDown={(e) => {
                pointerDownRef.current = true;
                lastSlicedIdRef.current = null;
                handleCanvasInteract(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (pointerDownRef.current) {
                  handleCanvasInteract(e.clientX, e.clientY);
                }
              }}
              onPointerUp={() => {
                pointerDownRef.current = false;
                lastSlicedIdRef.current = null;
              }}
              onPointerLeave={() => {
                pointerDownRef.current = false;
              }}
              className="w-full h-[390px] sm:h-[430px] block touch-none cursor-crosshair select-none"
            />

            {/* Ultimate Nova Trigger Button */}
            {phase === 'playing' && (
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20">
                <button
                  type="button"
                  disabled={ultCharge < 100}
                  onClick={unleashUltimate}
                  className={`game-btn-3d rounded-2xl px-6 py-2.5 text-sm font-display font-bold text-white inline-flex items-center gap-2 transition-all ${
                    ultCharge >= 100
                      ? 'game-btn-yellow animate-bounce'
                      : 'game-btn-dark opacity-70 cursor-not-allowed'
                  }`}
                >
                  <Zap className="h-4 w-4" />
                  <span className="game-text-outline">
                    {ultCharge >= 100 ? 'UNLEASH CHORE NOVA! (SPACE)' : `ULTIMATE CHARGING (${ultCharge}%)`}
                  </span>
                </button>
              </div>
            )}

            {/* Ready Overlay */}
            {phase === 'ready' && (
              <div className="absolute inset-0 bg-[#14032c]/88 backdrop-blur-sm flex items-center justify-center p-5 z-20">
                <div className="max-w-md text-center space-y-4">
                  <div className="inline-flex items-center gap-2 rounded-full bg-[#2B1059] border border-[#FFC928]/50 px-3.5 py-1 text-xs font-display font-bold text-[#FFC928]">
                    <Sparkles className="h-4 w-4" />
                    30-SECOND BOSS RAID MINI-GAME
                  </div>
                  <h2 className="font-display text-3xl font-bold text-white game-text-outline">
                    Ready to Smash the Chaos?
                  </h2>
                  <p className="text-xs sm:text-sm text-purple-100/90 leading-relaxed">
                    Tap or drag-slice flying <strong>Socks 🧦, Suds 🫧, Dust 💨, Coins 🪙 &amp; Fever Orbs ⚡</strong> to
                    build combos and damage <strong>{activeBoss?.bossName || 'the Arena Boss'}</strong>! Avoid{' '}
                    <span className="text-rose-300 font-bold">Bombs 💣</span> and press{' '}
                    <span className="text-[#FFC928] font-bold">SPACE</span> when your Ultimate hits 100%!
                  </p>
                  <button
                    type="button"
                    onClick={startBlitz}
                    className="game-btn-3d game-btn-yellow rounded-2xl px-8 py-3.5 text-lg font-display font-bold text-white inline-flex items-center gap-2"
                  >
                    <Play className="h-5 w-5 fill-white" />
                    <span className="game-text-outline">START BATTLE!</span>
                  </button>
                </div>
              </div>
            )}

            {/* Saving Overlay */}
            {phase === 'saving' && (
              <div className="absolute inset-0 bg-[#14032c]/90 flex items-center justify-center z-20">
                <div className="text-center space-y-2">
                  <Sparkles className="h-8 w-8 text-[#FFC928] mx-auto animate-spin" />
                  <p className="font-display text-lg font-bold text-white">Calculating Loot &amp; Boss Damage...</p>
                </div>
              </div>
            )}

            {/* Result / Loot Overlay */}
            {phase === 'result' && summary && (
              <div className="absolute inset-0 bg-[#14032c]/92 backdrop-blur-md flex items-center justify-center p-4 z-20">
                <motion.div
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="game-panel w-full max-w-md rounded-3xl p-5 sm:p-6 text-center space-y-4"
                >
                  <div className="flex items-center justify-center gap-3">
                    <div className="h-14 w-14 rounded-2xl bg-gradient-to-b from-[#FFE259] to-[#FF9914] border-3 border-[#14032c] flex items-center justify-center font-display text-3xl font-bold text-[#14032c] shadow-lg">
                      {summary.grade}
                    </div>
                    <div className="text-left">
                      <div className="text-xs font-bold uppercase tracking-wider text-[#FFC928]">
                        {summary.bossDefeated ? 'BOSS KNOCKOUT!' : 'BATTLE COMPLETE!'}
                      </div>
                      <h3 className="font-display text-2xl font-bold text-white">
                        Score: {summary.score}
                      </h3>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="rounded-2xl bg-[#160530] border border-purple-400/25 p-2.5">
                      <div className="text-[10px] text-purple-200/75">XP Earned</div>
                      <div className="font-display text-lg font-bold text-[#42B9FF] tabular-nums">
                        +{summary.xpEarned}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-[#160530] border border-purple-400/25 p-2.5">
                      <div className="text-[10px] text-purple-200/75">Coins</div>
                      <div className="font-display text-lg font-bold text-[#FFC928] tabular-nums">
                        +{summary.coinsEarned}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-[#160530] border border-purple-400/25 p-2.5">
                      <div className="text-[10px] text-purple-200/75">Boss DMG</div>
                      <div className="font-display text-lg font-bold text-[#FF8A24] tabular-nums">
                        -{summary.bossDamage}
                      </div>
                    </div>
                  </div>

                  <div className="text-xs text-purple-200/85">
                    Max Combo: <strong className="text-white">{summary.maxCombo}x</strong> · Targets Cleared:{' '}
                    <strong className="text-white">{summary.hits}</strong>
                    {summary.leveledUp && (
                      <span className="ml-2 inline-block rounded-md bg-emerald-500 px-2 py-0.5 font-bold text-white">
                        LEVEL {summary.newLevel}!
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <button
                      type="button"
                      onClick={startBlitz}
                      className="game-btn-3d game-btn-orange rounded-xl py-2.5 text-sm font-display font-bold text-white inline-flex items-center justify-center gap-1.5"
                    >
                      <RotateCcw className="h-4 w-4" />
                      Play Again
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('home')}
                      className="game-btn-3d game-btn-purple rounded-xl py-2.5 text-sm font-display font-bold text-white"
                    >
                      Back to Lobby
                    </button>
                  </div>
                </motion.div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* === MODE 2: QUEST SPEEDRUN (REAL-WORLD CHORE TIMER) === */}
      {mode === 'speedrun' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Active Speedrun Stage */}
          <div className="lg:col-span-7 game-panel rounded-3xl p-5 sm:p-6 space-y-5">
            {speedrunWin ? (
              <div className="text-center space-y-4 py-4">
                <Trophy className="h-14 w-14 text-[#FFC928] mx-auto" />
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                    {speedrunWin.speedBonus ? 'SPEEDRUN RECORD!' : 'QUEST CLEARED!'}
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
                    {speedrunWin.questTitle}
                  </h2>
                </div>
                <div className="inline-flex items-center gap-4 rounded-2xl bg-[#160530] border-2 border-[#FFC928]/40 px-6 py-3">
                  <span className="font-display text-lg font-bold text-[#42B9FF]">+{speedrunWin.xpEarned} XP</span>
                  <span className="font-display text-lg font-bold text-[#FFC928]">+{speedrunWin.coinsEarned} Coins</span>
                </div>
                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setSpeedrunWin(null)}
                    className="game-btn-3d game-btn-orange rounded-xl px-5 py-2.5 text-sm font-display font-bold text-white"
                  >
                    Run Another Quest
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('quests')}
                    className="game-btn-3d game-btn-purple rounded-xl px-5 py-2.5 text-sm font-display font-bold text-white"
                  >
                    Open Quest Workshop
                  </button>
                </div>
              </div>
            ) : selectedQuest ? (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#2B1059] border border-[#FFC928]/40 px-2.5 py-1 text-[11px] font-display font-bold text-[#FFC928]">
                      <Flame className="h-3.5 w-3.5" />
                      {selectedQuest.difficulty.toUpperCase()} MISSION · {selectedQuest.category}
                    </span>
                    <h2 className="font-display text-2xl font-bold text-white mt-2">{selectedQuest.title}</h2>
                    <p className="text-xs sm:text-sm text-purple-200/80 mt-1">{selectedQuest.description}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-display text-sm font-bold text-[#FFC928] tabular-nums">
                      +{selectedQuest.xpReward} XP
                    </div>
                    <div className="text-xs font-bold text-emerald-300 tabular-nums">
                      +{selectedQuest.coinReward} Coins
                    </div>
                  </div>
                </div>

                {/* Live Timer Display */}
                <div className="rounded-3xl bg-[#14032c] border-2 border-[#4C1D95] p-5 text-center space-y-3">
                  <div className="flex items-center justify-center gap-2 text-xs font-bold text-purple-200/75">
                    <Clock className="h-4 w-4 text-[#42B9FF]" />
                    Target Par Time: {selectedQuest.estimatedMinutes}:00
                  </div>
                  <div className="font-mono text-5xl sm:text-6xl font-bold text-white tracking-tight tabular-nums">
                    {formatClock(elapsedSec)}
                  </div>
                  <div className="h-3 w-full rounded-full bg-[#240B4B] border border-purple-500/30 overflow-hidden">
                    <div
                      className="h-full xp-bar-fill transition-all duration-300"
                      style={{ width: `${Math.max(4, speedrunPct)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-center gap-3 pt-1">
                    <PetPortrait petSkin={profile.petSkin} petHappiness={profile.petHappiness} className="h-11 w-11 rounded-xl" />
                    <p className="text-xs text-purple-100 italic">
                      <strong>{profile.petName}:</strong> &ldquo;{runActive ? cheerText : 'Hit Start when you begin this chore in real life!'}&rdquo;
                    </p>
                  </div>
                </div>

                {/* Speedrun Action Controls */}
                {!runActive ? (
                  <button
                    type="button"
                    onClick={handleStartSpeedrun}
                    className="game-btn-3d game-btn-yellow w-full rounded-2xl py-3.5 text-lg font-display font-bold text-white inline-flex items-center justify-center gap-2"
                  >
                    <Play className="h-5 w-5 fill-white" />
                    <span className="game-text-outline">START QUEST SPEEDRUN</span>
                  </button>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setRunPaused((p) => !p)}
                      className="game-btn-3d game-btn-purple rounded-2xl py-3 text-sm font-display font-bold text-white inline-flex items-center justify-center gap-2"
                    >
                      {runPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                      {runPaused ? 'Resume Timer' : 'Pause Timer'}
                    </button>
                    <button
                      type="button"
                      disabled={completingRun}
                      onClick={handleFinishSpeedrun}
                      className="game-btn-3d game-btn-green rounded-2xl py-3 text-sm font-display font-bold text-white inline-flex items-center justify-center gap-2"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {room && room.memberCount > 1 ? 'Done — Upload Proof' : 'Complete & Claim Loot!'}
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="text-center py-8 space-y-3">
                <ShieldAlert className="h-10 w-10 text-[#FFC928] mx-auto" />
                <h3 className="font-display text-xl font-bold text-white">No Open Quests Left!</h3>
                <p className="text-xs text-purple-200/80">Create a new household quest in the Workshop to speedrun it.</p>
                <button
                  type="button"
                  onClick={() => onNavigate('quests')}
                  className="game-btn-3d game-btn-orange rounded-xl px-5 py-2.5 text-sm font-display font-bold text-white"
                >
                  Open Quest Workshop
                </button>
              </div>
            )}
          </div>

          {/* Right: Pick Quest to Speedrun */}
          <div className="lg:col-span-5 game-panel rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">Select Mission</h3>
              <span className="text-xs font-mono font-bold text-[#42B9FF] tabular-nums">
                {openQuests.length} Open
              </span>
            </div>
            {openQuests.length === 0 ? (
              <p className="text-xs text-purple-200/75 py-4 text-center">All room quests are completed!</p>
            ) : (
              <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                {openQuests.map((q) => {
                  const selected = selectedQuest?.id === q.id;
                  const dmg = DIFFICULTY_REWARDS[q.difficulty].bossDamage;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      disabled={runActive}
                      onClick={() => setSelectedQuestId(q.id)}
                      className={`w-full text-left rounded-2xl p-3 border-2 transition-all ${
                        selected
                          ? 'bg-[#3B1775] border-[#FFC928]'
                          : 'bg-[#160530] border-purple-500/25 hover:border-purple-400/60'
                      } ${runActive ? 'opacity-70 cursor-not-allowed' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-white truncate">{q.title}</span>
                        <span className="text-[11px] font-mono font-bold text-[#FFC928] shrink-0">
                          {q.estimatedMinutes}m
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-3 text-[11px] text-purple-200/80 tabular-nums">
                        <span className="text-[#42B9FF] font-bold">+{q.xpReward} XP</span>
                        <span className="text-[#FFC928] font-bold inline-flex items-center gap-0.5">
                          <Coins className="h-3 w-3" /> {q.coinReward}
                        </span>
                        {activeBoss && <span className="text-[#FF8A24] font-bold">-{dmg} Boss HP</span>}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
