import { useNavigate } from 'react-router-dom';
import { Shield, RotateCcw } from 'lucide-react';
import { useApp } from '../../store/appStore';
import type { AppStep } from '../../types';

const STEPS: { id: AppStep; label: string; path: string }[] = [
  { id: 'upload', label: 'Upload', path: '/upload' },
  { id: 'profile', label: 'Profile', path: '/profile' },
  { id: 'extraction', label: 'Review', path: '/extraction' },
  { id: 'comparison', label: 'Compare', path: '/comparison' },
  { id: 'recommendation', label: 'Recommend', path: '/recommendation' },
  { id: 'chat', label: 'Q&A', path: '/chat' },
];

const STEP_ORDER: AppStep[] = ['landing', 'upload', 'profile', 'extraction', 'comparison', 'recommendation', 'chat'];

export default function Header() {
  const { state, dispatch } = useApp();
  const navigate = useNavigate();

  const currentIndex = STEP_ORDER.indexOf(state.currentStep);

  function handleReset() {
    dispatch({ type: 'RESET' });
    navigate('/');
  }

  const isWizardStep = state.currentStep !== 'landing';

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur border-b border-slate-100 shadow-sm">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center gap-4">
        {/* Logo */}
        <button
          onClick={() => { dispatch({ type: 'RESET' }); navigate('/'); }}
          className="flex items-center gap-2 flex-shrink-0 hover:opacity-80 transition-opacity"
        >
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-indigo-600">
            <Shield className="w-4 h-4 text-white" />
          </div>
          <span className="font-semibold text-slate-900 text-sm hidden sm:block">
            Benefits Advisor
          </span>
        </button>

        {/* Step Indicator */}
        {isWizardStep && (
          <nav className="flex-1 flex items-center justify-center">
            <ol className="flex items-center gap-1">
              {STEPS.map((step, i) => {
                const stepIndex = STEP_ORDER.indexOf(step.id);
                const isCompleted = stepIndex < currentIndex;
                const isCurrent = step.id === state.currentStep;
                const isReachable = stepIndex <= currentIndex;

                return (
                  <li key={step.id} className="flex items-center">
                    <button
                      onClick={() => isReachable ? navigate(step.path) : undefined}
                      disabled={!isReachable}
                      className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium transition-colors ${
                        isCurrent
                          ? 'bg-indigo-50 text-indigo-700'
                          : isCompleted
                          ? 'text-emerald-600 hover:bg-emerald-50 cursor-pointer'
                          : 'text-slate-400 cursor-default'
                      }`}
                    >
                      <span
                        className={`flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-xs font-semibold ${
                          isCurrent
                            ? 'bg-indigo-600 text-white'
                            : isCompleted
                            ? 'bg-emerald-500 text-white'
                            : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        {isCompleted ? '✓' : i + 1}
                      </span>
                      <span className="hidden md:block">{step.label}</span>
                    </button>
                    {i < STEPS.length - 1 && (
                      <span className="mx-0.5 text-slate-200 text-xs">›</span>
                    )}
                  </li>
                );
              })}
            </ol>
          </nav>
        )}

        {/* Reset */}
        {isWizardStep && (
          <button
            onClick={handleReset}
            className="flex-shrink-0 flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-700 transition-colors ml-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:block">Start Over</span>
          </button>
        )}
      </div>
    </header>
  );
}
