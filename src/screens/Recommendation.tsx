import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Trophy, TrendingDown, ChevronRight, CheckCircle, XCircle,
  AlertCircle, MessageSquare, Info, BarChart3
} from 'lucide-react';
import { useApp } from '../store/appStore';
import { MOCK_RECOMMENDATION } from '../data/mockPlans';
import { formatCurrency } from '../utils/costCalculator';
import type { RankedPlan } from '../types';
import Header from '../components/layout/Header';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import ProgressBar from '../components/ui/ProgressBar';
import Spinner from '../components/ui/Spinner';

const RANK_COLORS: Record<number, string> = {
  1: 'bg-indigo-600',
  2: 'bg-amber-500',
  3: 'bg-teal-500',
};

const CONFIDENCE_CONFIG = {
  high: { label: 'High Confidence', color: 'success' as const, textColor: 'text-emerald-700', barColor: 'emerald' as const },
  medium: { label: 'Medium Confidence', color: 'warning' as const, textColor: 'text-amber-700', barColor: 'amber' as const },
  low: { label: 'Low Confidence', color: 'danger' as const, textColor: 'text-red-700', barColor: 'red' as const },
};

export default function Recommendation() {
  const navigate = useNavigate();
  const { state, dispatch } = useApp();
  const [isRevealing, setIsRevealing] = useState(true);
  const [showBreakdown, setShowBreakdown] = useState<string | null>(null);

  const rec = state.recommendation ?? MOCK_RECOMMENDATION;
  const winner = rec.rankedPlans[0];

  useEffect(() => {
    if (!state.recommendation) {
      dispatch({ type: 'SET_RECOMMENDATION', payload: MOCK_RECOMMENDATION });
    }
    const t = setTimeout(() => setIsRevealing(false), 1200);
    return () => clearTimeout(t);
  }, []);

  function handleChat() {
    dispatch({ type: 'SET_STEP', payload: 'chat' });
    navigate('/chat');
  }

  const confidenceCfg = CONFIDENCE_CONFIG[rec.confidenceLevel];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Header />
      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 py-10">

        {isRevealing ? (
          <div className="flex flex-col items-center justify-center py-32 gap-5">
            <div className="w-16 h-16 bg-indigo-50 rounded-2xl flex items-center justify-center">
              <Spinner size="lg" />
            </div>
            <p className="text-slate-600 font-medium text-lg">Finalizing your recommendation…</p>
            <p className="text-slate-400 text-sm">Weighing all factors · Running cost model · Ranking plans</p>
          </div>
        ) : (
          <div className="animate-fade-in space-y-6">

            {/* Winner Hero Card */}
            <div className="relative bg-gradient-to-br from-indigo-600 via-indigo-700 to-indigo-900 rounded-2xl p-8 text-white overflow-hidden shadow-xl shadow-indigo-200">
              <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/2" />
              <div className="absolute bottom-0 left-0 w-48 h-48 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/2" />

              <div className="relative z-10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="bg-amber-400 text-amber-900 rounded-full p-2">
                    <Trophy className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-indigo-200 text-sm font-medium">Best Plan for You</p>
                    <h1 className="text-3xl font-bold">{winner.planName}</h1>
                  </div>
                </div>

                <p className="text-indigo-100 leading-relaxed max-w-2xl mb-6">{rec.reasoning}</p>

                <div className="flex flex-wrap gap-6">
                  <div>
                    <p className="text-indigo-300 text-sm">Estimated Annual Cost</p>
                    <p className="text-3xl font-bold text-white mt-0.5">
                      {formatCurrency(winner.costEstimate.totalEstimatedCost)}
                    </p>
                  </div>
                  <div>
                    <p className="text-indigo-300 text-sm">Savings vs. Avg. Other Plans</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <TrendingDown className="w-5 h-5 text-emerald-400" />
                      <p className="text-3xl font-bold text-emerald-300">
                        {formatCurrency(rec.topPickSavings)}/yr
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Ranked Plans */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {rec.rankedPlans.map((rp) => (
                <RankedPlanCard
                  key={rp.planId}
                  plan={rp}
                  isWinner={rp.planId === rec.topPickId}
                  showBreakdown={showBreakdown === rp.planId}
                  onToggleBreakdown={() =>
                    setShowBreakdown(showBreakdown === rp.planId ? null : rp.planId)
                  }
                />
              ))}
            </div>

            {/* Cost Breakdown for Winner */}
            <Card>
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-indigo-500" />
                  Cost Breakdown — {winner.planShortName}
                </h2>
                <Badge variant="indigo">Recommended Plan</Badge>
              </div>
              <div className="space-y-3">
                {winner.costEstimate.breakdown.map((item, i) => (
                  <div key={i} className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0">
                    <div>
                      <p className="text-sm font-medium text-slate-700">{item.label}</p>
                      <p className="text-xs text-slate-400">{item.note}</p>
                    </div>
                    <span className={`text-sm font-semibold ${
                      item.category === 'premium' ? 'text-slate-900' :
                      item.category === 'drugs' ? 'text-purple-700' :
                      item.category === 'copays' ? 'text-teal-700' :
                      'text-amber-700'
                    }`}>
                      {formatCurrency(item.amount)}
                    </span>
                  </div>
                ))}
                <div className="flex items-center justify-between pt-3 border-t-2 border-slate-200">
                  <span className="font-bold text-slate-900">Total Estimated Annual Cost</span>
                  <span className="font-bold text-xl text-indigo-600">
                    {formatCurrency(winner.costEstimate.totalEstimatedCost)}
                  </span>
                </div>
              </div>
            </Card>

            {/* Confidence + Assumptions */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card>
                <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
                  <Info className="w-4 h-4 text-indigo-500" /> Confidence Score
                </h3>
                <div className="flex items-center gap-3 mb-4">
                  <span className="text-4xl font-bold text-slate-900">{rec.confidenceScore}</span>
                  <div>
                    <Badge variant={confidenceCfg.color}>{confidenceCfg.label}</Badge>
                    <p className="text-xs text-slate-400 mt-1">out of 100</p>
                  </div>
                </div>
                <ProgressBar
                  value={rec.confidenceScore}
                  color={confidenceCfg.barColor}
                  size="lg"
                  sublabel="Based on extraction quality, data completeness, and scenario coverage"
                />
              </Card>

              <Card>
                <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-500" /> Assumptions Made
                </h3>
                <ul className="space-y-2">
                  {rec.assumptions.map((a, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-slate-600">
                      <span className="text-amber-400 mt-0.5 flex-shrink-0">•</span>
                      {a}
                    </li>
                  ))}
                </ul>
              </Card>
            </div>

            {/* Disclaimer */}
            <div className="bg-amber-50 rounded-xl p-5 border border-amber-100">
              <div className="flex gap-3">
                <AlertCircle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-amber-800 mb-1">Verify Before You Enroll</p>
                  <p className="text-sm text-amber-700 leading-relaxed">{rec.disclaimer}</p>
                </div>
              </div>
            </div>

            {/* CTA */}
            <div className="bg-white rounded-xl border border-slate-100 p-6 shadow-sm">
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div>
                  <h3 className="font-semibold text-slate-900">Have questions? Ask a follow-up.</h3>
                  <p className="text-sm text-slate-500 mt-1">
                    "What if I have a hospital stay?" · "What if my doctor is removed from the network?"
                  </p>
                </div>
                <Button
                  size="lg"
                  onClick={handleChat}
                  icon={<MessageSquare className="w-4 h-4" />}
                  iconRight={<ChevronRight className="w-4 h-4" />}
                >
                  Ask a Question
                </Button>
              </div>
            </div>

          </div>
        )}
      </main>
    </div>
  );
}

