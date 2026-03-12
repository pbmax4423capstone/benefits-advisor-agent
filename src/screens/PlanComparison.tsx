import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, CheckCircle, XCircle, HelpCircle, TrendingDown } from 'lucide-react';
import { useApp } from '../store/appStore';
import { MOCK_PLANS, MOCK_PROFILE, MOCK_RECOMMENDATION } from '../data/mockPlans';
import { getRecommendation } from '../services/api';
import { formatCurrency } from '../utils/costCalculator';
import type { NetworkStatus } from '../types';
import Header from '../components/layout/Header';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Spinner from '../components/ui/Spinner';

const PLAN_HEADER_COLORS: Record<string, string> = {
  'plan-a': 'bg-amber-50 border-amber-200',
  'plan-b': 'bg-indigo-50 border-indigo-200',
  'plan-c': 'bg-teal-50 border-teal-200',
};
const PLAN_TEXT: Record<string, string> = {
  'plan-a': 'text-amber-700',
  'plan-b': 'text-indigo-700',
  'plan-c': 'text-teal-700',
};
const FALLBACK_HEADER = ['bg-amber-50 border-amber-200', 'bg-indigo-50 border-indigo-200', 'bg-teal-50 border-teal-200'];
const FALLBACK_TEXT  = ['text-amber-700', 'text-indigo-700', 'text-teal-700'];

function planHeaderColor(id: string, idx: number) {
  return PLAN_HEADER_COLORS[id] ?? FALLBACK_HEADER[idx % FALLBACK_HEADER.length];
}
function planTextColor(id: string, idx: number) {
  return PLAN_TEXT[id] ?? FALLBACK_TEXT[idx % FALLBACK_TEXT.length];
}

function NetworkIcon({ status }: { status: NetworkStatus }) {
  if (status === 'in-network') return <CheckCircle className="w-4 h-4 text-emerald-500" />;
  if (status === 'out-of-network') return <XCircle className="w-4 h-4 text-red-400" />;
  return <HelpCircle className="w-4 h-4 text-slate-300" />;
}

function NetworkBadge({ status }: { status: NetworkStatus }) {
  if (status === 'in-network') return <Badge variant="success" size="sm">In-Network</Badge>;
  if (status === 'out-of-network') return <Badge variant="danger" size="sm">Out-of-Network</Badge>;
  return <Badge variant="default" size="sm">Unknown</Badge>;
}

type Section = 'costs' | 'drugs' | 'providers' | 'benefits';

