import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Plus,
  Camera,
  Check,
  X,
  Trash2,
  Clock,
  ShieldCheck,
  CheckCircle2,
  UserCheck,
} from 'lucide-react';
import {
  DIFFICULTY_REWARDS,
  GAME_MODES,
  QUEST_CATEGORIES,
} from '../data/gameCatalog';
import {
  completeQuestDirect,
  createQuest,
  deleteQuest,
  reviewSubmission,
  submitQuestProof,
  updateQuestAssignment,
} from '../services/gameService';
import type {
  BossBattle,
  PlayerProfile,
  Quest,
  QuestCategory,
  QuestDifficulty,
  QuestModeTag,
  QuestSubmission,
  Room,
  RoomMember,
} from '../types/game';
import { compressProofImage } from '../utils/imageCompress';
import { playLevelUp, playQuestComplete, playVictory } from '../utils/sound';

interface QuestBoardViewProps {
  profile: PlayerProfile;
  room: Room | null;
  members: RoomMember[];
  quests: Quest[];
  submissions: QuestSubmission[];
  activeBoss: BossBattle | null;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function QuestBoardView({
  profile,
  room,
  members,
  quests,
  submissions,
  activeBoss,
  onNotify,
}: QuestBoardViewProps) {
  const [tab, setTab] = useState<'available' | 'mine' | 'approvals' | 'completed'>('available');
  const [showCreate, setShowCreate] = useState(false);

  // Create quest state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<QuestCategory>('Cleaning');
  const [difficulty, setDifficulty] = useState<QuestDifficulty>('medium');
  const [estimatedMinutes, setEstimatedMinutes] = useState(15);
  const [assignedTo, setAssignedTo] = useState('');
  const [modeTag, setModeTag] = useState<QuestModeTag>('boss_battle');
  const [deadline, setDeadline] = useState('Today, 9:00 PM');
  const [creating, setCreating] = useState(false);

  // Photo proof submission state
  const [proofQuest, setProofQuest] = useState<Quest | null>(null);
  const [proofUrl, setProofUrl] = useState('');
  const [proofNote, setProofNote] = useState('');
  const [submittingProof, setSubmittingProof] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!room) {
    return (
      <div className="chaos-card rounded-3xl p-8 text-center">
        <p className="text-sm text-purple-200/80">Join or create a room to manage quests.</p>
      </div>
    );
  }

  const isMultiPlayer = room.memberCount > 1;
  const availableList = quests.filter((q) => q.status === 'available' || q.status === 'rejected');
  const myList = quests.filter(
    (q) =>
      q.status !== 'completed' &&
      (q.assignedTo === profile.uid || q.status === 'assigned' || q.status === 'accepted'),
  );
  const completedList = quests.filter((q) => q.status === 'completed');

