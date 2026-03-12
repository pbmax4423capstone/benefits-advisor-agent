import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle, Edit2, ChevronRight, Cpu, AlertCircle, Check } from 'lucide-react';
import { useApp } from '../store/appStore';
import { MOCK_PLANS } from '../data/mockPlans';
import type { Plan } from '../types';
import Header from '../components/layout/Header';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import ProgressBar from '../components/ui/ProgressBar';
import Spinner from '../components/ui/Spinner';

const PLAN_COLORS: Record<string, string> = {
  'plan-a': 'amber',
  'plan-b': 'indigo',
  'plan-c': 'teal',
};

const PLAN_BADGE_COLORS: Record<string, 'amber' | 'indigo' | 'teal'> = {
  'plan-a': 'amber',
  'plan-b': 'indigo',
  'plan-c': 'teal',
};

export default function ExtractionReview() {
  const navigate = useNavigate();
  const { state, dispatch } = useApp();
  const [isSimulating, setIsSimulating] = useState(true);
  const [extractedCount, setExtractedCount] = useState(0);
  const [editingField, setEditingField] = useState<string | null>(null);
  const [confirmedPlans, setConfirmedPlans] = useState<Set<string>>(new Set());

  const plans = state.plans.length > 0 ? state.plans : MOCK_PLANS;

  useEffect(() => {
    // Simulate live extraction
    const timers = plans.map((_, i) =>
      setTimeout(() => {
        setExtractedCount((c) => c + 1);
        if (i === plans.length - 1) {
          setTimeout(() => setIsSimulating(false), 400);
        }
      }, 800 + i * 900)
    );
    return () => timers.forEach(clearTimeout);
  }, [plans.length]);

  function toggleConfirm(planId: string) {
    setConfirmedPlans((prev) => {
      const next = new Set(prev);
      if (next.has(planId)) next.delete(planId);
      else next.add(planId);
      return next;
    });
  }

  function handleContinue() {
    if (state.plans.length === 0) {
      dispatch({ type: 'SET_PLANS', payload: MOCK_PLANS });
    }
    dispatch({ type: 'SET_STEP', payload: 'comparison' });
    navigate('/comparison');
  }

  const allConfirmed = plans.every((p) => confirmedPlans.has(p.id));

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Header />
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-10">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-2xl font-bold text-slate-900">Extraction Review</h1>
            {isSimulating ? (
              <Badge variant="indigo" icon={<Cpu className="w-3 h-3" />}>
                Extracting…
              </Badge>
            ) : (
              <Badge variant="success" icon={<CheckCircle className="w-3 h-3" />}>
                Extraction Complete
              </Badge>
            )}
          </div>
          <p className="text-slate-500">
            Review the data extracted from each plan PDF. Correct any errors before running the cost analysis.
          </p>
        </div>

        {/* Extraction Progress */}
        {isSimulating && (
          <div className="mb-6 bg-indigo-50 rounded-xl p-5 border border-indigo-100">
            <div className="flex items-center gap-3 mb-3">
              <Spinner size="sm" />
              <span className="text-sm font-medium text-indigo-700">
                Claude is reading the fine print… ({extractedCount}/{plans.length} plans)
              </span>
            </div>
            <ProgressBar
              value={(extractedCount / plans.length) * 100}
              color="indigo"
              size="md"
            />
            <div className="mt-2 flex flex-wrap gap-2">
              {['Deductibles', 'Copays', 'Drug tiers', 'OOP maximums', 'Network type', 'Hospital stays'].map((field, i) => (
                <span
                  key={field}
                  className={`text-xs px-2 py-1 rounded-full transition-all duration-500 ${
                    extractedCount > i / 2
                      ? 'bg-indigo-100 text-indigo-700'
                      : 'bg-white text-slate-400 border border-slate-100'
                  }`}
                >
                  {extractedCount > i / 2 ? '✓ ' : ''}{field}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Plan Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {plans.map((plan, idx) => (
            <ExtractionCard
              key={plan.id}
              plan={plan}
              isLoading={isSimulating && extractedCount <= idx}
              confirmed={confirmedPlans.has(plan.id)}
              onConfirm={() => toggleConfirm(plan.id)}
              editingField={editingField}
              onEditField={setEditingField}
            />
          ))}
        </div>

        {/* Confidence Summary */}
        {!isSimulating && (
          <div className="mt-6 bg-white rounded-xl p-5 border border-slate-100 shadow-sm">
            <h3 className="font-semibold text-slate-800 mb-3 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-500" />
              Extraction Confidence Summary
            </h3>
            <div className="grid grid-cols-3 gap-4">
              {plans.map((plan) => (
                <div key={plan.id}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm text-slate-600">{plan.shortName}</span>
                    <span className="text-sm font-semibold text-slate-900">
                      {Math.round(plan.extractionConfidence * 100)}%
                    </span>
                  </div>
                  <ProgressBar
                    value={plan.extractionConfidence * 100}
                    color={plan.extractionConfidence > 0.9 ? 'emerald' : 'amber'}
                    size="sm"
                  />
                  <p className="text-xs text-slate-400 mt-1">
                    {plan.extractionConfidence > 0.9 ? 'High confidence' : 'Review recommended'}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Continue */}
        {!isSimulating && (
          <div className="mt-6 flex items-center justify-between animate-slide-up">
            <p className="text-sm text-slate-500">
              {allConfirmed
                ? '✓ All plans confirmed. Ready to run cost analysis.'
                : `Confirm each plan to continue (${confirmedPlans.size}/${plans.length})`}
            </p>
            <Button
              size="lg"
              onClick={handleContinue}
              iconRight={<ChevronRight className="w-4 h-4" />}
            >
              Run Cost Analysis
            </Button>
          </div>
        )}
      </main>
    </div>
  );
}

function ExtractionCard({
  plan,
  isLoading,
  confirmed,
  onConfirm,
  editingField,
  onEditField,
}: {
  plan: Plan;
  isLoading: boolean;
  confirmed: boolean;
  onConfirm: () => void;
  editingField: string | null;
  onEditField: (key: string | null) => void;
}) {
  const badgeColor = PLAN_BADGE_COLORS[plan.id] ?? 'default';

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl border border-slate-100 p-6 flex items-center justify-center min-h-64 shadow-sm">
        <Spinner size="md" label="Extracting…" />
      </div>
    );
  }

  const fields: { label: string; value: string; key: string }[] = [
    { label: 'Monthly Premium', value: `$${plan.monthlyPremium.toLocaleString()}`, key: 'premium' },
    { label: 'Individual Deductible', value: `$${plan.deductible.individual.toLocaleString()}`, key: 'deductible' },
    { label: 'OOP Maximum', value: `$${plan.outOfPocketMax.individual.toLocaleString()}`, key: 'oop' },
    { label: 'Specialist Copay', value: plan.copays.specialist === 0 ? 'After deductible' : `$${plan.copays.specialist}`, key: 'specialist' },
    { label: 'Jardiance Tier', value: `Tier ${plan.drugTiers.tier3.label.includes('Non') ? '3' : '2'} — $${plan.id === 'plan-b' ? plan.drugTiers.tier2.copayRetail : plan.drugTiers.tier3.copayRetail}/mo`, key: 'jardiance' },
    { label: 'ER Visit', value: `$${plan.copays.emergencyRoom || 'After deductible'}`, key: 'er' },
  ];

  return (
    <div
      className={`bg-white rounded-xl border shadow-sm transition-all duration-300 animate-slide-up ${
        confirmed ? 'border-emerald-200 ring-1 ring-emerald-300' : 'border-slate-100'
      }`}
    >
      {/* Header */}
      <div className={`p-4 border-b border-slate-50 rounded-t-xl ${
        badgeColor === 'indigo' ? 'bg-indigo-50' :
        badgeColor === 'amber' ? 'bg-amber-50' : 'bg-teal-50'
      }`}>
        <div className="flex items-center justify-between mb-1">
          <Badge variant={badgeColor}>{plan.type}</Badge>
          <span className="text-xs text-slate-500">{Math.round(plan.extractionConfidence * 100)}% confidence</span>
        </div>
        <h3 className="font-semibold text-slate-900 text-sm">{plan.name}</h3>
        <p className="text-xs text-slate-500 mt-0.5">{plan.carrier} · {plan.fileName}</p>
      </div>

      {/* Fields */}
      <div className="p-4 space-y-2.5">
        {fields.map((field) => (
          <div key={field.key} className="flex items-center justify-between">
            <span className="text-xs text-slate-500">{field.label}</span>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold text-slate-800">{field.value}</span>
              <button
                onClick={() => onEditField(editingField === field.key ? null : `${plan.id}-${field.key}`)}
                className="p-0.5 text-slate-300 hover:text-indigo-500 transition-colors"
              >
                <Edit2 className="w-3 h-3" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Drug Tiers */}
      <div className="px-4 pb-4">
        <p className="text-xs font-medium text-slate-500 mb-2">Drug Tiers (monthly copay)</p>
        <div className="grid grid-cols-4 gap-1">
          {[1, 2, 3, 4].map((tier) => {
            const tierData = plan.drugTiers[`tier${tier}` as 'tier1' | 'tier2' | 'tier3' | 'tier4'];
            return (
              <div key={tier} className="text-center p-1.5 bg-slate-50 rounded-lg">
                <p className="text-xs text-slate-400">T{tier}</p>
                <p className="text-xs font-semibold text-slate-700">${tierData.copayRetail}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Confirm Button */}
      <div className="p-4 pt-0">
        <button
          onClick={onConfirm}
          className={`w-full py-2 rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-all ${
            confirmed
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-slate-50 text-slate-600 border border-slate-200 hover:border-indigo-300 hover:text-indigo-600'
          }`}
        >
          {confirmed ? (
            <><Check className="w-4 h-4" /> Confirmed</>
          ) : (
            <>Looks Good — Confirm</>
          )}
        </button>
      </div>
    </div>
  );
}
