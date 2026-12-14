import { useState, type FormEvent } from 'react';
import { Coins, Gift, Check, Plus, Sparkles, RotateCcw, PackageOpen } from 'lucide-react';
import { SHOP_CATALOG } from '../data/gameCatalog';
import {
  createCustomRoomReward,
  equipShopItem,
  openMysteryChest,
  purchaseShopItem,
  redeemCustomReward,
  resetCustomReward,
} from '../services/gameService';
import type { CustomReward, PlayerProfile, Room } from '../types/game';
import { playCoinCollect, playLootOpen } from '../utils/sound';
import { PetPortrait } from './Artwork';

interface RewardsShopViewProps {
  profile: PlayerProfile;
  room: Room | null;
  customRewards: CustomReward[];
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function RewardsShopView({
  profile,
  room,
  customRewards,
  onNotify,
}: RewardsShopViewProps) {
  const [tab, setTab] = useState<'cosmetics' | 'pet' | 'room'>('cosmetics');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCost, setNewCost] = useState(120);
  const [chestBusy, setChestBusy] = useState(false);
  const [chestResult, setChestResult] = useState<{
    title: string;
    subtitle: string;
  } | null>(null);

  const handleOpenChest = async () => {
    setChestBusy(true);
    setChestResult(null);
    try {
      const res = await openMysteryChest(profile);
      playLootOpen();
      setChestResult({ title: res.title, subtitle: res.subtitle });
      onNotify(`${res.title} (${res.subtitle})`, 'success');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not open chest.', 'error');
    } finally {
      setChestBusy(false);
    }
  };

  const isRoomOwner = Boolean(room && room.ownerId === profile.uid);

  const cosmetics = SHOP_CATALOG.filter((i) => i.category !== 'pet_skin');
  const petItems = SHOP_CATALOG.filter((i) => i.category === 'pet_skin');

  const isEquipped = (itemId: string) =>
    profile.characterOutfit === itemId ||
    profile.characterHat === itemId ||
    profile.characterAccessory === itemId ||
    profile.petSkin === itemId ||
    profile.profileFrame === itemId;

