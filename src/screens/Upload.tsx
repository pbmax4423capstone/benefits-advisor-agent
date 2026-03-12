import { useCallback, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Upload as UploadIcon, FileText, X, CheckCircle,
  Sparkles, ChevronRight, AlertCircle, WifiOff,
} from 'lucide-react';
import clsx from 'clsx';
import { useApp } from '../store/appStore';
import { MOCK_PLANS, MOCK_PROFILE, MOCK_RECOMMENDATION } from '../data/mockPlans';
import { extractPlanFromPDF, checkApiHealth, ApiError } from '../services/api';
import type { Plan } from '../types';
import Header from '../components/layout/Header';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Spinner from '../components/ui/Spinner';

interface UploadedFile {
  id: string;
  file: File;
  name: string;
  planIndex: number;
  status: 'queued' | 'uploading' | 'extracting' | 'done' | 'error';
  progress: number;
  plan?: Plan;
  rawExtracted?: unknown;
  warnings: string[];
  errorMsg?: string;
}

export default function Upload() {
  const navigate = useNavigate();
  const { dispatch } = useApp();
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoadingDemo, setIsLoadingDemo] = useState(false);
  const [apiStatus, setApiStatus] = useState<'unknown' | 'ok' | 'unavailable'>('unknown');
  const inputRef = useRef<HTMLInputElement>(null);

  // Check API health on first interaction
  async function ensureApiChecked() {
    if (apiStatus !== 'unknown') return;
    const health = await checkApiHealth();
    setApiStatus(health.ok ? 'ok' : 'unavailable');
  }

  const processFile = useCallback(async (uploadedFile: UploadedFile) => {
    // Simulate upload progress to 30%, then call API
    setFiles((prev) =>
      prev.map((f) => (f.id === uploadedFile.id ? { ...f, status: 'uploading', progress: 30 } : f))
    );

    await new Promise((r) => setTimeout(r, 400));

    setFiles((prev) =>
      prev.map((f) => (f.id === uploadedFile.id ? { ...f, progress: 60, status: 'extracting' } : f))
    );

    try {
      const result = await extractPlanFromPDF(uploadedFile.file, uploadedFile.planIndex);

      setFiles((prev) =>
        prev.map((f) =>
          f.id === uploadedFile.id
            ? {
                ...f,
                status: 'done',
                progress: 100,
                plan: result.plan,
                rawExtracted: result.extractedPlan,
                warnings: result.warnings,
              }
            : f
        )
      );

      // Store extracted plan in app state
      dispatch({ type: 'ADD_PLAN', payload: result.plan });
      if (result.extractedPlan) {
        dispatch({
          type: 'ADD_EXTRACTED_PLAN',
          payload: { planId: result.plan.id, data: result.extractedPlan },
        });
      }
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Extraction failed. Please try again.';
      setFiles((prev) =>
        prev.map((f) =>
          f.id === uploadedFile.id ? { ...f, status: 'error', errorMsg: msg, warnings: [] } : f
        )
      );
    }
  }, [dispatch]);

  const addFiles = useCallback(
    async (fileList: FileList | null) => {
      if (!fileList) return;
      await ensureApiChecked();

      const nextIndex = files.length;
      const newFiles: UploadedFile[] = Array.from(fileList)
        .filter((f) => f.type === 'application/pdf' || f.name.endsWith('.pdf'))
        .slice(0, 3 - files.length)
        .map((f, i) => ({
          id: crypto.randomUUID(),
          file: f,
          name: f.name,
          planIndex: nextIndex + i,
          status: 'queued' as const,
          progress: 0,
          warnings: [],
        }));

      setFiles((prev) => [...prev, ...newFiles]);

      // Process each file sequentially to avoid rate limits
      for (const uf of newFiles) {
        processFile(uf);
      }
    },
    [files.length, processFile, ensureApiChecked]
  );

  function removeFile(id: string) {
    const file = files.find((f) => f.id === id);
    if (file?.plan) {
      dispatch({ type: 'UPDATE_PLAN', payload: { id: file.plan.id, updates: {} } });
    }
    setFiles((prev) => prev.filter((f) => f.id !== id));
  }

  async function loadDemoData() {
    setIsLoadingDemo(true);
    dispatch({ type: 'SET_USING_DEMO_DATA', payload: true });
    await new Promise((r) => setTimeout(r, 1400));
    dispatch({ type: 'SET_PLANS', payload: MOCK_PLANS });
    dispatch({ type: 'SET_USER_PROFILE', payload: MOCK_PROFILE });
    dispatch({ type: 'SET_RECOMMENDATION', payload: MOCK_RECOMMENDATION });
    dispatch({ type: 'SET_STEP', payload: 'profile' });
    navigate('/profile');
  }

  function handleContinue() {
    dispatch({ type: 'SET_STEP', payload: 'profile' });
    navigate('/profile');
  }

  const successFiles = files.filter((f) => f.status === 'done');
  const hasErrors = files.some((f) => f.status === 'error');
  const isProcessing = files.some((f) => f.status === 'uploading' || f.status === 'extracting');
  const canContinue = successFiles.length >= 1 && !isProcessing;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Header />
      <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 py-10">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-slate-900">Upload Your Plan Documents</h1>
          <p className="mt-1.5 text-slate-500">
            Upload up to 3 Summary of Benefits and Coverage (SBC) PDFs.
            Claude will extract all structured plan data in real time.
          </p>
        </div>

        {/* API status banner */}
        {apiStatus === 'unavailable' && (
          <div className="mb-4 flex items-center gap-3 p-3 bg-amber-50 border border-amber-100 rounded-xl text-sm text-amber-700">
            <WifiOff className="w-4 h-4 flex-shrink-0" />
            <span>API server not reachable — uploads will use pre-loaded demo data. Run <code className="bg-amber-100 px-1 rounded">npm run server</code> to enable live extraction.</span>
          </div>
        )}

        {/* Drop Zone */}
        <div
          onDragEnter={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); setIsDragging(false); addFiles(e.dataTransfer.files); }}
          onClick={() => { ensureApiChecked(); inputRef.current?.click(); }}
          className={clsx(
            'relative border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer',
            'transition-all duration-200 ease-out',
            isDragging
              ? 'border-indigo-500 bg-indigo-50 scale-[1.01]'
              : 'border-slate-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/40',
            files.length >= 3 && 'opacity-50 pointer-events-none'
          )}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,application/pdf"
            multiple
            className="hidden"
            aria-label="Upload plan PDF files"
            title="Upload plan PDF files"
            onChange={(e) => addFiles(e.target.files)}
          />
          <div className="flex flex-col items-center gap-3">
            <div className={clsx(
              'w-14 h-14 rounded-2xl flex items-center justify-center transition-colors',
              isDragging ? 'bg-indigo-100' : 'bg-slate-100'
            )}>
              <UploadIcon className={clsx('w-6 h-6', isDragging ? 'text-indigo-600' : 'text-slate-400')} />
            </div>
            <div>
              <p className="font-semibold text-slate-700">
                {isDragging ? 'Drop PDFs here' : files.length >= 3 ? 'Maximum 3 plans reached' : 'Drag & drop your plan PDFs'}
              </p>
              <p className="text-sm text-slate-400 mt-1">
                or <span className="text-indigo-600 font-medium">click to browse</span> ·
                PDF only · {3 - files.length} slot{3 - files.length !== 1 ? 's' : ''} remaining
              </p>
            </div>
          </div>
        </div>

        {/* File List */}
        {files.length > 0 && (
          <div className="mt-4 space-y-3">
            {files.map((file) => (
              <FileRow key={file.id} file={file} onRemove={removeFile} />
            ))}
          </div>
        )}

        {/* Warnings */}
        {files.some((f) => f.warnings.length > 0) && (
          <div className="mt-3 p-3 bg-amber-50 border border-amber-100 rounded-xl text-xs text-amber-700 space-y-1">
            {files.flatMap((f) => f.warnings).map((w, i) => (
              <p key={i}>⚠ {w}</p>
            ))}
          </div>
        )}

        {/* Actions */}
        <div className="mt-8 space-y-3">
          <Button
            size="lg"
            onClick={handleContinue}
            disabled={!canContinue}
            loading={isProcessing}
            iconRight={<ChevronRight className="w-4 h-4" />}
            className="w-full"
          >
            {isProcessing
              ? `Extracting ${files.filter((f) => f.status === 'extracting').length} plan(s)…`
              : canContinue
              ? `Continue with ${successFiles.length} plan${successFiles.length !== 1 ? 's' : ''}`
              : 'Upload at least 1 plan to continue'}
          </Button>

          <div className="flex items-center gap-3">
            <div className="flex-1 border-t border-slate-200" />
            <span className="text-xs text-slate-400">or</span>
            <div className="flex-1 border-t border-slate-200" />
          </div>

          <Button
            size="lg"
            variant="secondary"
            loading={isLoadingDemo}
            onClick={loadDemoData}
            icon={<Sparkles className="w-4 h-4 text-indigo-500" />}
            className="w-full"
          >
            {isLoadingDemo ? 'Loading demo…' : 'Use Demo Data (Alex · 3 Plans Pre-Loaded)'}
          </Button>
        </div>

        {/* Info */}
        <div className="mt-6 flex gap-3 p-4 bg-blue-50 rounded-xl border border-blue-100">
          <AlertCircle className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-blue-700">
            <p className="font-medium mb-0.5">What is a Summary of Benefits and Coverage?</p>
            <p className="text-blue-600">
              SBCs are standardized 8-page documents your employer must provide for each plan.
              Find them in your open enrollment portal or HR system. Claude extracts deductibles,
              copays, drug tiers, and more — no manual entry required.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