export default function PlanComparison() {
  const navigate = useNavigate();
  const { state, dispatch } = useApp();
  const [isAnalyzing, setIsAnalyzing] = useState(true);
  const [activeSection, setActiveSection] = useState<Section>('costs');

  const plans = state.plans.length > 0 ? state.plans : MOCK_PLANS;
  const profile = state.userProfile ?? MOCK_PROFILE;

  // ── Run recommendation on mount ─────────────────────────────────────────────
  useEffect(() => {
    async function analyze() {
      // Seed defaults if navigated directly
      if (state.plans.length === 0) dispatch({ type: 'SET_PLANS', payload: MOCK_PLANS });
      if (!state.userProfile) dispatch({ type: 'SET_USER_PROFILE', payload: MOCK_PROFILE });

      // Demo-data path: recommendation already set by loadDemoData() — skip API
      if (state.recommendation) {
        setIsAnalyzing(false);
        return;
      }

      try {
        const extractedArr = Object.values(state.extractedPlans);
        const result = await getRecommendation({
          plans: state.plans.length > 0 ? state.plans : MOCK_PLANS,
          extractedPlans: extractedArr.length > 0 ? extractedArr : undefined,
          profile: state.userProfile ?? MOCK_PROFILE,
        });

        dispatch({ type: 'SET_RECOMMENDATION', payload: result.recommendation });
        dispatch({ type: 'SET_CHAT_CONTEXT', payload: result.chatContext });
        if (result.updatedProfile) {
          dispatch({ type: 'SET_USER_PROFILE', payload: result.updatedProfile });
        }
      } catch {
        // API unavailable — fall back to mock recommendation
        dispatch({ type: 'SET_RECOMMENDATION', payload: MOCK_RECOMMENDATION });
      } finally {
        setIsAnalyzing(false);
      }
    }

    analyze();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function handleContinue() {
    dispatch({ type: 'SET_STEP', payload: 'recommendation' });
    navigate('/recommendation');
  }

  // ── Derived data from live recommendation ───────────────────────────────────
  const rec = state.recommendation ?? MOCK_RECOMMENDATION;
  const winnerId = rec.topPickId;

  const costEstimates = rec.rankedPlans.reduce(
    (acc, rp) => ({ ...acc, [rp.planId]: rp.costEstimate }),
    {} as Record<string, (typeof rec.rankedPlans)[0]['costEstimate']>
  );

  const maxCost = Math.max(...Object.values(costEstimates).map((c) => c.totalEstimatedCost));

  const SECTIONS: { id: Section; label: string }[] = [
    { id: 'costs', label: 'Cost Summary' },
    { id: 'drugs', label: 'Prescriptions' },
    { id: 'providers', label: 'Providers' },
    { id: 'benefits', label: 'Benefits' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Header />
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-10">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900">Side-by-Side Comparison</h1>
          <p className="mt-1.5 text-slate-500">
            Estimated annual costs for {profile.name}, based on your doctors and medications.
          </p>
        </div>

        {isAnalyzing ? (
          <div className="flex flex-col items-center justify-center py-24 gap-4">
            <Spinner size="xl" />
            <p className="text-slate-500 font-medium">Running cost model across all 3 plans…</p>
            <p className="text-sm text-slate-400">Checking network status · Calculating drug tiers · Modeling deductible exposure</p>
          </div>
        ) : (
          <div className="animate-fade-in">
            {/* Section Tabs */}
            <div className="flex gap-1 bg-white border border-slate-100 rounded-xl p-1 mb-6 w-fit shadow-sm">
              {SECTIONS.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setActiveSection(s.id)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                    activeSection === s.id
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {/* Plan Header Row */}
            <div className="grid grid-cols-4 gap-3 mb-3">
              <div className="col-span-1" />
              {plans.map((plan, idx) => (
                <div
                  key={plan.id}
                  className={`rounded-xl border p-4 text-center ${planHeaderColor(plan.id, idx)}`}
                >
                  <p className={`text-xs font-semibold uppercase tracking-wider mb-1 ${planTextColor(plan.id, idx)}`}>
                    {plan.type}
                  </p>
                  <p className="font-bold text-slate-900 text-sm">{plan.shortName}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{plan.carrier}</p>
                  {plan.id === winnerId && (
                    <Badge variant="success" size="sm" className="mt-2">
                      ★ Recommended
                    </Badge>
                  )}
                </div>
              ))}
            </div>

            {/* Cost Summary Section */}
            {activeSection === 'costs' && (
              <div className="space-y-3 animate-fade-in">
                {/* Total Cost Bar */}
                <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-sm">
                  <h3 className="text-sm font-semibold text-slate-700 mb-4">Estimated Annual Total Cost</h3>
                  <div className="space-y-3">
                    {plans.map((plan) => {
                      const est = costEstimates[plan.id];
                      const pct = (est.totalEstimatedCost / maxCost) * 100;
                      const isWinner = plan.id === winnerId;
                      return (
                        <div key={plan.id} className="flex items-center gap-4">
                          <span className="w-24 text-sm text-slate-600 flex-shrink-0">{plan.shortName}</span>
                          <div className="flex-1">
                            <div className="h-8 bg-slate-50 rounded-lg overflow-hidden">
                              <div
                                className={`h-full rounded-lg flex items-center justify-end pr-3 transition-all duration-700 ease-out ${
                                  isWinner ? 'bg-indigo-500' : 'bg-slate-300'
                                }`}
                                style={{ width: `${pct}%` }}
                              >
                                <span className="text-xs font-semibold text-white">
                                  {formatCurrency(est.totalEstimatedCost)}
                                </span>
                              </div>
                            </div>
                          </div>
                          {isWinner && (
                            <div className="flex items-center gap-1 text-emerald-600 text-xs font-medium flex-shrink-0">
                              <TrendingDown className="w-3.5 h-3.5" />
                              Lowest
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Cost Breakdown Grid */}
                {[
                  { label: 'Annual Premium', key: 'annualPremium' },
                  { label: 'Drug Costs (est.)', key: 'estimatedDrugCosts' },
                  { label: 'Copays & OON Visits', key: 'estimatedCopays' },
                  { label: 'Deductible Exposure', key: 'estimatedDeductible' },
                ].map((row) => (
                  <div key={row.key} className="grid grid-cols-4 gap-3 bg-white rounded-xl border border-slate-100 p-4 shadow-sm items-center">
                    <span className="text-sm text-slate-600">{row.label}</span>
                    {plans.map((plan) => {
                      const est = costEstimates[plan.id];
                      const val = est[row.key as keyof typeof est] as number;
                      const vals = plans.map((p) => costEstimates[p.id][row.key as keyof typeof est] as number);
                      const minVal = Math.min(...vals);
                      const isMin = val === minVal;
                      return (
                        <div key={plan.id} className={`text-center py-2 rounded-lg ${isMin ? 'bg-emerald-50' : ''}`}>
                          <span className={`font-semibold text-sm ${isMin ? 'text-emerald-700' : 'text-slate-800'}`}>
                            {formatCurrency(val)}
                          </span>
                          {isMin && <p className="text-xs text-emerald-500 mt-0.5">lowest</p>}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}

            {/* Prescriptions Section */}
            {activeSection === 'drugs' && (
              <div className="space-y-3 animate-fade-in">
                {profile.prescriptions.map((rx) => (
                  <div key={rx.id} className="grid grid-cols-4 gap-3 bg-white rounded-xl border border-slate-100 p-4 shadow-sm items-center">
                    <div>
                      <p className="text-sm font-medium text-slate-800">{rx.name}</p>
                      <p className="text-xs text-slate-400">{rx.dosage}</p>
                    </div>
                    {plans.map((plan) => {
                      const tier = rx.tierByPlan[plan.id];
                      const tierData = plan.drugTiers[`tier${tier}` as 'tier1' | 'tier2' | 'tier3' | 'tier4'];
                      const isBest = tier === Math.min(...plans.map((p) => rx.tierByPlan[p.id]));
                      return (
                        <div key={plan.id} className={`text-center p-3 rounded-lg ${isBest ? 'bg-emerald-50 border border-emerald-100' : 'bg-slate-50'}`}>
                          <p className={`text-xs font-semibold ${isBest ? 'text-emerald-700' : 'text-slate-500'}`}>
                            Tier {tier}
                          </p>
                          <p className={`text-sm font-bold mt-0.5 ${isBest ? 'text-emerald-700' : 'text-slate-800'}`}>
                            ${tierData.copayRetail}/mo
                          </p>
                          <p className="text-xs text-slate-400 mt-0.5">{tierData.label}</p>
                          {isBest && <p className="text-xs text-emerald-500 font-medium mt-1">✓ Best tier</p>}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}

            {/* Providers Section */}
            {activeSection === 'providers' && (
              <div className="space-y-3 animate-fade-in">
                {profile.doctors.map((doc) => (
                  <div key={doc.id} className="grid grid-cols-4 gap-3 bg-white rounded-xl border border-slate-100 p-4 shadow-sm items-center">
                    <div>
                      <p className="text-sm font-medium text-slate-800">{doc.name}</p>
                      <p className="text-xs text-slate-400">{doc.specialty}</p>
                      <p className="text-xs text-slate-300">{doc.practice}</p>
                    </div>
                    {plans.map((plan) => {
                      const status = doc.networkStatus[plan.id];
                      return (
                        <div key={plan.id} className="text-center">
                          <div className="flex justify-center mb-1.5">
                            <NetworkIcon status={status} />
                          </div>
                          <NetworkBadge status={status} />
                          {status === 'in-network' && (
                            <p className="text-xs text-slate-400 mt-1">
                              ${plan.copays.specialist} copay
                            </p>
                          )}
                          {status === 'out-of-network' && (
                            <p className="text-xs text-red-400 mt-1">
                              50% coinsurance
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}

            {/* Benefits Section */}
            {activeSection === 'benefits' && (
              <div className="space-y-3 animate-fade-in">
                {[
                  { label: 'Monthly Premium', values: plans.map((p) => `$${p.monthlyPremium}`) },
                  { label: 'Deductible (Ind.)', values: plans.map((p) => `$${p.deductible.individual.toLocaleString()}`) },
                  { label: 'Out-of-Pocket Max', values: plans.map((p) => `$${p.outOfPocketMax.individual.toLocaleString()}`) },
                  { label: 'Coinsurance', values: plans.map((p) => `${p.coinsurance * 100}%`) },
                  { label: 'Primary Care Copay', values: plans.map((p) => p.copays.primaryCare === 0 ? 'After ded.' : `$${p.copays.primaryCare}`) },
                  { label: 'Specialist Copay', values: plans.map((p) => p.copays.specialist === 0 ? 'After ded.' : `$${p.copays.specialist}`) },
                  { label: 'ER Visit', values: plans.map((p) => p.copays.emergencyRoom === 0 ? 'After ded.' : `$${p.copays.emergencyRoom}`) },
                  { label: 'Preventive Care', values: plans.map(() => '$0 (covered)') },
                ].map((row) => {
                  const numericVals = row.values.map((v) => parseFloat(v.replace(/[$,]/g, '')));
                  const hasValidNums = numericVals.some((v) => !isNaN(v));
                  const minVal = hasValidNums ? Math.min(...numericVals.filter((v) => !isNaN(v))) : null;
                  return (
                    <div key={row.label} className="grid grid-cols-4 gap-3 bg-white rounded-xl border border-slate-100 p-4 shadow-sm items-center">
                      <span className="text-sm text-slate-600">{row.label}</span>
                      {row.values.map((val, i) => {
                        const numVal = parseFloat(val.replace(/[$,]/g, ''));
                        const isBest = hasValidNums && !isNaN(numVal) && numVal === minVal;
                        return (
                          <div key={i} className={`text-center py-1 rounded-lg ${isBest ? 'bg-emerald-50' : ''}`}>
                            <span className={`text-sm font-semibold ${isBest ? 'text-emerald-700' : 'text-slate-800'}`}>
                              {val}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Continue */}
            <div className="mt-8 flex justify-end">
              <Button size="lg" onClick={handleContinue} iconRight={<ChevronRight className="w-4 h-4" />}>
                See Recommendation
              </Button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
