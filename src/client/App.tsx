import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { formatScore } from '@shared/domain/scaCalculator.js';
import { getClassificationLabel } from '@shared/i18n/index.js';
import { useI18n } from './i18n/I18nContext.js';
import { useCoffeePost } from './hooks/useCoffeePost.js';
import { CoffeeHeaderCard } from './components/CoffeeHeaderCard.js';
import { ScaRadarChart } from './components/ScaRadarChart.js';
import { ScaAttributeBars } from './components/ScaAttributeBars.js';
import { ScaEvaluationForm } from './components/ScaEvaluationForm.js';
import { CommunityEvaluationsList } from './components/CommunityEvaluationsList.js';
import { NewCoffeeForm } from './components/NewCoffeeForm.js';
import { EmptyHubView } from './components/EmptyHubView.js';
import { LanguageSelector } from './components/LanguageSelector.js';
import {
  InlineCoffeeCard,
  type InlineTargetTab,
} from './components/InlineCoffeeCard.js';

type ActiveTab = InlineTargetTab;
type ChartView = 'radar' | 'bars';

const UI_STATE_STORAGE_KEY = 'sca_ui_nav_state';
const PENDING_EXPAND_STORAGE_KEY = 'sca_pending_expand_intent';
const PENDING_INTENT_TTL_MS = 30_000;

interface StoredNavState {
  activeTab: ActiveTab;
  hubShowCreate: boolean;
}

function isValidTab(raw: unknown): raw is ActiveTab {
  return (
    raw === 'overview' ||
    raw === 'evaluate' ||
    raw === 'community' ||
    raw === 'new_coffee'
  );
}

function readStoredNavState(): StoredNavState {
  // Check short-lived cross-webview intent first (handles inline -> expanded reload on Reddit)
  try {
    const pendingRaw = window.localStorage.getItem(PENDING_EXPAND_STORAGE_KEY);
    if (pendingRaw) {
      window.localStorage.removeItem(PENDING_EXPAND_STORAGE_KEY);
      const pending = JSON.parse(pendingRaw) as Partial<
        StoredNavState & { ts: number }
      >;
      if (
        typeof pending.ts === 'number' &&
        Date.now() - pending.ts <= PENDING_INTENT_TTL_MS
      ) {
        return {
          activeTab: isValidTab(pending.activeTab) ? pending.activeTab : 'overview',
          hubShowCreate: Boolean(pending.hubShowCreate),
        };
      }
    }
  } catch {
    // Ignore when localStorage is restricted
  }

  try {
    const raw = window.sessionStorage.getItem(UI_STATE_STORAGE_KEY);
    if (!raw) return { activeTab: 'overview', hubShowCreate: false };
    const parsed = JSON.parse(raw) as Partial<StoredNavState>;
    return {
      activeTab: isValidTab(parsed.activeTab) ? parsed.activeTab : 'overview',
      hubShowCreate: Boolean(parsed.hubShowCreate),
    };
  } catch {
    return { activeTab: 'overview', hubShowCreate: false };
  }
}

function writeStoredNavState(activeTab: ActiveTab, hubShowCreate: boolean): void {
  try {
    window.sessionStorage.setItem(
      UI_STATE_STORAGE_KEY,
      JSON.stringify({ activeTab, hubShowCreate })
    );
  } catch {
    // Ignore if webview restricts sessionStorage
  }
}

function writePendingExpandIntent(
  activeTab: ActiveTab,
  hubShowCreate: boolean
): void {
  writeStoredNavState(activeTab, hubShowCreate);
  try {
    window.localStorage.setItem(
      PENDING_EXPAND_STORAGE_KEY,
      JSON.stringify({ activeTab, hubShowCreate, ts: Date.now() })
    );
  } catch {
    // Ignore if webview restricts localStorage
  }
}

