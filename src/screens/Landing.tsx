import { useNavigate } from 'react-router-dom';
import {
  Shield,
  FileText,
  Stethoscope,
  Calculator,
  ArrowRight,
  CheckCircle,
  Zap,
  TrendingDown,
} from 'lucide-react';
import { useApp } from '../store/appStore';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';

const FEATURES = [
  {
    icon: <FileText className="w-5 h-5" />,
    title: 'Reads the Fine Print',
    desc: 'Upload your plan PDFs. AI extracts deductibles, copays, drug tiers, and more — no manual entry.',
    color: 'bg-indigo-50 text-indigo-600',
  },
  {
    icon: <Stethoscope className="w-5 h-5" />,
    title: 'Checks Your Network',
    desc: 'Tell us your doctors and we flag in-network vs. out-of-network status across all plans.',
    color: 'bg-teal-50 text-teal-600',
  },
  {
    icon: <Calculator className="w-5 h-5" />,
    title: 'Shows the Math',
    desc: 'Deterministic cost modeling — every dollar estimate is traceable to its source assumption.',
    color: 'bg-emerald-50 text-emerald-600',
  },
];

const STAT_ITEMS = [
  { value: '$1,840', label: 'avg. annual savings found', icon: <TrendingDown className="w-4 h-4" /> },
  { value: '3 mins', label: 'to a ranked recommendation', icon: <Zap className="w-4 h-4" /> },
  { value: '100%', label: 'auditable cost breakdown', icon: <CheckCircle className="w-4 h-4" /> },
];

export default function Landing() {
  const navigate = useNavigate();
  const { dispatch } = useApp();

  function handleStart() {
    dispatch({ type: 'SET_STEP', payload: 'upload' });
    navigate('/upload');
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-950 via-indigo-900 to-slate-900 flex flex-col">
      {/* Nav */}
      <nav className="px-6 py-4 flex items-center justify-between max-w-6xl mx-auto w-full">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-white/10 rounded-lg flex items-center justify-center backdrop-blur">
            <Shield className="w-4 h-4 text-white" />
          </div>
          <span className="text-white font-semibold">Benefits Advisor</span>
        </div>
        <Badge variant="indigo" className="bg-white/10 text-indigo-200 ring-white/10">
          TDX 2026 · Hackathon Demo
        </Badge>
      </nav>

      {/* Hero */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-16 text-center max-w-4xl mx-auto w-full">
        <div className="mb-6 animate-fade-in">
          <Badge variant="indigo" className="bg-indigo-500/20 text-indigo-200 ring-indigo-400/30 mb-4">
            Powered by Claude AI · Structured Extraction + Deterministic Math
          </Badge>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-white leading-tight tracking-tight">
            Open Enrollment,{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-300 to-teal-300">
              finally simple.
            </span>
          </h1>
          <p className="mt-6 text-lg sm:text-xl text-indigo-200 leading-relaxed max-w-2xl mx-auto">
            Upload your plan PDFs. Tell us your doctors and meds.{' '}
            Get a ranked recommendation with the math to back it up — in under 3 minutes.
          </p>
        </div>

        {/* CTA */}
        <div className="flex flex-col sm:flex-row gap-3 mt-8 animate-slide-up">
          <Button
            size="xl"
            onClick={handleStart}
            iconRight={<ArrowRight className="w-5 h-5" />}
            className="bg-white text-indigo-700 hover:bg-indigo-50 shadow-xl shadow-indigo-900/40 font-semibold"
          >
            Start My Analysis
          </Button>
          <Button
            size="xl"
            variant="ghost"
            onClick={handleStart}
            className="text-indigo-200 hover:bg-white/10 border border-white/20"
          >
            Load Demo Data
          </Button>
        </div>

        {/* Stats */}
        <div className="mt-14 grid grid-cols-3 gap-6 w-full max-w-lg">
          {STAT_ITEMS.map((stat) => (
            <div key={stat.value} className="text-center">
              <div className="flex items-center justify-center gap-1 text-teal-300 mb-1">
                {stat.icon}
              </div>
              <div className="text-2xl font-bold text-white">{stat.value}</div>
              <div className="text-xs text-indigo-300 mt-0.5">{stat.label}</div>
            </div>
          ))}
        </div>
      </main>

      {/* Feature Cards */}
      <section className="bg-white py-16 px-6">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-10">
            <h2 className="text-2xl font-bold text-slate-900">
              Your benefits advocate that reads the fine print
            </h2>
            <p className="mt-2 text-slate-500">
              The wrong plan choice costs thousands. We do the work so you don't have to guess.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="bg-slate-50 rounded-xl p-6 border border-slate-100 hover:shadow-md transition-shadow"
              >
                <div className={`w-10 h-10 rounded-lg ${f.color} flex items-center justify-center mb-4`}>
                  {f.icon}
                </div>
                <h3 className="font-semibold text-slate-900 mb-2">{f.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>

          {/* Demo persona card */}
          <div className="mt-10 bg-gradient-to-r from-indigo-50 to-teal-50 rounded-2xl p-6 border border-indigo-100">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-full bg-indigo-600 flex items-center justify-center text-white font-bold text-lg flex-shrink-0">
                A
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-semibold text-slate-900">Meet Alex, 47</span>
                  <Badge variant="indigo" size="sm">Demo Persona</Badge>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  HR manager. Type 2 diabetic. Sees Dr. Chen (endocrinology) and Dr. Webb (cardiology).
                  Takes Metformin and Jardiance. Employer offers 3 plans.{' '}
                  <strong className="text-slate-800">Open enrollment closes Friday.</strong>
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {['3 plan PDFs', 'Jardiance Tier 2 vs Tier 3', 'In-network specialists', '$1,840 annual savings'].map((tag) => (
                    <span key={tag} className="text-xs bg-white text-slate-700 border border-slate-200 rounded-full px-2.5 py-1">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Responsible AI footer */}
          <p className="mt-8 text-center text-xs text-slate-400 max-w-2xl mx-auto leading-relaxed">
            AI handles extraction and explanation only. All cost math is deterministic and auditable.
            Every recommendation discloses assumptions, uncertainty, and a verification reminder.
            This tool does not constitute financial or benefits advice.
          </p>
        </div>
      </section>
    </div>
  );
}
