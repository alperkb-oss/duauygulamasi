import { useEffect, useState } from 'react';
import { Plus, Trash2, BookPlus, X, Check, ChevronDown, BookOpen, AlertCircle, RefreshCw, Pause, Play, Pencil } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { ReadingPlan, PlanDetailWithPrayer, Prayer } from '@/lib/supabase';
import { ConfirmDialog } from './ConfirmDialog';
import { AuthModal } from './AuthModal';
import { useAuth, isAuthenticated } from '@/lib/auth';
import { useI18n, localeTag } from '@/lib/i18n';
import type { TranslationKey } from '@/lib/translations';
import { toLocalDateString } from '@/lib/planProgress';
import { fetchSurahList } from '@/lib/quranService';
import {
  buildPlanViews,
  deleteQuranPlan,
  fetchQuranPlans,
  recordQuranProgress,
  refetchPlan,
  updateQuranPlan,
  type QuranPlanView,
} from '@/lib/quranPlanService';
import { QuranPlanCreateModal } from './QuranPlanCreateModal';
import { QuranPlanReader } from './QuranPlanReader';

export function Plans() {
  const { t } = useI18n();
  const { authState } = useAuth();
  const [category, setCategory] = useState<'prayer' | 'quran'>('prayer');
  const [plans, setPlans] = useState<ReadingPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [newPlanName, setNewPlanName] = useState('');
  const [expandedPlanId, setExpandedPlanId] = useState<string | null>(null);
  const [planDetailsMap, setPlanDetailsMap] = useState<Record<string, PlanDetailWithPrayer[]>>({});
  const [allPrayers, setAllPrayers] = useState<Prayer[]>([]);
  const [showAddPrayer, setShowAddPrayer] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'plan' | 'prayer'; id: string; planId?: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState<TranslationKey | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [quranViews, setQuranViews] = useState<QuranPlanView[]>([]);
  const [quranLoading, setQuranLoading] = useState(false);
  const [quranLoadError, setQuranLoadError] = useState(false);
  const [showQuranCreate, setShowQuranCreate] = useState(false);
  const [readingPlan, setReadingPlan] = useState<import('@/lib/supabase').QuranReadingPlanRow | null>(null);
  const [editingQuranPlan, setEditingQuranPlan] = useState<QuranPlanView | null>(null);
  const [editName, setEditName] = useState('');
  const [editEndDate, setEditEndDate] = useState('');
  const [editTarget, setEditTarget] = useState('1');
  const [editSurahNumber, setEditSurahNumber] = useState(1);
  const [editStartAyah, setEditStartAyah] = useState(1);
  const [editSurahList, setEditSurahList] = useState<import('@/lib/supabase').QuranSurah[]>([]);
  const [editError, setEditError] = useState<TranslationKey | null>(null);
  const [quranDeleteTarget, setQuranDeleteTarget] = useState<QuranPlanView | null>(null);

  const isAuthed = isAuthenticated(authState);

  useEffect(() => {
    if (authState.status === 'loading') return;
    if (!isAuthed) {
      setPlans([]);
      setPlanDetailsMap({});
      setAllPrayers([]);
      setQuranViews([]);
      setLoading(false);
      setLoadError(false);
      return;
    }
    setLoadError(false);
    loadPlans();
    loadPrayers();
  }, [authState.status, isAuthed]);

  useEffect(() => {
    if (isAuthed) loadSurahMeta().catch(() => undefined);
  }, [isAuthed]);

  const loadQuranPlans = async () => {
    setQuranLoading(true);
    setQuranLoadError(false);
    const result = await fetchQuranPlans();
    if (!result) {
      setQuranLoadError(true);
      setQuranLoading(false);
      return;
    }
    setQuranViews(buildPlanViews(result.plans, result.progress));
    setQuranLoading(false);
  };

  useEffect(() => {
    if (isAuthed && category === 'quran' && quranViews.length === 0 && !quranLoading && !quranLoadError) {
      loadQuranPlans();
    }
  }, [isAuthed, category, quranViews.length, quranLoading, quranLoadError]);

  const loadPlans = async () => {
    setLoading(true);
    setLoadError(false);
    const { data, error } = await supabase
      .from('reading_plans')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      setLoadError(true);
      setLoading(false);
      return;
    }

    if (data) {
      setPlans(data as ReadingPlan[]);
      const detailsMap: Record<string, PlanDetailWithPrayer[]> = {};
      for (const plan of data) {
        const { data: details, error: detailsErr } = await supabase
          .from('plan_details')
          .select('*, prayers(*)')
          .eq('plan_id', plan.id)
          .order('sequence_order', { ascending: true });
        if (detailsErr) {
          setLoadError(true);
          setLoading(false);
          return;
        }
        detailsMap[plan.id] = (details || []) as PlanDetailWithPrayer[];
      }
      setPlanDetailsMap(detailsMap);
    }
    setLoading(false);
  };

  const loadPrayers = async () => {
    const { data } = await supabase
      .from('prayers')
      .select('*')
      .order('priority_score', { ascending: true });
    if (data) setAllPrayers(data as Prayer[]);
  };

  const handleCreatePlan = async () => {
    if (!newPlanName.trim()) return;
    if (!isAuthed || !authState.user) return;
    setErrorMsg(null);
    const { data, error } = await supabase
      .from('reading_plans')
      .insert({
        plan_name: newPlanName.trim(),
        is_active: plans.length === 0,
        user_id: authState.user.id,
        start_date: toLocalDateString(new Date()),
      })
      .select()
      .single();

    if (error || !data) {
      setErrorMsg('plans.errorCreate');
      return;
    }
    setNewPlanName('');
    setShowCreate(false);
    await loadPlans();
  };

  const handleToggleActive = async (plan: ReadingPlan) => {
    if (plan.is_active) return;
    setErrorMsg(null);
    const { error: err1 } = await supabase.from('reading_plans').update({ is_active: false }).neq('id', plan.id);
    const { error: err2 } = await supabase.from('reading_plans').update({ is_active: true }).eq('id', plan.id);
    if (err1 || err2) {
      setErrorMsg('plans.errorToggle');
      return;
    }
    await loadPlans();
  };

  const handleAddPrayer = async (planId: string, prayer: Prayer) => {
    const existing = planDetailsMap[planId] || [];
    const maxSeq = existing.length > 0 ? Math.max(...existing.map((d) => d.sequence_order)) : 0;
    setErrorMsg(null);

    const { data: detail, error: detailErr } = await supabase
      .from('plan_details')
      .insert({
        plan_id: planId,
        prayer_id: prayer.id,
        target_days: 7,
        target_count_morning: 100,
        target_count_evening: 100,
        sequence_order: maxSeq + 1,
      })
      .select()
      .single();

    if (detailErr || !detail) {
      setErrorMsg('plans.errorAddPrayer');
      return;
    }

    setShowAddPrayer(null);
    await loadPlans();
  };

  const handleRemovePrayer = async (planDetailId: string) => {
    setErrorMsg(null);
    const { error } = await supabase.from('plan_details').delete().eq('id', planDetailId);
    if (error) {
      setErrorMsg('plans.errorRemovePrayer');
      return;
    }
    setDeleteTarget(null);
    await loadPlans();
  };

  const handleDeletePlan = async (planId: string) => {
    setErrorMsg(null);
    const { error } = await supabase.from('reading_plans').delete().eq('id', planId);
    if (error) {
      setErrorMsg('plans.errorDelete');
      return;
    }
    setDeleteTarget(null);
    await loadPlans();
  };

  const refreshQuranPlan = async (planId: string) => {
    const fresh = await refetchPlan(planId);
    if (!fresh) return;
    setQuranViews((prev) => {
      const others = prev.filter((v) => v.plan.id !== planId);
      const rebuilt = buildPlanViews([fresh.plan], fresh.progress);
      return [rebuilt[0], ...others].sort((a, b) => (a.plan.created_at < b.plan.created_at ? 1 : -1));
    });
  };

  const handleQuranPauseResume = async (view: QuranPlanView) => {
    setQuranViews((prev) => prev.map((v) => (v.plan.id === view.plan.id ? { ...v, plan: { ...v.plan, status: v.plan.status === 'paused' ? 'active' : 'paused' } } : v)));
    const outcome = await recordQuranProgress(view.plan.id, view.plan.revision, view.plan.status === 'paused' ? 'resume' : 'pause');
    if (!outcome.ok) {
      await refreshQuranPlan(view.plan.id);
      return;
    }
    await refreshQuranPlan(view.plan.id);
  };

  const handleQuranDelete = async (view: QuranPlanView) => {
    const ok = await deleteQuranPlan(view.plan.id);
    if (!ok) return;
    setQuranDeleteTarget(null);
    setQuranViews((prev) => prev.filter((v) => v.plan.id !== view.plan.id));
  };

  const handleQuranRename = async () => {
    if (!editingQuranPlan || !editName.trim()) return;
    const p = editingQuranPlan.plan;
    const patch: Record<string, string | number | null> = { plan_name: editName.trim() };
    if (editEndDate && editEndDate !== p.end_date) patch.end_date = editEndDate;
    if (quranCanEditDefinition(editingQuranPlan)) {
      const target = parseInt(editTarget, 10);
      if (!Number.isFinite(target) || target < 1 || target > 6236) {
        setEditError('quranPlans.error.invalidTarget');
        return;
      }
      const vCount = editSurahList.find((s) => s.surah_number === editSurahNumber)?.verse_count ?? 7;
      if (editStartAyah < 1 || editStartAyah > vCount) {
        setEditError('quranPlans.error.invalidRange');
        return;
      }
      setEditError(null);
      if (target !== (p.daily_ayah_target ?? 1)) patch.daily_ayah_target = target;
      if (editSurahNumber !== (p.surah_number ?? 1)) {
        patch.surah_number = editSurahNumber;
        patch.start_ayah = editStartAyah;
      } else if (editStartAyah !== (p.start_ayah ?? 1)) {
        patch.start_ayah = editStartAyah;
      }
    } else {
      setEditError(null);
    }
    const updated = await updateQuranPlan(p.id, patch);
    if (!updated) return;
    setEditingQuranPlan(null);
    await refreshQuranPlan(updated.id);
  };

  const openQuranEdit = (view: QuranPlanView) => {
    setEditingQuranPlan(view);
    setEditName(view.plan.plan_name);
    setEditEndDate(view.plan.end_date ?? '');
    setEditError(null);
    if (quranCanEditDefinition(view)) {
      setEditTarget(String(view.plan.daily_ayah_target ?? 1));
      setEditSurahNumber(view.plan.surah_number ?? 1);
      setEditStartAyah(view.plan.start_ayah ?? 1);
      loadSurahMeta().then(setEditSurahList).catch(() => undefined);
    }
  };

  if (loading || authState.status === 'loading') {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-2 border-gold-400/30 border-t-gold-400 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="px-4 pt-6 pb-24 space-y-4 animate-fade-in">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-display font-bold text-gold-100">{t('plans.title')}</h1>
        {isAuthed && (
          <button
            onClick={() => (category === 'quran' ? setShowQuranCreate(true) : setShowCreate(true))}
            className="w-10 h-10 rounded-full bg-gold-400 text-midnight-950 flex items-center justify-center active:scale-90 transition-transform"
          >
            <Plus className="w-5 h-5" strokeWidth={2.5} />
          </button>
        )}
      </div>

      {isAuthed && (
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => setCategory('prayer')}
            className={`rounded-xl px-3 py-2.5 text-sm font-medium border transition-colors ${
              category === 'prayer'
                ? 'bg-gold-400/15 border-gold-400/50 text-gold-100'
                : 'bg-midnight-800/60 border-midnight-700/50 text-midnight-300'
            }`}
          >
            {t('quranPlans.categoryPrayer')}
          </button>
          <button
            onClick={() => setCategory('quran')}
            className={`rounded-xl px-3 py-2.5 text-sm font-medium border transition-colors ${
              category === 'quran'
                ? 'bg-gold-400/15 border-gold-400/50 text-gold-100'
                : 'bg-midnight-800/60 border-midnight-700/50 text-midnight-300'
            }`}
          >
            {t('quranPlans.categoryQuran')}
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="glass-card p-4 flex items-start gap-3 border-red-200">
          <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
          <p className="text-xs text-red-700 leading-relaxed">{t(errorMsg)}</p>
        </div>
      )}

      {!isAuthed ? (
        <div className="flex flex-col items-center justify-center min-h-[50vh] text-center px-6 space-y-4">
          <div className="w-16 h-16 rounded-full bg-gold-400/10 flex items-center justify-center border border-gold-400/20">
            <BookOpen className="w-8 h-8 text-gold-400" />
          </div>
          <div>
            <h2 className="text-lg font-display font-bold text-gold-100 mb-2">
              {t('auth.guestPlansTitle')}
            </h2>
            <p className="text-sm text-midnight-400 leading-relaxed">
              {t('auth.guestPlansDesc')}
            </p>
          </div>
          <button
            onClick={() => setShowAuthModal(true)}
            className="btn-primary flex items-center gap-2"
          >
            {t('auth.createAccount')}
          </button>
        </div>
      ) : category === 'quran' ? (
        quranLoading ? (
          <div className="flex items-center justify-center min-h-[40vh]">
            <div className="w-8 h-8 border-2 border-gold-400/30 border-t-gold-400 rounded-full animate-spin" />
          </div>
        ) : quranLoadError ? (
          <div className="flex flex-col items-center justify-center min-h-[50vh] text-center space-y-4">
            <p className="text-sm text-midnight-400">{t('plans.errorLoadPlans')}</p>
            <button onClick={loadQuranPlans} className="btn-primary flex items-center gap-2">
              <RefreshCw className="w-4 h-4" /> {t('home.retry')}
            </button>
          </div>
        ) : quranViews.length === 0 ? (
          <div className="flex flex-col items-center justify-center min-h-[40vh] text-center">
            <p className="text-sm text-midnight-400 mb-4">{t('quranPlans.noQuranPlans')}</p>
            <button onClick={() => setShowQuranCreate(true)} className="btn-primary flex items-center gap-2">
              <Plus className="w-4 h-4" /> {t('quranPlans.createTitle')}
            </button>
          </div>
        ) : (
          quranViews.map((view) => (
            <QuranPlanCard
              key={view.plan.id}
              view={view}
              onRead={() => setReadingPlan(view.plan)}
              onEdit={() => openQuranEdit(view)}
              onPauseResume={() => handleQuranPauseResume(view)}
              onDelete={() => setQuranDeleteTarget(view)}
            />
          ))
        )
      ) : loadError ? (
        <div className="flex flex-col items-center justify-center min-h-[50vh] text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center border border-red-200">
            <AlertCircle className="w-7 h-7 text-red-700" />
          </div>
          <p className="text-sm text-midnight-400">{t('plans.errorLoadPlans')}</p>
          <button onClick={() => loadPlans()} className="btn-primary flex items-center gap-2">
            <RefreshCw className="w-4 h-4" />
            {t('home.retry')}
          </button>
        </div>
      ) : plans.length === 0 ? (
        <div className="flex flex-col items-center justify-center min-h-[50vh] text-center">
          <p className="text-sm text-midnight-400 mb-4">{t('plans.noPlans')}</p>
          <button onClick={() => setShowCreate(true)} className="btn-primary flex items-center gap-2">
            <Plus className="w-4 h-4" /> {t('plans.newPlan')}
          </button>
        </div>
      ) : (
        plans.map((plan) => {
          const details = planDetailsMap[plan.id] || [];
          const isExpanded = expandedPlanId === plan.id;

          return (
            <div key={plan.id} className="glass-card overflow-hidden">
              <button
                onClick={() => setExpandedPlanId(isExpanded ? null : plan.id)}
                className="w-full flex items-center justify-between p-4 text-start"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-2 h-2 rounded-full ${plan.is_active ? 'bg-emerald2-400' : 'bg-midnight-600'}`}
                  />
                  <div>
                    <h3 className="text-base font-display font-bold text-gold-100">{plan.plan_name}</h3>
                    <p className="text-xs text-midnight-400">
                      {details.length} {t('plans.prayers')} · {plan.is_active ? t('plans.active') : t('plans.passive')}
                    </p>
                  </div>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-midnight-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                />
              </button>

              {isExpanded && (
                <div className="px-4 pb-4 space-y-2 animate-slide-up">
                  {!plan.is_active && (
                    <button
                      onClick={() => handleToggleActive(plan)}
                      className="w-full text-sm text-gold-400 py-2 rounded-lg bg-gold-400/5 border border-gold-400/20 hover:bg-gold-400/10 transition-colors"
                    >
                      {t('plans.makeActive')}
                    </button>
                  )}

                  {details.map((detail) => (
                    <div
                      key={detail.id}
                      className="flex items-center gap-3 bg-midnight-700/30 rounded-xl p-3"
                    >
                      <div className="w-7 h-7 rounded-full bg-midnight-800 flex items-center justify-center text-xs font-bold text-gold-400 shrink-0">
                        {detail.sequence_order}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="text-sm font-medium text-midnight-100 truncate">
                          {detail.prayers.name}
                        </h4>
                        <p className="text-xs text-midnight-400">
                          {detail.target_days} {t('plans.days')} · S:{detail.target_count_morning} · A:{detail.target_count_evening}
                        </p>
                      </div>
                      <button
                        onClick={() => setDeleteTarget({ type: 'prayer', id: detail.id, planId: plan.id })}
                        className="w-8 h-8 rounded-lg bg-red-50 flex items-center justify-center text-red-700 hover:bg-red-100 transition-colors shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}

                  <button
                    onClick={() => setShowAddPrayer(plan.id)}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-dashed border-midnight-600 text-midnight-400 hover:border-gold-400/40 hover:text-gold-400 transition-colors text-sm"
                  >
                    <BookPlus className="w-4 h-4" />
                    {t('plans.addPrayer')}
                  </button>

                  <button
                    onClick={() => setDeleteTarget({ type: 'plan', id: plan.id })}
                    className="w-full flex items-center justify-center gap-2 py-2 text-red-700/80 hover:text-red-800 text-xs transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {t('plans.deletePlan')}
                  </button>
                </div>
              )}
            </div>
          );
        })
      )}

      {showCreate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-natural-ink/20 backdrop-blur-sm animate-fade-in"
          onClick={() => setShowCreate(false)}
        >
          <div
            className="glass-card max-w-sm w-full p-6 animate-scale-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-display font-bold text-gold-100">{t('plans.createPlan')}</h3>
              <button onClick={() => setShowCreate(false)} className="text-midnight-400 hover:text-midnight-200">
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              value={newPlanName}
              onChange={(e) => setNewPlanName(e.target.value)}
              placeholder={t('plans.planNamePlaceholder')}
              className="w-full bg-midnight-900/60 border border-midnight-700 rounded-xl px-4 py-3 text-midnight-100 placeholder-midnight-500 focus:outline-none focus:border-gold-400/50 transition-colors"
              autoFocus
              onKeyDown={(e) => e.key === 'Enter' && handleCreatePlan()}
            />
            <button
              onClick={handleCreatePlan}
              disabled={!newPlanName.trim()}
              className="btn-primary w-full mt-4 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {t('plans.create')}
            </button>
          </div>
        </div>
      )}

      {showAddPrayer && (
        <AddPrayerModal
          planId={showAddPrayer}
          prayers={allPrayers}
          existingPrayerIds={(planDetailsMap[showAddPrayer] || []).map((d) => d.prayer_id)}
          onAdd={(prayer) => handleAddPrayer(showAddPrayer, prayer)}
          onClose={() => setShowAddPrayer(null)}
        />
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title={t('counter.confirmTitle')}
        message={
          deleteTarget?.type === 'plan'
            ? t('plans.confirmDeletePlan')
            : t('plans.confirmDeletePrayer')
        }
        confirmText={t('common.yes')}
        cancelText={t('common.cancel')}
        onConfirm={() => {
          if (deleteTarget?.type === 'plan') handleDeletePlan(deleteTarget.id);
          else if (deleteTarget?.type === 'prayer') handleRemovePrayer(deleteTarget.id);
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={quranDeleteTarget !== null}
        title={t('counter.confirmTitle')}
        message={t('quranPlans.confirmDelete')}
        confirmText={t('common.yes')}
        cancelText={t('common.cancel')}
        onConfirm={() => quranDeleteTarget && handleQuranDelete(quranDeleteTarget)}
        onCancel={() => setQuranDeleteTarget(null)}
      />

      {showQuranCreate && (
        <QuranPlanCreateModal
          onClose={() => setShowQuranCreate(false)}
          onCreated={(plan) => {
            setShowQuranCreate(false);
            loadQuranPlans();
          }}
        />
      )}

      {editingQuranPlan && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-natural-ink/20 backdrop-blur-sm animate-fade-in"
          onClick={() => setEditingQuranPlan(null)}
        >
          <div
            className="glass-card max-w-sm w-full p-6 animate-scale-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-display font-bold text-gold-100">{t('quranPlans.editTitle')}</h3>
              <button onClick={() => setEditingQuranPlan(null)} className="text-midnight-400 hover:text-midnight-200">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-midnight-300 block mb-1">{t('quranPlans.planName')}</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  maxLength={150}
                  className="w-full bg-midnight-900/60 border border-midnight-700 rounded-xl px-3 py-2.5 text-sm text-midnight-100 focus:outline-none focus:border-gold-400/50"
                />
              </div>
              {editingQuranPlan.plan.end_date && (
                <div>
                  <label className="text-xs font-medium text-midnight-300 block mb-1">{t('quranPlans.endDateShort')}</label>
                  <input
                    type="date"
                    value={editEndDate}
                    min={editingQuranPlan.plan.end_date}
                    onChange={(e) => setEditEndDate(e.target.value)}
                    className="w-full bg-midnight-900/60 border border-midnight-700 rounded-xl px-3 py-2.5 text-sm text-midnight-100 focus:outline-none focus:border-gold-400/50"
                  />
                  <p className="text-[10px] text-midnight-500 mt-1">{t('quranPlans.endDateExtendOnly')}</p>
                </div>
              )}
              {quranCanEditDefinition(editingQuranPlan) && (
                <>
                  <div>
                    <label className="text-xs font-medium text-midnight-300 block mb-1">{t('quranPlans.startSurah')}</label>
                    <select
                      value={editSurahNumber}
                      onChange={(e) => {
                        const n = Number(e.target.value);
                        setEditSurahNumber(n);
                        const vc = editSurahList.find((s) => s.surah_number === n)?.verse_count ?? 7;
                        setEditStartAyah((a) => Math.min(a, vc));
                      }}
                      className="w-full bg-midnight-900/60 border border-midnight-700 rounded-xl px-3 py-2.5 text-sm text-midnight-100 focus:outline-none focus:border-gold-400/50"
                    >
                      {editSurahList.map((s) => (
                        <option key={s.surah_number} value={s.surah_number}>
                          {s.surah_number}. {s.name_latin} — {s.name_ar} ({s.verse_count})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-midnight-300 block mb-1">{t('quranPlans.startAyah')}</label>
                    <select
                      value={editStartAyah}
                      onChange={(e) => setEditStartAyah(Number(e.target.value))}
                      className="w-full bg-midnight-900/60 border border-midnight-700 rounded-xl px-3 py-2.5 text-sm text-midnight-100 focus:outline-none focus:border-gold-400/50"
                    >
                      {Array.from(
                        { length: editSurahList.find((s) => s.surah_number === editSurahNumber)?.verse_count ?? 7 },
                        (_, i) => i + 1
                      ).map((a) => (
                        <option key={a} value={a}>{a}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-midnight-300 block mb-1">{t('quranPlans.dailyTarget')}</label>
                    <input
                      type="number"
                      min={1}
                      max={6236}
                      value={editTarget}
                      onChange={(e) => setEditTarget(e.target.value)}
                      className="w-full bg-midnight-900/60 border border-midnight-700 rounded-xl px-3 py-2.5 text-sm text-midnight-100 focus:outline-none focus:border-gold-400/50"
                    />
                  </div>
                </>
              )}
              {editError && <p className="text-xs text-red-400">{t(editError)}</p>}
              <p className="text-[10px] text-midnight-500 leading-relaxed">{t('quranPlans.editProtectedNote')}</p>
            </div>
            <button
              onClick={handleQuranRename}
              disabled={!editName.trim() || !!editError}
              className="btn-primary w-full mt-4 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {t('common.confirm')}
            </button>
          </div>
        </div>
      )}

      {readingPlan && (
        <QuranPlanReader
          plan={readingPlan}
          progressRows={[]}
          onClose={() => {
            setReadingPlan(null);
            loadQuranPlans();
          }}
          onPlanStateRefreshed={(plan, progress) => {
            const rebuilt = buildPlanViews([plan], progress);
            setQuranViews((prev) => prev.map((v) => (v.plan.id === plan.id ? rebuilt[0] : v)));
          }}
          onPlanUpdated={(plan) => {
            setQuranViews((prev) =>
              prev.map((v) =>
                v.plan.id === plan.id
                  ? { ...v, plan, effectiveStatus: v.effectiveStatus === 'paused' && plan.status !== 'paused' ? 'active' : v.effectiveStatus }
                  : v
              )
            );
          }}
        />
      )}

      <AuthModal open={showAuthModal} onClose={() => setShowAuthModal(false)} />
    </div>
  );
}

let surahMetaCache: import('@/lib/supabase').QuranSurah[] | null = null;

async function loadSurahMeta(): Promise<import('@/lib/supabase').QuranSurah[]> {
  if (!surahMetaCache) surahMetaCache = await fetchSurahList();
  return surahMetaCache;
}

function viewSurahMeta(num: number | null): import('@/lib/supabase').QuranSurah | null {
  return surahMetaCache?.find((s) => s.surah_number === num) ?? null;
}

function surahMetaName(num: number | null): string {
  return viewSurahMeta(num)?.name_latin ?? '';
}

function quranCanEditDefinition(view: QuranPlanView): boolean {
  return (
    view.plan.plan_type === 'daily_ayah' &&
    view.summary.totalAyahs === 0 &&
    view.summary.totalRepetitions === 0
  );
}

function QuranPlanCard({
  view,
  onRead,
  onEdit,
  onPauseResume,
  onDelete,
}: {
  view: QuranPlanView;
  onRead: () => void;
  onEdit: () => void;
  onPauseResume: () => void;
  onDelete: () => void;
}) {
  const { t, lang } = useI18n();
  const { plan, summary, effectiveStatus, recommendedDaily } = view;
  const locale = localeTag(lang);
  const fmt = (d: string) =>
    new Date(`${d}T00:00:00Z`).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });

  const statusKey: TranslationKey =
    effectiveStatus === 'upcoming'
      ? 'quranPlans.status.upcoming'
      : effectiveStatus === 'active'
        ? 'quranPlans.status.active'
        : effectiveStatus === 'dailyDone'
          ? 'quranPlans.status.dailyDone'
          : effectiveStatus === 'notScheduled'
            ? 'quranPlans.status.notScheduled'
            : effectiveStatus === 'paused'
              ? 'quranPlans.status.paused'
              : effectiveStatus === 'expired'
                ? 'quranPlans.status.expired'
                : 'quranPlans.status.completed';

  const typeKey: TranslationKey =
    plan.plan_type === 'daily_ayah'
      ? 'quranPlans.type.dailyAyah'
      : plan.plan_type === 'recurring_surah'
        ? 'quranPlans.type.recurringSurah'
        : plan.plan_type === 'ayah_range'
          ? 'quranPlans.type.ayahRange'
          : plan.plan_type === 'khatm'
            ? 'quranPlans.type.khatm'
            : 'quranPlans.type.surahRepeat';

  const surahMeta = viewSurahMeta(plan.surah_number);
  const dailyTarget = plan.daily_ayah_target ?? 0;
  const dailyAdditional = plan.plan_type === 'daily_ayah' ? Math.max(summary.todayAyahs - dailyTarget, 0) : 0;
  const dailyAchieved = dailyAdditional > 0 || (plan.plan_type === 'daily_ayah' && dailyTarget > 0 && summary.todayAyahs >= dailyTarget);
  const dailyPercent = plan.plan_type === 'daily_ayah' && dailyTarget > 0 ? Math.round((summary.todayAyahs / dailyTarget) * 100) : null;
  const progressLabel =
    plan.plan_type === 'khatm'
      ? `${summary.totalAyahs.toLocaleString()} / 6,236`
      : plan.plan_type === 'surah_repeat'
        ? `${summary.totalRepetitions} / ${plan.target_count}`
        : plan.plan_type === 'daily_ayah'
          ? `${summary.todayAyahs} / ${dailyTarget}`
          : `${summary.totalRepetitions} ×`;

  const remaining =
    plan.plan_type === 'khatm'
      ? Math.max(6236 - summary.totalAyahs, 0)
      : plan.plan_type === 'surah_repeat'
        ? Math.max((plan.target_count ?? 0) - summary.totalRepetitions, 0)
        : null;

  const canRead =
    plan.status !== 'completed' &&
    effectiveStatus !== 'expired' &&
    effectiveStatus !== 'upcoming';

  return (
    <div className="glass-card p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-base font-display font-bold text-gold-100 truncate">{plan.plan_name}</h3>
          <p className="text-xs text-midnight-400">{t(typeKey)}</p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-medium border ${
            effectiveStatus === 'active'
              ? 'bg-emerald2-500/10 border-emerald2-500/30 text-emerald2-300'
              : effectiveStatus === 'completed'
                ? 'bg-gold-400/10 border-gold-400/30 text-gold-200'
                : 'bg-midnight-800/60 border-midnight-700/50 text-midnight-400'
          }`}
        >
          {t(statusKey)}
        </span>
      </div>

      <div className="space-y-1 text-xs text-midnight-300">
        <p>
          {fmt(plan.start_date)}
          {plan.end_date ? ` — ${fmt(plan.end_date)}` : ''}
        </p>
        {plan.surah_number != null && surahMeta && (
          <p>
            {t('quran.surah')} {plan.surah_number}: {surahMeta.name_latin}
            {plan.plan_type === 'ayah_range' && plan.start_ayah != null && plan.end_ayah != null
              ? ` · ${t('quran.ayah')} ${plan.start_ayah}–${plan.end_ayah}`
              : ''}
          </p>
        )}
        {plan.plan_type === 'daily_ayah' && plan.surah_number != null && plan.start_ayah != null && (
          <p>
            {t('quranPlans.startSurah')}: {surahMetaName(plan.surah_number)} {plan.surah_number} ·{' '}
            {t('quranPlans.startAyah')} {plan.start_ayah}
          </p>
        )}
        {plan.plan_type === 'daily_ayah' && summary.position && (
          <p>
            {t('quran.surah')} {summary.position.surah}
            {surahMetaName(summary.position.surah) ? `: ${surahMetaName(summary.position.surah)}` : ''} ·{' '}
            {t('quran.ayah')} {summary.position.ayah}
          </p>
        )}
        <p className="font-medium text-gold-100">
          {progressLabel}
          {dailyPercent != null ? ` · ${dailyPercent}%` : ''}
        </p>
        {plan.plan_type === 'daily_ayah' && dailyAchieved && (
          <p className="text-emerald2-300 font-medium">
            {t('quranPlans.targetAchieved')}
            {dailyAdditional > 0 ? ` · +${dailyAdditional} ${t('quranPlans.additionalAyahs')}` : ''}
          </p>
        )}
        {remaining != null && (
          <p className="text-midnight-400">
            {t('quranPlans.remaining')} {remaining}
          </p>
        )}
        {recommendedDaily != null && plan.status !== 'completed' && (
          <p className="text-midnight-400">
            {t('quranPlans.recommendedDaily')} ≈ {recommendedDaily}
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-2 pt-1">
        {canRead && (
          <button
            onClick={onRead}
            className="flex-1 min-w-[120px] flex items-center justify-center gap-1.5 rounded-xl bg-gold-400 text-midnight-950 py-2.5 text-sm font-medium active:scale-95 transition-transform"
          >
            <BookOpen className="w-4 h-4" />
            {t('quranPlans.continueReading')}
          </button>
        )}
        {plan.status !== 'completed' && effectiveStatus !== 'expired' && (
          <button
            onClick={onPauseResume}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-900/60 border border-natural-border/60 px-3 py-2.5 text-sm font-medium text-natural-ink"
          >
            {plan.status === 'paused' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            {plan.status === 'paused' ? t('quranPlans.resume') : t('quranPlans.pause')}
          </button>
        )}
        <button
          onClick={onEdit}
          className="flex items-center justify-center rounded-xl bg-emerald-900/60 border border-natural-border/60 px-3 py-2.5 text-sm font-medium text-natural-ink"
          aria-label={t('quranPlans.editTitle')}
        >
          <Pencil className="w-4 h-4" />
        </button>
        <button
          onClick={onDelete}
          className="flex items-center justify-center rounded-xl bg-red-50 px-3 py-2.5 text-red-700"
          aria-label={t('plans.deletePlan')}
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

function AddPrayerModal({
  planId: _planId,
  prayers,
  existingPrayerIds,
  onAdd,
  onClose,
}: {
  planId: string;
  prayers: Prayer[];
  existingPrayerIds: string[];
  onAdd: (prayer: Prayer) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [search, setSearch] = useState('');
  const filtered = prayers.filter(
    (p) =>
      !existingPrayerIds.includes(p.id) &&
      (p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.category.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-natural-ink/20 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="glass-card max-w-sm w-full p-6 animate-scale-in max-h-[80vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-display font-bold text-gold-100">{t('plans.addPrayer')}</h3>
          <button onClick={onClose} className="text-midnight-400 hover:text-midnight-200">
            <X className="w-5 h-5" />
          </button>
        </div>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('library.searchPlaceholder')}
          className="w-full bg-midnight-900/60 border border-midnight-700 rounded-xl px-4 py-2.5 text-sm text-midnight-100 placeholder-midnight-500 focus:outline-none focus:border-gold-400/50 transition-colors mb-3"
          autoFocus
        />
        <div className="flex-1 overflow-y-auto space-y-2 no-scrollbar">
          {filtered.length === 0 ? (
            <p className="text-sm text-midnight-400 text-center py-4">{t('library.noResults')}</p>
          ) : (
            filtered.map((prayer) => (
              <button
                key={prayer.id}
                onClick={() => onAdd(prayer)}
                className="w-full flex items-center justify-between bg-midnight-700/30 rounded-xl p-3 hover:bg-midnight-700/50 transition-colors text-start"
              >
                <div className="flex-1 min-w-0">
                  <h4 className="text-sm font-medium text-midnight-100 truncate">{prayer.name}</h4>
                  <p className="text-xs text-midnight-400 truncate">
                    {prayer.category} · {prayer.meaning}
                  </p>
                </div>
                <div className="w-7 h-7 rounded-full bg-gold-400/10 flex items-center justify-center shrink-0 ml-2">
                  <Check className="w-4 h-4 text-gold-400" />
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