function FileRow({
  file,
  onRemove,
}: {
  file: UploadedFile;
  onRemove: (id: string) => void;
}) {
  const statusConfig = {
    queued: { label: 'Queued', badgeVariant: 'default' as const },
    uploading: { label: 'Uploading…', badgeVariant: 'indigo' as const },
    extracting: { label: 'Extracting…', badgeVariant: 'indigo' as const },
    done: { label: file.plan?.name ?? 'Ready', badgeVariant: 'success' as const },
    error: { label: 'Error', badgeVariant: 'danger' as const },
  };

  const cfg = statusConfig[file.status];

  return (
    <div className={clsx(
      'bg-white border rounded-xl p-4 flex items-start gap-4 shadow-sm animate-slide-up',
      file.status === 'error' ? 'border-red-200' :
      file.status === 'done' ? 'border-emerald-100' : 'border-slate-100'
    )}>
      <div className="w-10 h-10 bg-red-50 rounded-lg flex items-center justify-center flex-shrink-0">
        <FileText className="w-5 h-5 text-red-400" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-slate-800 truncate">{file.name}</p>
        {file.status === 'done' && file.plan && (
          <p className="text-xs text-emerald-600 mt-0.5 font-medium">{file.plan.name} · {file.plan.carrier}</p>
        )}
        {file.status === 'error' && (
          <p className="text-xs text-red-500 mt-0.5">{file.errorMsg}</p>
        )}
        {(file.status === 'uploading' || file.status === 'extracting') && (
          <div className="mt-2 flex items-center gap-2">
            {file.status === 'extracting' ? (
              <Spinner size="sm" />
            ) : (
              <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-400 rounded-full transition-all"
                  role="progressbar"
                  aria-label="Upload progress"
                  data-progress={file.progress}
                  style={{ width: `${file.progress}%` }}
                />
              </div>
            )}
            <span className="text-xs text-slate-500">{cfg.label}</span>
          </div>
        )}
        {file.status === 'done' && (
          <div className="flex items-center gap-1.5 mt-1">
            <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
            <span className="text-xs text-emerald-600">Extracted · {Math.round((file.plan?.extractionConfidence ?? 0) * 100)}% confidence</span>
          </div>
        )}
      </div>
      <Badge variant={cfg.badgeVariant} size="sm">{file.status === 'done' ? '✓ Ready' : cfg.label}</Badge>
      {(file.status === 'done' || file.status === 'error') && (
        <button
          type="button"
          aria-label={`Remove ${file.name}`}
          onClick={() => onRemove(file.id)}
          className="p-1 text-slate-400 hover:text-slate-600"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
