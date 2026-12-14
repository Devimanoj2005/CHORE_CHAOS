import { useState } from 'react';
import { Crown, Sparkles, Shield, Wand2, Compass, Zap, FlaskConical } from 'lucide-react';
import { ASSETS, AVATAR_OPTIONS, BOSS_CATALOG } from '../data/gameCatalog';
import type { BossKey } from '../types/game';

export function ChoreChaosLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none shrink-0">
      <div className="relative flex h-11 w-11 items-center justify-center rounded-xl overflow-hidden bg-[#240B4B] ring-1 ring-[#FF8A24]/45 shadow-lg shadow-[#8B35FF]/40">
        <img
          src="/assets/aistudio/Chore_Chaos_Neon_Crown_Mascot_a098f6a6.png"
          alt="Chore Chaos Logo"
          className="h-full w-full object-cover scale-[1.16]"
        />
      </div>
      {!compact && (
        <div className="leading-none">
          <div className="font-display text-xl font-bold tracking-tight text-white">
            CHORE <span className="text-[#FF8A24]">CHAOS</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackTitle,
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#4C1D95] via-[#2E1065] to-[#1E0845] text-purple-100 ${className}`}
      >
        <Sparkles className="h-8 w-8 text-[#FF8A24] mb-1.5" />
        {fallbackTitle && <span className="font-display text-xs font-semibold px-2 text-center">{fallbackTitle}</span>}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function AvatarBadge({
  avatarId,
  size = 'md',
  frameId = 'frame_default',
  hatId = 'hat_none',
}: {
  avatarId: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  frameId?: string;
  hatId?: string;
}) {
  const opt = AVATAR_OPTIONS.find((a) => a.id === avatarId) || AVATAR_OPTIONS[0];
  const sizeClass =
    size === 'xs'
      ? 'h-8 w-8 text-xs'
      : size === 'sm'
      ? 'h-10 w-10 text-sm'
      : size === 'md'
      ? 'h-12 w-12 text-base'
      : size === 'lg'
      ? 'h-16 w-16 text-xl'
      : 'h-24 w-24 text-2xl';

  const frameRing =
    frameId === 'frame_flame'
      ? 'ring-2 ring-[#FF8A24] shadow-lg shadow-[#FF8A24]/30'
      : frameId === 'frame_legend'
      ? 'ring-2 ring-[#FBBF24] shadow-lg shadow-[#FBBF24]/40'
      : 'ring-2 ring-[#8B35FF]/60';

  const renderIcon = () => {
    switch (avatarId) {
      case 'knight':
        return <Shield className="h-1/2 w-1/2 text-white" />;
      case 'mage':
        return <Wand2 className="h-1/2 w-1/2 text-white" />;
      case 'ranger':
        return <Compass className="h-1/2 w-1/2 text-white" />;
      case 'rogue':
        return <Zap className="h-1/2 w-1/2 text-white" />;
      case 'alchemist':
        return <FlaskConical className="h-1/2 w-1/2 text-white" />;
      default:
        return null;
    }
  };

  return (
    <div className="relative inline-flex shrink-0">
      <div
        className={`${sizeClass} ${frameRing} rounded-2xl overflow-hidden flex items-center justify-center`}
        style={{ background: `linear-gradient(135deg, ${opt.color}, ${opt.accent})` }}
      >
        {opt.imageUrl ? (
          <ResilientImage
            src={opt.imageUrl}
            alt={opt.name}
            className="h-full w-full object-cover"
            fallbackTitle={opt.name}
          />
        ) : (
          renderIcon()
        )}
      </div>
      {hatId === 'hat_crown' && (
        <div className="absolute -top-2 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#FBBF24] text-[#240B4B] shadow">
          <Crown className="h-3 w-3" />
        </div>
      )}
      {hatId === 'hat_wizard' && (
        <div className="absolute -top-2 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#A855F7] text-white shadow">
          <Sparkles className="h-3 w-3" />
        </div>
      )}
    </div>
  );
}

export function BossArtwork({ bossKey, className = '' }: { bossKey: BossKey; className?: string }) {
  const tpl = BOSS_CATALOG.find((b) => b.key === bossKey);
  if (tpl?.imageUrl) {
    return (
      <ResilientImage
        src={tpl.imageUrl}
        alt={tpl.name}
        className={className}
        fallbackTitle={tpl.name}
      />
    );
  }

  // Crisp bespoke SVG monsters for Mess Monster & Chaos King
  if (bossKey === 'mess_monster') {
    return (
      <div
        className={`relative flex items-center justify-center bg-gradient-to-br from-[#3B0F7A] via-[#240B4B] to-[#1A0538] overflow-hidden ${className}`}
      >
        <svg viewBox="0 0 260 190" className="w-full h-full max-w-[260px]" aria-label="The Mess Monster">
          <defs>
            <radialGradient id="messGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FF8A24" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#240B4B" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="130" cy="95" r="82" fill="url(#messGlow)" />
          <path
            d="M58 145 C42 108, 62 55, 98 46 C115 24, 152 24, 168 48 C205 56, 218 112, 200 146 C174 166, 86 168, 58 145 Z"
            fill="#7C2AE8"
            stroke="#FF8A24"
            strokeWidth="4"
          />
          <circle cx="102" cy="88" r="14" fill="#FFF" />
          <circle cx="156" cy="88" r="14" fill="#FFF" />
          <circle cx="105" cy="90" r="6" fill="#1E073E" />
          <circle cx="153" cy="90" r="6" fill="#1E073E" />
          <path d="M95 120 Q130 142 165 120" stroke="#FFE066" strokeWidth="5" fill="none" strokeLinecap="round" />
          <polygon points="108,124 114,136 120,126" fill="#FFF" />
          <polygon points="140,126 146,136 152,124" fill="#FFF" />
          <rect x="42" y="138" width="38" height="18" rx="6" transform="rotate(-14 42 138)" fill="#EC4899" />
          <rect x="176" y="132" width="36" height="16" rx="6" transform="rotate(16 176 132)" fill="#38BDF8" />
        </svg>
      </div>
    );
  }

  return (
    <div
      className={`relative flex items-center justify-center bg-gradient-to-br from-[#4D126E] via-[#240B4B] to-[#120329] overflow-hidden ${className}`}
    >
      <svg viewBox="0 0 260 190" className="w-full h-full max-w-[260px]" aria-label="The Chaos King">
        <defs>
          <radialGradient id="kingGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#240B4B" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="130" cy="95" r="84" fill="url(#kingGlow)" />
        <polygon points="82,50 98,22 118,44 130,16 142,44 162,22 178,50" fill="#FBBF24" stroke="#FF8A24" strokeWidth="3" />
        <path
          d="M66 148 C56 96, 80 54, 130 54 C180 54, 204 96, 194 148 Z"
          fill="#2D105A"
          stroke="#FBBF24"
          strokeWidth="4"
        />
        <polygon points="100,88 122,94 102,102" fill="#FF8A24" />
        <polygon points="160,88 138,94 158,102" fill="#FF8A24" />
        <path d="M102 124 Q130 112 158 124" stroke="#F43F5E" strokeWidth="5" fill="none" strokeLinecap="round" />
      </svg>
    </div>
  );
}

export function getPetArtwork(petSkin: string): { src: string; label: string } {
  switch (petSkin) {
    case 'pet_corgi_knight':
      return { src: ASSETS.petCorgiKnight, label: 'Sir Barksalot Corgi' };
    case 'pet_ember_fox':
    case 'pet_phoenix':
      return { src: ASSETS.petEmberFox, label: 'Pyrokit Ember Fox' };
    case 'pet_moon_bunny':
    case 'pet_nebula':
      return { src: ASSETS.petMoonBunny, label: 'Mochi Hop Moon Bunny' };
    case 'pet_baby_dragon':
      return { src: ASSETS.petBabyDragon, label: 'Sparkwing Baby Dragon' };
    case 'pet_slime_king':
      return { src: ASSETS.petSlimeKing, label: 'Bloop Bubble Slime' };
    case 'pet_calico':
    default:
      return { src: ASSETS.petHeadphoneCat, label: 'Headphone Calico Cat' };
  }
}

export function PetPortrait({
  petSkin,
  petHappiness,
  className = '',
}: {
  petSkin: string;
  petHappiness: number;
  className?: string;
}) {
  const artwork = getPetArtwork(petSkin);

  return (
    <div className={`relative overflow-hidden ${className}`}>
      <ResilientImage
        src={artwork.src}
        alt={artwork.label}
        className={`h-full w-full object-cover ${petHappiness < 40 ? 'grayscale-[30%]' : ''}`}
        fallbackTitle={artwork.label}
      />
    </div>
  );
}