  const handleBuyOrEquip = async (itemId: string) => {
    setBusyId(itemId);
    try {
      if (profile.unlockedItems.includes(itemId)) {
        await equipShopItem(profile, itemId);
        onNotify('Equipped item!', 'success');
      } else {
        await purchaseShopItem(profile, itemId);
        playCoinCollect();
        onNotify('Unlocked and equipped!', 'success');
      }
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Transaction failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateCustom = async (e: FormEvent) => {
    e.preventDefault();
    if (!room || !newTitle.trim()) return;
    setBusyId('create_custom');
    try {
      await createCustomRoomReward(room.id, profile, newTitle, newDesc, newCost);
      setNewTitle('');
      setNewDesc('');
      onNotify('Custom room reward added!', 'success');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Failed to create reward.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRedeem = async (reward: CustomReward) => {
    if (!room) return;
    setBusyId(reward.id);
    try {
      await redeemCustomReward(room.id, reward, profile);
      playCoinCollect();
      onNotify(`Redeemed "${reward.title}"!`, 'success');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not redeem reward.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const visibleCatalog = tab === 'cosmetics' ? cosmetics : petItems;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Rewards Shop</h1>
          <p className="text-xs sm:text-sm text-purple-200/75">
            Spend your earned coins on character gear, pet skins, and real-life room rewards.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-2xl bg-[#2E125E] border border-[#FFB02E]/40 px-4 py-2.5 text-sm font-bold text-white tabular-nums shrink-0">
          <Coins className="h-5 w-5 text-[#FFB02E]" />
          {profile.coins} Coins
        </div>
      </div>

      {/* Mystery Chaos Chest Banner */}
      <div className="game-panel rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="h-14 w-14 rounded-2xl bg-gradient-to-b from-[#FFE259] to-[#FF9914] border-2 border-[#14032c] flex items-center justify-center shrink-0 shadow-lg">
            <PackageOpen className="h-7 w-7 text-[#14032c]" />
          </div>
          <div>
            <div className="text-xs font-display font-bold uppercase tracking-wider text-[#FFC928]">
              Mystery Loot Drop
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-white">Chaos Treasure Chest</h2>
            <p className="text-xs text-purple-200/80">
              Roll for rare Hero Gear, Pet Skins, or Mega Coin &amp; XP Jackpots!
            </p>
            {chestResult && (
              <div className="mt-1.5 inline-flex items-center gap-2 rounded-lg bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-1 text-xs font-bold text-emerald-200">
                <Sparkles className="h-3.5 w-3.5 text-[#FFC928]" />
                {chestResult.title} — {chestResult.subtitle}
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={chestBusy || profile.coins < 60}
          onClick={handleOpenChest}
          className="game-btn-3d game-btn-yellow rounded-2xl px-5 py-3 text-sm font-display font-bold text-white inline-flex items-center justify-center gap-2 shrink-0 disabled:opacity-50"
        >
          <Coins className="h-4 w-4" />
          <span className="game-text-outline">{chestBusy ? 'Opening...' : 'Open Chest · 60 Coins'}</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-2 p-1.5 rounded-2xl bg-[#160530]/90 border border-purple-400/20">
        {[
          { id: 'cosmetics', label: 'Character Gear & Frames' },
          { id: 'pet', label: `Virtual Pets (${petItems.length})` },
          { id: 'room', label: `Room Real-Life Rewards (${customRewards.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`flex-1 min-w-[140px] rounded-xl py-2.5 px-3 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
              tab === t.id ? 'bg-[#8B35FF] text-white' : 'text-purple-200 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'room' ? (
        <div className="space-y-5">
          {isRoomOwner && room && (
            <form onSubmit={handleCreateCustom} className="chaos-card rounded-3xl p-5 space-y-3">
              <h2 className="font-display text-lg font-bold text-white">Add Custom Real-Life Reward</h2>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Reward title (e.g. Boba Tea Treat)"
                  className="sm:col-span-5 rounded-xl bg-[#160530]/90 border border-purple-400/25 px-3.5 py-2.5 text-sm text-white"
                />
                <input
                  type="text"
                  maxLength={200}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Short description"
                  className="sm:col-span-5 rounded-xl bg-[#160530]/90 border border-purple-400/25 px-3.5 py-2.5 text-sm text-white"
                />
                <input
                  type="number"
                  min={10}
                  max={5000}
                  value={newCost}
                  onChange={(e) => setNewCost(Number(e.target.value))}
                  className="sm:col-span-2 rounded-xl bg-[#160530]/90 border border-purple-400/25 px-3 py-2.5 text-sm text-white tabular-nums"
                />
              </div>
              <button
                type="submit"
                disabled={busyId === 'create_custom'}
                className="btn-chaos-orange rounded-xl px-5 py-2.5 text-xs font-bold text-white inline-flex items-center gap-1.5"
              >
                <Plus className="h-4 w-4" />
                Add Room Reward
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {customRewards.map((rw) => (
              <div key={rw.id} className="chaos-card rounded-3xl p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#FFB02E] inline-flex items-center gap-1">
                      <Gift className="h-3.5 w-3.5" />
                      Real-Life Perks
                    </span>
                    <span className="font-mono text-sm font-bold text-[#FFB02E] tabular-nums">{rw.cost} Coins</span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-white mt-1">{rw.title}</h3>
                  <p className="text-xs text-purple-200/80 mt-1">{rw.description}</p>
                </div>

                {rw.status === 'redeemed' ? (
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-purple-400/15">
                    <span className="text-xs font-semibold text-emerald-300">
                      Claimed by {rw.redeemedByName}
                    </span>
                    {isRoomOwner && room && (
                      <button
                        type="button"
                        onClick={() => resetCustomReward(room.id, rw.id)}
                        className="rounded-lg bg-white/10 hover:bg-white/15 px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Restock
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={busyId === rw.id || profile.coins < rw.cost}
                    onClick={() => handleRedeem(rw)}
                    className="btn-chaos-orange w-full rounded-xl py-2.5 text-xs font-bold text-white disabled:opacity-50"
                  >
                    {profile.coins < rw.cost ? `Need ${rw.cost - profile.coins} more Coins` : 'Redeem Reward'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleCatalog.map((item) => {
            const owned = profile.unlockedItems.includes(item.id);
            const equipped = isEquipped(item.id);
            return (
              <div key={item.id} className="chaos-card rounded-3xl p-5 flex flex-col justify-between gap-4">
                {item.category === 'pet_skin' ? (
                  <div className="space-y-3">
                    <PetPortrait
                      petSkin={item.id}
                      petHappiness={100}
                      className="w-full h-44 rounded-2xl border border-purple-300/25"
                    />
                    <div>
                      <div className="text-[11px] font-semibold text-[#FFB02E]">Virtual Pet Model</div>
                      <h3 className="font-display text-lg font-bold text-white">{item.name}</h3>
                      <p className="text-xs text-purple-200/80 mt-0.5">{item.description}</p>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-3.5">
                    <div
                      className="h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 border border-white/20"
                      style={{ backgroundColor: `${item.previewColor}33`, color: item.previewColor }}
                    >
                      <Sparkles className="h-6 w-6" />
                    </div>
                    <div>
                      <div className="text-[11px] font-semibold text-purple-200/70 capitalize">
                        {item.category.replace('_', ' ')}
                      </div>
                      <h3 className="font-display text-base font-bold text-white">{item.name}</h3>
                      <p className="text-xs text-purple-200/80 mt-1">{item.description}</p>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  disabled={busyId === item.id || equipped}
                  onClick={() => handleBuyOrEquip(item.id)}
                  className={`w-full rounded-xl py-2.5 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                    equipped
                      ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 cursor-default'
                      : owned
                      ? 'btn-chaos-purple text-white'
                      : 'btn-chaos-orange text-white'
                  }`}
                >
                  {equipped ? (
                    <>
                      <Check className="h-4 w-4" />
                      Equipped
                    </>
                  ) : owned ? (
                    'Equip Item'
                  ) : (
                    <>
                      <Coins className="h-4 w-4" />
                      Unlock · {item.cost} Coins
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
