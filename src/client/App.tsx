import { useEffect, useRef, useState } from 'react';
import { formatScore } from '@shared/domain/scaCalculator.js';
import { useCoffeePost } from './hooks/useCoffeePost.js';
import { CoffeeHeaderCard } from './components/CoffeeHeaderCard.js';
import { ScaRadarChart } from './components/ScaRadarChart.js';
import { ScaAttributeBars } from './components/ScaAttributeBars.js';
import { ScaEvaluationForm } from './components/ScaEvaluationForm.js';
import { CommunityEvaluationsList } from './components/CommunityEvaluationsList.js';
import { NewCoffeeForm } from './components/NewCoffeeForm.js';
import { EmptyHubView } from './components/EmptyHubView.js';

type ActiveTab = 'overview' | 'evaluate' | 'community' | 'new_coffee';
type ChartView = 'radar' | 'bars';

const UI_STATE_STORAGE_KEY = 'sca_ui_nav_state';

function readStoredNavState(): { activeTab: ActiveTab; hubShowCreate: boolean } {
  try {
    const raw = window.sessionStorage.getItem(UI_STATE_STORAGE_KEY);
    if (!raw) return { activeTab: 'overview', hubShowCreate: false };
    const parsed = JSON.parse(raw) as Partial<{
      activeTab: ActiveTab;
      hubShowCreate: boolean;
    }>;
    const validTabs: ActiveTab[] = ['overview', 'evaluate', 'community', 'new_coffee'];
    return {
      activeTab:
        parsed.activeTab && validTabs.includes(parsed.activeTab)
          ? parsed.activeTab
          : 'overview',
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
    // Ignora caso o webview restrinja sessionStorage
  }
}

export function App() {
  const {
    data,
    loading,
    error,
    submitting,
    sort,
    statusMessage,
    webViewMode,
    reload,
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

  useEffect(() => {
    writeStoredNavState(activeTab, hubShowCreate);
  }, [activeTab, hubShowCreate]);

  useEffect(() => {
    scrollShellRef.current?.scrollTo({ top: 0 });
  }, [activeTab, hubShowCreate]);

  if (loading) {
    return (
      <div ref={scrollShellRef} className="app-scroll-shell">
        <main className="mx-auto max-w-3xl p-4 pb-10">
          <div className="space-y-3 animate-pulse">
            <div className="h-28 rounded-2xl bg-[#efe5d8]" />
            <div className="h-10 rounded-xl bg-[#efe5d8]" />
            <div className="h-64 rounded-2xl bg-[#efe5d8]" />
          </div>
        </main>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div ref={scrollShellRef} className="app-scroll-shell">
        <main className="mx-auto max-w-3xl p-4 pb-10">
          <div
            role="alert"
            className="rounded-2xl border border-red-300 bg-red-50 p-5 text-center"
          >
            <p className="text-sm font-bold text-red-900">
              Não foi possível carregar o aplicativo SCA
            </p>
            <p className="mt-1 text-xs text-red-800">{error ?? 'Erro desconhecido.'}</p>
            <button
              type="button"
              onClick={() => void reload()}
              className="mt-3 min-h-[42px] rounded-xl bg-red-700 px-4 py-2 text-xs font-bold text-white hover:bg-red-600"
            >
              Tentar novamente
            </button>
          </div>
        </main>
      </div>
    );
  }

  // Post Hub (sem café vinculado ainda)
  if (!data.coffee) {
    return (
      <div ref={scrollShellRef} className="app-scroll-shell">
        <main className="mx-auto max-w-3xl p-3 pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:p-4 sm:pb-10">
          <div aria-live="polite" className="visually-hidden">
            {statusMessage ?? ''}
          </div>
          {hubShowCreate ? (
            <div className="space-y-3">
              <div className="sticky top-0 z-10 -mx-3 flex items-center justify-between gap-2 border-b border-[#e7ddd2] bg-[#faf6f1]/95 px-3 py-2 backdrop-blur-xs sm:-mx-4 sm:px-4">
                <button
                  type="button"
                  onClick={() => setHubShowCreate(false)}
                  className="min-h-[36px] rounded-lg px-1 text-xs font-semibold text-[#9a4a16] hover:underline"
                >
                  ← Voltar para a tela inicial
                </button>
                <button
                  type="button"
                  onClick={(e) =>
                    toggleExpandedMode(e.nativeEvent, 'Cadastrar Novo Café')
                  }
                  className="min-h-[34px] rounded-lg border border-[#dfd2c3] bg-white px-2.5 py-1 text-xs font-medium text-[#4a3428] hover:bg-[#f2e8dc] transition-colors"
                >
                  {webViewMode === 'expanded' ? 'Reduzir' : 'Tela cheia'}
                </button>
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
              onStartCreateCoffee={() => setHubShowCreate(true)}
              onToggleExpand={(e) =>
                toggleExpandedMode(e.nativeEvent, 'Avaliação Sensorial SCA')
              }
            />
          )}
        </main>
      </div>
    );
  }

  const totalEvals = data.aggregate?.totalEvaluations ?? 0;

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
        aria-label="Seções da avaliação SCA"
        className="grid grid-cols-4 gap-1.5 rounded-2xl border border-[#e7ddd2] bg-[#f4ece2] p-1"
      >
        {(
          [
            { id: 'overview', label: 'Resumo' },
            {
              id: 'evaluate',
              label: data.myEvaluation ? 'Editar Nota' : 'Avaliar',
            },
            { id: 'community', label: `Notas (${totalEvals})` },
            { id: 'new_coffee', label: '+ Café' },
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
                  Perfil Sensorial da Comunidade
                </h2>
                <p className="text-xs text-[#6c584c]">
                  {totalEvals === 0
                    ? 'Aguardando as primeiras avaliações SCA deste café.'
                    : `Média consolidada de ${totalEvals} ${
                        totalEvals === 1 ? 'provador' : 'provadores'
                      }${
                        data.aggregate.minFinalScore !== null &&
                        data.aggregate.maxFinalScore !== null &&
                        totalEvals > 1
                          ? ` • Faixa ${formatScore(
                              data.aggregate.minFinalScore
                            )}–${formatScore(data.aggregate.maxFinalScore)}`
                          : ''
                      }`}
                </p>
              </div>

              <div
                className="inline-flex rounded-xl border border-[#e7ddd2] bg-[#faf6f1] p-0.5 text-xs"
                role="group"
                aria-label="Tipo de gráfico"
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
                  Radar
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
                  Barras
                </button>
              </div>
            </div>

            <div className="mt-3">
              {totalEvals === 0 ? (
                <div className="rounded-xl border border-dashed border-[#dfd2c3] bg-[#faf6f1] p-6 text-center">
                  <p className="text-sm font-semibold text-[#261710]">
                    Este café ainda não recebeu notas SCA
                  </p>
                  <p className="mt-1 text-xs text-[#6c584c]">
                    Avalie os 10 atributos sensoriais para gerar o perfil radar da comunidade.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('evaluate')}
                    className="mt-3 min-h-[42px] rounded-xl bg-[#9a4a16] px-4 py-2 text-xs font-bold text-white hover:bg-[#7f3b10]"
                  >
                    Fazer a 1ª Avaliação SCA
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
                Penalidade média de defeitos reportada:{' '}
                <strong>−{formatScore(data.aggregate.averageDefectPenalty)} pts</strong>
              </p>
            )}
          </div>

          {/* Quick CTA strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#e7ddd2] bg-white px-4 py-3">
            {data.myEvaluation ? (
              <>
                <div className="text-xs text-[#3d271d]">
                  Sua nota atual:{' '}
                  <strong className="text-sm tabular-nums text-emerald-800">
                    {formatScore(data.myEvaluation.score.finalScore)}
                  </strong>{' '}
                  ({data.myEvaluation.score.classificationLabel})
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('evaluate')}
                  className="min-h-[38px] rounded-xl border border-[#9a4a16] px-3 py-1.5 text-xs font-bold text-[#9a4a16] hover:bg-[#fef3e7]"
                >
                  Editar minha avaliação
                </button>
              </>
            ) : (
              <>
                <div className="text-xs text-[#5d493e]">
                  Já provou este café? Contribua com a nota SCA da comunidade.
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('evaluate')}
                  className="min-h-[38px] rounded-xl bg-[#9a4a16] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#7f3b10]"
                >
                  Avaliar agora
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