  const handleCreateQuest = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    try {
      const targetMember = members.find((m) => m.uid === assignedTo);
      await createQuest(room.id, profile, {
        title: title.trim(),
        description: description.trim() || 'Complete this mission for the squad!',
        category,
        difficulty,
        estimatedMinutes,
        assignedTo: targetMember ? targetMember.uid : '',
        assignedToName: targetMember ? targetMember.username : '',
        modeTag,
        deadline,
      });
      setTitle('');
      setDescription('');
      setAssignedTo('');
      setShowCreate(false);
      onNotify('Quest added to the board!', 'success');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Failed to create quest.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressProofImage(file);
      setProofUrl(compressed);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not process image.', 'error');
    }
  };

  const handleSubmitProof = async (e: FormEvent) => {
    e.preventDefault();
    if (!proofQuest) return;
    setSubmittingProof(true);
    try {
      // In solo room mode or quick self-verify, complete directly if user has no proof requirement; otherwise submit for peer review
      if (!isMultiPlayer && !proofUrl) {
        const res = await completeQuestDirect(room.id, proofQuest, profile, activeBoss);
        if (res.bossDefeated) playVictory();
        else if (res.leveledUp) playLevelUp();
        else playQuestComplete();
        onNotify(`Quest verified! +${res.xpEarned} XP · +${res.coinsEarned} Coins`, 'success');
      } else {
        await submitQuestProof(room.id, proofQuest, profile, proofUrl, proofNote || 'Quest completed!');
        playQuestComplete();
        onNotify(
          isMultiPlayer
            ? 'Proof submitted! Awaiting teammate approval.'
            : 'Proof submitted! Head to Approvals to verify.',
          'success',
        );
      }
      setProofQuest(null);
      setProofUrl('');
      setProofNote('');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Submission failed.', 'error');
    } finally {
      setSubmittingProof(false);
    }
  };

  const handleQuickComplete = async (quest: Quest) => {
    if (isMultiPlayer) {
      setProofQuest(quest);
      return;
    }
    setBusyId(quest.id);
    try {
      const res = await completeQuestDirect(room.id, quest, profile, activeBoss);
      if (res.bossDefeated) playVictory();
      else if (res.leveledUp) playLevelUp();
      else playQuestComplete();
      onNotify(`Completed "${quest.title}"! +${res.xpEarned} XP · +${res.coinsEarned} Coins`, 'success');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not complete quest.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleReview = async (sub: QuestSubmission, decision: 'approved' | 'rejected') => {
    setBusyId(sub.id);
    try {
      const res = await reviewSubmission(room.id, sub, profile, decision, activeBoss);
      if (decision === 'approved') {
        if (res.bossDefeated) playVictory();
        else playQuestComplete();
        onNotify(`Approved ${sub.username}'s quest! (+${res.xpAwarded} XP awarded)`, 'success');
      } else {
        onNotify('Returned quest for a retry.', 'success');
      }
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Review failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const shownQuests =
    tab === 'available' ? availableList : tab === 'mine' ? myList : tab === 'completed' ? completedList : [];

  return (
    <div className="space-y-6">
      {/* Header + Create CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Quest Board</h1>
          <p className="text-xs sm:text-sm text-purple-200/75 mt-1">
            Claim chores, assign friends, upload photo proof, and earn once-only verified rewards.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="btn-chaos-orange rounded-2xl px-5 py-3 text-sm font-bold text-white inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          New Quest
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2 p-1.5 rounded-2xl bg-[#160530]/90 border border-purple-400/20">
        {[
          { id: 'available', label: `Available (${availableList.length})` },
          { id: 'mine', label: `Assigned & Active (${myList.length})` },
          { id: 'approvals', label: `Approvals (${submissions.length})` },
          { id: 'completed', label: `Completed (${completedList.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`flex-1 min-w-[120px] rounded-xl py-2 px-3 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
              tab === t.id ? 'bg-[#8B35FF] text-white shadow' : 'text-purple-200 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Approvals Tab */}
      {tab === 'approvals' ? (
        submissions.length === 0 ? (
          <div className="chaos-card rounded-3xl p-8 text-center text-sm text-purple-200/75">
            No pending photo proof submissions right now.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {submissions.map((sub) => {
              const canApprove = sub.userId !== profile.uid || (!isMultiPlayer && room.ownerId === profile.uid);
              return (
                <div key={sub.id} className="chaos-card rounded-3xl p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-display font-bold text-lg text-white">{sub.questTitle}</div>
                      <div className="text-xs text-purple-200/75">
                        Submitted by <span className="font-semibold text-[#FFB02E]">{sub.username}</span>
                      </div>
                    </div>
                  </div>

                  {sub.proofUrl ? (
                    <img
                      src={sub.proofUrl}
                      alt={`Proof for ${sub.questTitle}`}
                      className="w-full h-48 object-cover rounded-2xl border border-purple-400/20"
                    />
                  ) : null}

                  <p className="text-xs text-purple-100/85 bg-[#160530]/75 rounded-xl p-3">{sub.note}</p>

                  {canApprove ? (
                    <div className="flex gap-3">
                      <button
                        type="button"
                        disabled={busyId === sub.id}
                        onClick={() => handleReview(sub, 'rejected')}
                        className="flex-1 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/35 py-2.5 text-xs font-bold text-rose-200 inline-flex items-center justify-center gap-1.5"
                      >
                        <X className="h-4 w-4" />
                        Retry
                      </button>
                      <button
                        type="button"
                        disabled={busyId === sub.id}
                        onClick={() => handleReview(sub, 'approved')}
                        className="btn-chaos-orange flex-1 rounded-xl py-2.5 text-xs font-bold text-white inline-flex items-center justify-center gap-1.5"
                      >
                        <Check className="h-4 w-4" />
                        Approve &amp; Reward
                      </button>
                    </div>
                  ) : (
                    <div className="text-xs text-purple-200/70 text-center py-2 bg-white/5 rounded-xl">
                      Waiting for a teammate to review your submission
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : shownQuests.length === 0 ? (
        <div className="chaos-card rounded-3xl p-8 text-center text-sm text-purple-200/75">
          No quests in this view yet. Create one to start earning XP!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {shownQuests.map((quest) => {
            const diff = DIFFICULTY_REWARDS[quest.difficulty];
            const isAssignedToMe = quest.assignedTo === profile.uid;
            const canDelete =
              quest.status !== 'completed' && (quest.createdBy === profile.uid || room.ownerId === profile.uid);

            return (
              <div key={quest.id} className="chaos-card rounded-3xl p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold" style={{ color: diff.color }}>
                        {diff.label} · {quest.category}
                      </div>
                      <h3 className="font-display text-lg font-bold text-white mt-0.5">{quest.title}</h3>
                    </div>
                    {canDelete && (
                      <button
                        type="button"
                        aria-label="Delete quest"
                        onClick={() => deleteQuest(room.id, quest.id)}
                        className="h-8 w-8 rounded-lg bg-white/5 hover:bg-rose-500/20 text-purple-200/70 hover:text-rose-200 flex items-center justify-center shrink-0"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  <p className="text-xs text-purple-200/80 leading-relaxed">{quest.description}</p>

                  <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-purple-200/75 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {quest.estimatedMinutes}m · {quest.deadline}
                    </span>
                    <span className="font-bold text-[#FFB02E]">
                      +{quest.xpReward} XP · +{quest.coinReward} Coins
                    </span>
                  </div>

                  {quest.assignedToName && (
                    <div className="text-xs text-purple-100/80 inline-flex items-center gap-1.5">
                      <UserCheck className="h-3.5 w-3.5 text-emerald-400" />
                      Assigned to {quest.assignedToName}
                    </div>
                  )}
                </div>

                {/* Quest Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-purple-400/15">
                  {quest.status === 'completed' ? (
                    <div className="w-full py-2 text-center text-xs font-bold text-emerald-300 inline-flex items-center justify-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4" />
                      Verified &amp; Rewarded
                    </div>
                  ) : quest.status === 'pending_review' ? (
                    <button
                      type="button"
                      onClick={() => setTab('approvals')}
                      className="w-full rounded-xl bg-[#8B35FF]/25 border border-[#8B35FF]/50 py-2.5 text-xs font-bold text-purple-100"
                    >
                      Pending Peer Approval
                    </button>
                  ) : (
                    <>
                      {quest.status === 'assigned' && isAssignedToMe && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              updateQuestAssignment(room.id, quest.id, 'accepted', profile.uid, profile.username)
                            }
                            className="btn-chaos-purple flex-1 rounded-xl py-2.5 text-xs font-bold text-white"
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            onClick={() => updateQuestAssignment(room.id, quest.id, 'available', '', '')}
                            className="rounded-xl bg-white/10 hover:bg-white/15 px-3.5 py-2.5 text-xs font-semibold"
                          >
                            Decline
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => setProofQuest(quest)}
                        className="rounded-xl bg-white/10 hover:bg-white/15 px-3.5 py-2.5 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        Upload Proof
                      </button>

                      <button
                        type="button"
                        disabled={busyId === quest.id}
                        onClick={() => handleQuickComplete(quest)}
                        className="btn-chaos-orange flex-1 rounded-xl py-2.5 px-3 text-xs font-bold text-white inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        {isMultiPlayer ? 'Submit Completion' : 'Complete Quest'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Quest Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="chaos-card w-full max-w-lg rounded-3xl p-6 space-y-4 my-8">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold">Create Custom Quest</h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="text-xs text-purple-200 hover:text-white px-2.5 py-1 rounded-lg bg-white/5"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleCreateQuest} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-purple-200 mb-1">Quest Title</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Defeat the Kitchen Sink"
                  className="w-full rounded-xl bg-[#160530]/90 border border-purple-400/25 px-3.5 py-2.5 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-purple-200 mb-1">Description</label>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe what needs to be done..."
                  className="w-full rounded-xl bg-[#160530]/90 border border-purple-400/25 px-3.5 py-2 text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-purple-200 mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as QuestCategory)}
                    className="w-full rounded-xl bg-[#160530]/90 border border-purple-400/25 px-3 py-2.5 text-xs text-white"
                  >
                    {QUEST_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-purple-200 mb-1">Difficulty</label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as QuestDifficulty)}
                    className="w-full rounded-xl bg-[#160530]/90 border border-purple-400/25 px-3 py-2.5 text-xs text-white"
                  >
                    {Object.entries(DIFFICULTY_REWARDS).map(([key, val]) => (
                      <option key={key} value={key}>
                        {val.label} ({val.xp} XP · {val.coins} Coins)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-purple-200 mb-1">Assign To</label>
                  <select
                    value={assignedTo}
                    onChange={(e) => setAssignedTo(e.target.value)}
                    className="w-full rounded-xl bg-[#160530]/90 border border-purple-400/25 px-3 py-2.5 text-xs text-white"
                  >
                    <option value="">Open for Anyone</option>
                    {members.map((m) => (
                      <option key={m.uid} value={m.uid}>
                        {m.username}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-purple-200 mb-1">Mode Tag</label>
                  <select
                    value={modeTag}
                    onChange={(e) => setModeTag(e.target.value as QuestModeTag)}
                    className="w-full rounded-xl bg-[#160530]/90 border border-purple-400/25 px-3 py-2.5 text-xs text-white"
                  >
                    <option value="daily">Daily Quest</option>
                    {GAME_MODES.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-purple-200 mb-1">Est. Time (mins)</label>
                  <input
                    type="number"
                    min={1}
                    max={480}
                    value={estimatedMinutes}
                    onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
                    className="w-full rounded-xl bg-[#160530]/90 border border-purple-400/25 px-3 py-2 text-sm text-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-purple-200 mb-1">Deadline</label>
                  <input
                    type="text"
                    maxLength={40}
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full rounded-xl bg-[#160530]/90 border border-purple-400/25 px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={creating}
                className="btn-chaos-orange w-full rounded-2xl py-3 text-sm font-bold text-white disabled:opacity-50"
              >
                {creating ? 'Posting Quest...' : 'Post Quest to Board'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Upload Photo Proof Modal */}
      {proofQuest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="chaos-card w-full max-w-md rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold">Submit Quest Proof</h2>
              <button
                type="button"
                onClick={() => {
                  setProofQuest(null);
                  setProofUrl('');
                }}
                className="text-xs text-purple-200 hover:text-white px-2.5 py-1 rounded-lg bg-white/5"
              >
                Close
              </button>
            </div>

            <div className="chaos-card-subtle rounded-2xl p-3 text-xs">
              <div className="font-bold text-white">{proofQuest.title}</div>
              <div className="text-[#FFB02E] mt-0.5">
                +{proofQuest.xpReward} XP · +{proofQuest.coinReward} Coins
              </div>
            </div>

            <form onSubmit={handleSubmitProof} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-purple-200 mb-1.5">
                  Photo Proof (Optional or Recommended for Peer Approval)
                </label>
                <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-purple-400/35 bg-[#160530]/60 p-4 cursor-pointer hover:border-[#FF8A24] transition-colors">
                  {proofUrl ? (
                    <img src={proofUrl} alt="Proof preview" className="h-40 w-full object-cover rounded-xl" />
                  ) : (
                    <>
                      <Camera className="h-7 w-7 text-[#FF8A24] mb-1.5" />
                      <span className="text-xs text-purple-200">Tap to upload a verification photo</span>
                    </>
                  )}
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-purple-200 mb-1">Victory Note</label>
                <input
                  type="text"
                  maxLength={300}
                  value={proofNote}
                  onChange={(e) => setProofNote(e.target.value)}
                  placeholder="All spotless and folded!"
                  className="w-full rounded-xl bg-[#160530]/90 border border-purple-400/25 px-3.5 py-2.5 text-sm text-white"
                />
              </div>

              <button
                type="submit"
                disabled={submittingProof}
                className="btn-chaos-orange w-full rounded-2xl py-3 text-sm font-bold text-white disabled:opacity-50"
              >
                {submittingProof ? 'Submitting...' : isMultiPlayer ? 'Send for Teammate Approval' : 'Complete & Claim'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