function RankedPlanCard({
  plan,
  isWinner,
  showBreakdown,
  onToggleBreakdown,
}: {
  plan: RankedPlan;
  isWinner: boolean;
  showBreakdown: boolean;
  onToggleBreakdown: () => void;
}) {
  return (
    <div
      className={`bg-white rounded-xl border shadow-sm transition-all ${
        isWinner ? 'border-indigo-200 ring-2 ring-indigo-400 ring-offset-1' : 'border-slate-100'
      }`}
    >
      <div className={`p-4 rounded-t-xl border-b border-slate-50 ${
        isWinner ? 'bg-indigo-50' : 'bg-slate-50'
      }`}>
        <div className="flex items-center justify-between mb-2">
          <span
            className={`w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold ${
              RANK_COLORS[plan.rank] ?? 'bg-slate-400'
            }`}
          >
            #{plan.rank}
          </span>
          <span className="text-xl font-bold text-slate-900">
            {formatCurrency(plan.costEstimate.totalEstimatedCost)}
          </span>
        </div>
        <p className="font-semibold text-slate-800 text-sm">{plan.planShortName}</p>
        <p className="text-xs text-slate-500 mt-0.5">{plan.keyInsight}</p>
      </div>

      <div className="p-4 space-y-3">
        <div>
          <p className="text-xs font-semibold text-emerald-600 mb-1.5">Pros</p>
          <ul className="space-y-1">
            {plan.pros.slice(0, 3).map((p, i) => (
              <li key={i} className="flex items-start gap-1.5 text-xs text-slate-600">
                <CheckCircle className="w-3 h-3 text-emerald-500 mt-0.5 flex-shrink-0" />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold text-red-500 mb-1.5">Cons</p>
          <ul className="space-y-1">
            {plan.cons.slice(0, 2).map((c, i) => (
              <li key={i} className="flex items-start gap-1.5 text-xs text-slate-600">
                <XCircle className="w-3 h-3 text-red-400 mt-0.5 flex-shrink-0" />
                {c}
              </li>
            ))}
          </ul>
        </div>

        <button
          onClick={onToggleBreakdown}
          className="w-full text-xs text-indigo-600 hover:text-indigo-700 font-medium py-1.5 border-t border-slate-50 mt-2 pt-3"
        >
          {showBreakdown ? 'Hide Breakdown ↑' : 'Show Breakdown ↓'}
        </button>

        {showBreakdown && (
          <div className="pt-1 space-y-1.5 animate-slide-up">
            {plan.costEstimate.breakdown.map((item, i) => (
              <div key={i} className="flex justify-between text-xs">
                <span className="text-slate-500">{item.label}</span>
                <span className="font-medium text-slate-700">{formatCurrency(item.amount)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