export function App() {
  const { locale, t } = useI18n();
  const {
    data,
    loading,
    error,
    submitting,
    sort,
    statusMessage,
    webViewMode,
    reload,
    openExpandedMode,
    toggleExpandedMode,
    fetchSortedEvaluations,
    saveMyEvaluation,
    deleteMyEvaluation,
    createCoffee,
  } = useCoffeePost();

  const [activeTab, setActiveTab] = useState<ActiveTab>(
    () => readStoredNavState().activeTab
  );
  const [chartView, setChartView] = useState<ChartView>('radar');
  const [hubShowCreate, setHubShowCreate] = useState<boolean>(
    () => readStoredNavState().hubShowCreate
  );
  const scrollShellRef = useRef<HTMLDivElement>(null);

  const isExpanded = webViewMode === 'expanded';
  const shellClassName = isExpanded ? 'app-scroll-shell' : 'app-inline-shell';

  useEffect(() => {
    writeStoredNavState(activeTab, hubShowCreate);
  }, [activeTab, hubShowCreate]);

  useEffect(() => {
    if (isExpanded) {
      scrollShellRef.current?.scrollTo({ top: 0 });
    }
  }, [activeTab, hubShowCreate, isExpanded]);

  // Open Expanded Mode directly on a specific Coffee Post tab from Inline Mode
  const handleOpenExpandedTab = (
    e: MouseEvent<HTMLButtonElement>,
    targetTab: ActiveTab
  ) => {
    setActiveTab(targetTab);
    writePendingExpandIntent(targetTab, false);
    openExpandedMode(e.nativeEvent, data?.coffee?.name);
  };

  // Open Expanded Mode directly into the Hub New Coffee form from Inline Mode
  const handleStartCreateFromHub = (e: MouseEvent<HTMLButtonElement>) => {
    setHubShowCreate(true);
    if (!isExpanded) {
      writePendingExpandIntent('overview', true);
      openExpandedMode(e.nativeEvent, t.ui.nav.expandedNewCoffeeTitle);
    }
  };

  // Toggle Hub expanded/inline cleanly
  const handleToggleHubExpand = (e: MouseEvent<HTMLButtonElement>) => {
    if (!isExpanded) {
      writePendingExpandIntent('overview', false);
      openExpandedMode(e.nativeEvent, t.ui.nav.expandedHubTitle);
    } else {
      setHubShowCreate(false);
      toggleExpandedMode(e.nativeEvent, t.ui.nav.expandedHubTitle);
    }
  };

  if (loading) {
    return (
      <div ref={scrollShellRef} className={shellClassName}>
        <main className="mx-auto w-full max-w-3xl p-4">
          <div className="space-y-3 animate-pulse">
            <div className="h-24 rounded-2xl bg-[#efe5d8]" />
            <div className="h-10 rounded-xl bg-[#efe5d8]" />
            <div className="h-44 rounded-2xl bg-[#efe5d8]" />
          </div>
        </main>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div ref={scrollShellRef} className={shellClassName}>
        <main className="mx-auto flex w-full max-w-3xl flex-1 items-center justify-center p-4">
          <div
            role="alert"
            className="w-full rounded-2xl border border-red-300 bg-red-50 p-5 text-center"
          >
            <p className="text-sm font-bold text-red-900">
              {t.ui.common.errorLoadTitle}
            </p>
            <p className="mt-1 text-xs text-red-800">
              {error ?? t.ui.common.errorUnknown}
            </p>
            <button
              type="button"
              onClick={() => void reload()}
              className="mt-3 min-h-[42px] rounded-xl bg-red-700 px-4 py-2 text-xs font-bold text-white hover:bg-red-600"
            >
              {t.ui.common.retry}
            </button>
          </div>
        </main>
      </div>
    );
  }

  // Hub Post (no linked coffee yet)
  if (!data.coffee) {
    return (
      <div ref={scrollShellRef} className={shellClassName}>
        <main
          className={`mx-auto w-full max-w-3xl ${
            isExpanded
              ? 'p-3 pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:p-4 sm:pb-10'
              : 'p-2.5 sm:p-3.5'
          }`}
        >
          <div aria-live="polite" className="visually-hidden">
            {statusMessage ?? ''}
          </div>
          {isExpanded && hubShowCreate ? (
            <div className="space-y-3">
              <div className="sticky top-0 z-10 -mx-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#e7ddd2] bg-[#faf6f1]/95 px-3 py-2 backdrop-blur-xs sm:-mx-4 sm:px-4">
                <button
                  type="button"
                  onClick={() => setHubShowCreate(false)}
                  className="min-h-[36px] rounded-lg px-1 text-xs font-semibold text-[#9a4a16] hover:underline"
                >
                  {t.ui.nav.backToHome}
                </button>
                <div className="flex items-center gap-2">
                  <LanguageSelector />
                  <button
                    type="button"
                    onClick={(e) =>
                      toggleExpandedMode(
                        e.nativeEvent,
                        t.ui.nav.expandedNewCoffeeTitle
                      )
                    }
                    className="min-h-[34px] rounded-lg border border-[#dfd2c3] bg-white px-2.5 py-1 text-xs font-medium text-[#4a3428] hover:bg-[#f2e8dc] transition-colors"
                  >
                    {t.ui.common.collapse}
                  </button>
                </div>
              </div>
              <NewCoffeeForm
                isAuthenticated={data.currentUser.isAuthenticated}
                submitting={submitting}
                onCreateCoffee={createCoffee}
              />
            </div>
          ) : (
            <EmptyHubView
              recentCoffees={data.recentCoffees}
              webViewMode={webViewMode}
              onStartCreateCoffee={handleStartCreateFromHub}
              onToggleExpand={handleToggleHubExpand}
            />
          )}
        </main>
      </div>
    );
  }

  // Inline Coffee Post: compact, non-scrolling preview with direct Expanded Mode triggers
  if (!isExpanded) {
    return (
      <div className="app-inline-shell">
        <div aria-live="polite" className="visually-hidden">
          {statusMessage ?? ''}
        </div>
        <InlineCoffeeCard
          coffee={data.coffee}
          aggregate={data.aggregate}
          myEvaluation={data.myEvaluation}
          onOpenExpandedTab={handleOpenExpandedTab}
        />
      </div>
    );
  }

  // Expanded Coffee Post: full interactive multi-tab experience with dedicated scrolling
  const totalEvals = data.aggregate?.totalEvaluations ?? 0;
  const scoreRange =
    data.aggregate &&
    data.aggregate.minFinalScore !== null &&
    data.aggregate.maxFinalScore !== null &&
    totalEvals > 1
      ? {
          min: formatScore(data.aggregate.minFinalScore),
          max: formatScore(data.aggregate.maxFinalScore),
        }
      : undefined;

  return (
    <div ref={scrollShellRef} className="app-scroll-shell">
      <main className="mx-auto max-w-3xl space-y-3 p-3 pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:p-4 sm:pb-10">
        <div aria-live="polite" className="visually-hidden">
          {statusMessage ?? ''}
        </div>

        <CoffeeHeaderCard
          coffee={data.coffee}
          aggregate={data.aggregate}
          webViewMode={webViewMode}
          onToggleExpand={(e) =>
            toggleExpandedMode(e.nativeEvent, data.coffee?.name)
          }
        />

        {/* Primary Tab Navigation */}
        <nav
          aria-label={t.ui.nav.sectionsAria}
          className="grid grid-cols-4 gap-1.5 rounded-2xl border border-[#e7ddd2] bg-[#f4ece2] p-1"
        >
          {(
            [
              { id: 'overview', label: t.ui.nav.overview },
              {
                id: 'evaluate',
                label: data.myEvaluation ? t.ui.nav.editScore : t.ui.nav.evaluate,
              },
              { id: 'community', label: t.ui.nav.notesCount(totalEvals) },
              { id: 'new_coffee', label: t.ui.nav.newCoffee },
            ] as const
          ).map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={selected ? 'page' : undefined}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[40px] rounded-xl px-2 py-1.5 text-xs font-bold transition-colors ${
                  selected
                    ? 'bg-white text-[#261710] shadow-xs'
                    : 'text-[#6c584c] hover:text-[#261710]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Tab 1: Consolidated Overview + Radar/Bars */}
        {activeTab === 'overview' && data.aggregate && (
          <section className="space-y-3">
            <div className="rounded-2xl border border-[#e7ddd2] bg-white p-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#261710]">
                    {t.ui.overview.profileTitle}
                  </h2>
                  <p className="text-xs text-[#6c584c]">
                    {totalEvals === 0
                      ? t.ui.overview.waitingFirstEvals
                      : t.ui.overview.consolidatedAverage(totalEvals, scoreRange)}
                  </p>
                </div>

                <div
                  className="inline-flex rounded-xl border border-[#e7ddd2] bg-[#faf6f1] p-0.5 text-xs"
                  role="group"
                  aria-label={t.ui.overview.chartTypeAria}
                >
                  <button
                    type="button"
                    aria-pressed={chartView === 'radar'}
                    onClick={() => setChartView('radar')}
                    className={`rounded-lg px-2.5 py-1 font-semibold ${
                      chartView === 'radar'
                        ? 'bg-[#261710] text-white'
                        : 'text-[#5d493e]'
                    }`}
                  >
                    {t.ui.overview.radar}
                  </button>
                  <button
                    type="button"
                    aria-pressed={chartView === 'bars'}
                    onClick={() => setChartView('bars')}
                    className={`rounded-lg px-2.5 py-1 font-semibold ${
                      chartView === 'bars'
                        ? 'bg-[#261710] text-white'
                        : 'text-[#5d493e]'
                    }`}
                  >
                    {t.ui.overview.bars}
                  </button>
                </div>
              </div>

              <div className="mt-3">
                {totalEvals === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#dfd2c3] bg-[#faf6f1] p-6 text-center">
                    <p className="text-sm font-semibold text-[#261710]">
                      {t.ui.overview.emptyTitle}
                    </p>
                    <p className="mt-1 text-xs text-[#6c584c]">
                      {t.ui.overview.emptySubtitle}
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('evaluate')}
                      className="mt-3 min-h-[42px] rounded-xl bg-[#9a4a16] px-4 py-2 text-xs font-bold text-white hover:bg-[#7f3b10]"
                    >
                      {t.ui.overview.firstEvalCta}
                    </button>
                  </div>
                ) : chartView === 'radar' ? (
                  <ScaRadarChart
                    aggregate={data.aggregate}
                    myAttributes={data.myEvaluation?.attributes}
                  />
                ) : (
                  <ScaAttributeBars
                    aggregate={data.aggregate}
                    myAttributes={data.myEvaluation?.attributes}
                  />
                )}
              </div>

              {totalEvals > 0 && data.aggregate.averageDefectPenalty > 0 && (
                <p className="mt-3 rounded-lg bg-amber-50 px-3 py-1.5 text-xs text-amber-950">
                  {t.ui.overview.avgDefectPenalty}{' '}
                  <strong>
                    −{formatScore(data.aggregate.averageDefectPenalty)}{' '}
                    {t.ui.overview.pts}
                  </strong>
                </p>
              )}
            </div>

            {/* Quick CTA strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#e7ddd2] bg-white px-4 py-3">
              {data.myEvaluation ? (
                <>
                  <div className="text-xs text-[#3d271d]">
                    {t.ui.overview.yourCurrentScore}{' '}
                    <strong className="text-sm tabular-nums text-emerald-800">
                      {formatScore(data.myEvaluation.score.finalScore)}
                    </strong>{' '}
                    (
                    {getClassificationLabel(
                      data.myEvaluation.score.classification,
                      locale
                    )}
                    )
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('evaluate')}
                    className="min-h-[38px] rounded-xl border border-[#9a4a16] px-3 py-1.5 text-xs font-bold text-[#9a4a16] hover:bg-[#fef3e7]"
                  >
                    {t.ui.overview.editMyEval}
                  </button>
                </>
              ) : (
                <>
                  <div className="text-xs text-[#5d493e]">
                    {t.ui.overview.triedThisCoffee}
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('evaluate')}
                    className="min-h-[38px] rounded-xl bg-[#9a4a16] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#7f3b10]"
                  >
                    {t.ui.overview.evaluateNow}
                  </button>
                </>
              )}
            </div>
          </section>
        )}

        {/* Tab 2: My SCA Evaluation Form */}
        {activeTab === 'evaluate' && (
          <ScaEvaluationForm
            existingEvaluation={data.myEvaluation}
            isAuthenticated={data.currentUser.isAuthenticated}
            submitting={submitting}
            onSubmit={async (input) => {
              await saveMyEvaluation(input);
              setActiveTab('overview');
            }}
            onDelete={async () => {
              await deleteMyEvaluation();
              setActiveTab('overview');
            }}
          />
        )}

        {/* Tab 3: Individual Community Evaluations */}
        {activeTab === 'community' && (
          <CommunityEvaluationsList
            evaluations={data.evaluations}
            currentUserId={data.currentUser.userId}
            sort={sort}
            onSortChange={(nextSort) => void fetchSortedEvaluations(nextSort)}
          />
        )}

        {/* Tab 4: Create New Coffee Post */}
        {activeTab === 'new_coffee' && (
          <NewCoffeeForm
            isAuthenticated={data.currentUser.isAuthenticated}
            submitting={submitting}
            onCreateCoffee={createCoffee}
          />
        )}
      </main>
    </div>
  );
}
