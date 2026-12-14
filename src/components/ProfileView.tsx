import { useState, type FormEvent } from 'react';
import { Award, Check, Coins, Flame, Swords, CheckCircle2, Edit3 } from 'lucide-react';
import {
  ACHIEVEMENT_CATALOG,
  AVATAR_OPTIONS,
  getLevelProgress,
  SHOP_CATALOG,
} from '../data/gameCatalog';
import { equipShopItem, updateProfileInfo } from '../services/gameService';
import type { PlayerProfile, TransactionRecord } from '../types/game';
import { AvatarBadge, PetPortrait } from './Artwork';

interface ProfileViewProps {
  profile: PlayerProfile;
  transactions: TransactionRecord[];
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function ProfileView({ profile, transactions, onNotify }: ProfileViewProps) {
  const [editing, setEditing] = useState(false);
  const [username, setUsername] = useState(profile.username);
  const [petName, setPetName] = useState(profile.petName);
  const [avatar, setAvatar] = useState(profile.avatar);
  const [saving, setSaving] = useState(false);

  const lvl = getLevelProgress(profile.xp);
  const outfitName = SHOP_CATALOG.find((i) => i.id === profile.characterOutfit)?.name || 'Default';
  const petSkinName = SHOP_CATALOG.find((i) => i.id === profile.petSkin)?.name || 'Calico';

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (username.trim().length < 2) return;
    setSaving(true);
    try {
      await updateProfileInfo(profile.uid, {
        username: username.trim().slice(0, 32),
        petName: petName.trim().slice(0, 32) || 'Mochi',
        avatar,
      });
      setEditing(false);
      onNotify('Hero profile updated!', 'success');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Update failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero Summary */}
      <div className="chaos-card rounded-3xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <AvatarBadge
            avatarId={profile.avatar}
            size="xl"
            frameId={profile.profileFrame}
            hatId={profile.characterHat}
          />
          <div>
            <div className="text-xs font-semibold text-[#FFB02E]">
              Lv. {lvl.level} · {lvl.title}
            </div>
            <h1 className="font-display text-3xl font-bold text-white mt-0.5">{profile.username}</h1>
            <p className="text-xs text-purple-200/80 mt-1">
              Outfit: {outfitName} · Pet: {profile.petName} ({petSkinName})
            </p>
            <div className="mt-3 w-56 sm:w-72">
              <div className="flex justify-between text-[11px] font-mono tabular-nums text-purple-200 mb-1">
                <span>Total XP: {profile.xp}</span>
                <span>{lvl.percent}% to next</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#15042C] overflow-hidden">
                <div className="h-full xp-bar-fill rounded-full" style={{ width: `${Math.max(5, lvl.percent)}%` }} />
              </div>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          className="btn-chaos-purple rounded-xl px-4 py-2.5 text-xs font-bold text-white inline-flex items-center gap-2 self-start md:self-center whitespace-nowrap"
        >
          <Edit3 className="h-4 w-4" />
          {editing ? 'Cancel Edit' : 'Customize Hero'}
        </button>
      </div>

      {/* Edit Form */}
      {editing && (
        <form onSubmit={handleSave} className="chaos-card rounded-3xl p-6 space-y-4">
          <h2 className="font-display text-lg font-bold">Customize Hero &amp; Companion</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-purple-200 mb-1">Username</label>
              <input
                type="text"
                maxLength={32}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-xl bg-[#160530]/90 border border-purple-400/25 px-3.5 py-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-purple-200 mb-1">Pet Name</label>
              <input
                type="text"
                maxLength={32}
                value={petName}
                onChange={(e) => setPetName(e.target.value)}
                className="w-full rounded-xl bg-[#160530]/90 border border-purple-400/25 px-3.5 py-2.5 text-sm text-white"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {AVATAR_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setAvatar(opt.id)}
                className={`rounded-xl p-2.5 flex items-center gap-2.5 border text-left ${
                  avatar === opt.id ? 'bg-[#8B35FF]/30 border-[#FF8A24]' : 'bg-[#160530]/70 border-purple-400/20'
                }`}
              >
                <AvatarBadge avatarId={opt.id} size="xs" />
                <span className="text-xs font-bold">{opt.name}</span>
              </button>
            ))}
          </div>

          <div>
            <div className="text-xs font-semibold text-purple-200 mb-2">
              Unlocked Pet Models (Unlock more in Shop)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {SHOP_CATALOG.filter((item) => item.category === 'pet_skin' && profile.unlockedItems.includes(item.id)).map(
                (pet) => {
                  const active = profile.petSkin === pet.id;
                  return (
                    <button
                      key={pet.id}
                      type="button"
                      onClick={async () => {
                        await equipShopItem(profile, pet.id);
                        onNotify(`Switched pet to ${pet.name}!`, 'success');
                      }}
                      className={`rounded-xl p-2 flex items-center gap-2.5 border text-left ${
                        active ? 'bg-[#8B35FF]/30 border-[#FF8A24]' : 'bg-[#160530]/70 border-purple-400/20'
                      }`}
                    >
                      <PetPortrait petSkin={pet.id} petHappiness={100} className="h-9 w-9 rounded-lg shrink-0" />
                      <span className="text-xs font-bold truncate">{pet.name}</span>
                    </button>
                  );
                },
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="btn-chaos-orange rounded-xl px-6 py-2.5 text-xs font-bold text-white"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      )}

      {/* 4 Key Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Quests Completed', val: profile.questsCompleted, icon: CheckCircle2, color: '#34D399' },
          { label: 'Bosses Defeated', val: profile.bossesDefeated, icon: Swords, color: '#FF8A24' },
          { label: 'Current Streak', val: `${profile.streak}d`, icon: Flame, color: '#F59E0B' },
          { label: 'Coin Balance', val: profile.coins, icon: Coins, color: '#FBBF24' },
        ].map((st) => (
          <div key={st.label} className="chaos-card rounded-2xl p-4 flex items-center gap-3.5">
            <div
              className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${st.color}22`, color: st.color }}
            >
              <st.icon className="h-5 w-5" />
            </div>
            <div>
              <div className="font-mono text-xl font-bold text-white tabular-nums">{st.val}</div>
              <div className="text-xs text-purple-200/75">{st.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Achievements + Virtual Pet + History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 chaos-card rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-white">Achievements</h2>
            <span className="text-xs font-mono text-[#FFB02E] tabular-nums">
              {profile.unlockedAchievements.length} / {ACHIEVEMENT_CATALOG.length} Unlocked
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {ACHIEVEMENT_CATALOG.map((ach) => {
              const unlocked = profile.unlockedAchievements.includes(ach.id);
              return (
                <div
                  key={ach.id}
                  className={`rounded-2xl p-3.5 border flex items-start gap-3 ${
                    unlocked
                      ? 'bg-[#8B35FF]/20 border-[#FFB02E]/45'
                      : 'bg-[#160530]/60 border-purple-400/15 opacity-60'
                  }`}
                >
                  <div
                    className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${ach.color}22`, color: ach.color }}
                  >
                    {unlocked ? <Check className="h-4 w-4" /> : <Award className="h-4 w-4" />}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white">{ach.name}</div>
                    <p className="text-[11px] text-purple-200/75 mt-0.5 leading-snug">{ach.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5">
          <div className="chaos-card rounded-3xl p-5 flex items-center gap-4">
            <PetPortrait
              petSkin={profile.petSkin}
              petHappiness={profile.petHappiness}
              className="h-20 w-20 rounded-2xl border border-purple-300/25 shrink-0"
            />
            <div>
              <div className="font-display text-lg font-bold text-white">{profile.petName}</div>
              <div className="text-xs text-emerald-300 font-semibold">
                Happiness {profile.petHappiness}% · {petSkinName}
              </div>
              <p className="text-[11px] text-purple-200/75 mt-1">
                Keep completing quests so {profile.petName} gives you a +10% XP boost!
              </p>
            </div>
          </div>

          <div className="chaos-card rounded-3xl p-5 space-y-3">
            <h2 className="font-display text-lg font-bold text-white">Recent Ledger &amp; Quest History</h2>
            {transactions.length === 0 ? (
              <p className="text-xs text-purple-200/70">No history recorded yet.</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {transactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="chaos-card-subtle rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-purple-100 truncate">{tx.description}</span>
                    <span
                      className={`font-mono font-bold tabular-nums shrink-0 ${
                        tx.amount >= 0 ? 'text-emerald-300' : 'text-[#FF8A24]'
                      }`}
                    >
                      {tx.amount >= 0 ? `+${tx.amount}` : tx.amount} C
                      {tx.xpAmount > 0 ? ` · +${tx.xpAmount} XP` : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
