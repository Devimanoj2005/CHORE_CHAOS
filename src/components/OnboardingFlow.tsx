import { useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { Users, Plus, KeyRound, Sparkles, LogOut, ArrowRight } from 'lucide-react';
import { AVATAR_OPTIONS, GAME_MODES } from '../data/gameCatalog';
import { createInitialUserAndProfile, createRoom, joinRoomByCode } from '../services/gameService';
import type { GameMode, PlayerProfile } from '../types/game';
import { logOut } from '../lib/firebase';
import { AvatarBadge, ChoreChaosLogo } from './Artwork';

interface OnboardingFlowProps {
  user: User;
  existingProfile: PlayerProfile | null;
  initialInviteCode?: string;
  onComplete: (profile: PlayerProfile) => void;
}

export function OnboardingFlow({
  user,
  existingProfile,
  initialInviteCode = '',
  onComplete,
}: OnboardingFlowProps) {
  const [step, setStep] = useState<'character' | 'room'>(existingProfile ? 'room' : 'character');
  const [username, setUsername] = useState(
    existingProfile?.username || user.displayName?.split(' ')[0] || 'Hero',
  );
  const [avatar, setAvatar] = useState(existingProfile?.avatar || 'adventurer');
  const [petName, setPetName] = useState(existingProfile?.petName || 'Mochi');

  const [roomMode, setRoomMode] = useState<'create' | 'join'>(initialInviteCode ? 'join' : 'create');
  const [roomName, setRoomName] = useState('Chaos Squad HQ');
  const [maxMembers, setMaxMembers] = useState(6);
  const [gameMode, setGameMode] = useState<GameMode>('boss_battle');
  const [inviteCode, setInviteCode] = useState(initialInviteCode.toUpperCase());

  const [profile, setProfile] = useState<PlayerProfile | null>(existingProfile);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSaveCharacter = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (username.trim().length < 2) {
      setError('Username must be at least 2 characters.');
      return;
    }
    setLoading(true);
    try {
      const created = await createInitialUserAndProfile(user, username.trim(), avatar, petName.trim() || 'Mochi');
      setProfile(created);
      setStep('room');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not save character profile.');
    } finally {
      setLoading(false);
    }
  };

  const handleRoomSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setError('');
    setLoading(true);
    try {
      if (roomMode === 'create') {
        const room = await createRoom(profile, roomName, maxMembers, gameMode);
        onComplete({ ...profile, currentRoomId: room.id });
      } else {
        const room = await joinRoomByCode(inviteCode, profile);
        onComplete({ ...profile, currentRoomId: room.id });
      }
    } catch (err: unknown) {
      if (err instanceof Error) {
        try {
          const parsed = JSON.parse(err.message) as { error?: string };
          setError(parsed.error || err.message);
        } catch {
          setError(err.message);
        }
      } else {
        setError('Could not enter room.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen chaos-bg text-white flex flex-col">
      <header className="w-full border-b border-purple-400/15 bg-[#1B0638]/75 backdrop-blur-md">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <ChoreChaosLogo />
          <button
            type="button"
            onClick={() => logOut()}
            className="inline-flex items-center gap-2 text-xs font-semibold text-purple-200 hover:text-white px-3 py-2 rounded-xl bg-white/5"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="chaos-card w-full max-w-2xl rounded-3xl p-6 sm:p-8">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <p className="text-xs font-semibold text-[#FF8A24]">
                {step === 'character' ? 'Step 1 of 2 · Hero Setup' : 'Step 2 of 2 · Multiplayer Room'}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
                {step === 'character' ? 'Customize Your Chaos Hero' : 'Create or Join a Game Room'}
              </h1>
            </div>
          </div>

          {step === 'character' ? (
            <form onSubmit={handleSaveCharacter} className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-purple-200 mb-1.5">Unique Username</label>
                  <input
                    type="text"
                    maxLength={32}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="e.g. Devu"
                    className="w-full rounded-xl bg-[#160530]/90 border border-purple-400/25 px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#FF8A24]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-purple-200 mb-1.5">Virtual Pet Name</label>
                  <input
                    type="text"
                    maxLength={32}
                    value={petName}
                    onChange={(e) => setPetName(e.target.value)}
                    placeholder="e.g. Mochi"
                    className="w-full rounded-xl bg-[#160530]/90 border border-purple-400/25 px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#FF8A24]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-purple-200 mb-2.5">Select Your Avatar Class</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {AVATAR_OPTIONS.map((opt) => {
                    const selected = avatar === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAvatar(opt.id)}
                        className={`rounded-2xl p-3 text-left transition-all flex items-center gap-3 border ${
                          selected
                            ? 'bg-[#8B35FF]/30 border-[#FF8A24] shadow-lg shadow-[#8B35FF]/20'
                            : 'bg-[#180736]/70 border-purple-400/20 hover:border-purple-300/40'
                        }`}
                      >
                        <AvatarBadge avatarId={opt.id} size="sm" />
                        <div className="min-w-0">
                          <div className="font-semibold text-xs text-white truncate">{opt.name}</div>
                          <div className="text-[11px] text-purple-200/70 truncate">{opt.role}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {error && (
                <div className="rounded-xl bg-rose-500/15 border border-rose-400/30 p-3 text-xs text-rose-200 break-words">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="btn-chaos-orange w-full rounded-2xl py-3.5 text-sm font-bold text-white inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {loading ? 'Saving Hero...' : 'Continue to Room Setup'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleRoomSubmit} className="space-y-6">
              <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-[#160530]/90 border border-purple-400/20">
                <button
                  type="button"
                  onClick={() => {
                    setRoomMode('create');
                    setError('');
                  }}
                  className={`rounded-xl py-2.5 px-3 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                    roomMode === 'create'
                      ? 'bg-[#8B35FF] text-white shadow'
                      : 'text-purple-200 hover:text-white'
                  }`}
                >
                  <Plus className="h-4 w-4" />
                  Create Private Room
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRoomMode('join');
                    setError('');
                  }}
                  className={`rounded-xl py-2.5 px-3 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                    roomMode === 'join'
                      ? 'bg-[#FF8A24] text-white shadow'
                      : 'text-purple-200 hover:text-white'
                  }`}
                >
                  <KeyRound className="h-4 w-4" />
                  Join with Code
                </button>
              </div>

              {roomMode === 'create' ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-purple-200 mb-1.5">Room Name</label>
                      <input
                        type="text"
                        required
                        maxLength={60}
                        value={roomName}
                        onChange={(e) => setRoomName(e.target.value)}
                        placeholder="e.g. Apartment 4B Legends"
                        className="w-full rounded-xl bg-[#160530]/90 border border-purple-400/25 px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#FF8A24]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-purple-200 mb-1.5">Max Players</label>
                      <input
                        type="number"
                        min={2}
                        max={25}
                        value={maxMembers}
                        onChange={(e) => setMaxMembers(Number(e.target.value))}
                        className="w-full rounded-xl bg-[#160530]/90 border border-purple-400/25 px-4 py-2.5 text-sm text-white tabular-nums focus:outline-none focus:border-[#FF8A24]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-purple-200 mb-2">Starting Game Mode</label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {GAME_MODES.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setGameMode(m.id)}
                          className={`rounded-xl p-3 text-left border transition-colors ${
                            gameMode === m.id
                              ? 'bg-[#8B35FF]/25 border-[#FF8A24]'
                              : 'bg-[#160530]/60 border-purple-400/20 hover:border-purple-300/40'
                          }`}
                        >
                          <div className="text-xs font-bold text-white">{m.name}</div>
                          <div className="text-[11px] text-purple-200/75 mt-0.5">{m.shortDesc}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <label className="block text-xs font-semibold text-purple-200">
                    Enter 6-Character Room Invitation Code
                  </label>
                  <div className="relative">
                    <Users className="h-4 w-4 text-purple-300/60 absolute left-4 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      maxLength={12}
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                      placeholder="e.g. K9X4MP"
                      className="w-full rounded-xl bg-[#160530]/90 border border-purple-400/25 pl-11 pr-4 py-3 text-base font-mono font-bold tracking-widest text-white uppercase focus:outline-none focus:border-[#FF8A24]"
                    />
                  </div>
                  <p className="text-xs text-purple-200/70">
                    Ask your room host for the invite code or open their direct invite link.
                  </p>
                </div>
              )}

              {error && (
                <div className="rounded-xl bg-rose-500/15 border border-rose-400/30 p-3 text-xs text-rose-200 break-words">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="btn-chaos-orange w-full rounded-2xl py-3.5 text-sm font-bold text-white inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" />
                {loading
                  ? 'Entering Realm...'
                  : roomMode === 'create'
                  ? 'Launch Room & Summon First Boss'
                  : 'Join Multiplayer Room'}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
