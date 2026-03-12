import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, X, ChevronRight, User, Pill, Stethoscope, AlertTriangle } from 'lucide-react';
import { useApp } from '../store/appStore';
import type { Doctor, Prescription, UserProfile, HealthUse } from '../types';
import { MOCK_PLANS } from '../data/mockPlans';
import Header from '../components/layout/Header';
import Button from '../components/ui/Button';
import Card, { CardHeader, CardTitle } from '../components/ui/Card';
import Badge from '../components/ui/Badge';

const DEMO_DOCTORS: Doctor[] = [
  {
    id: 'doc-1',
    name: 'Dr. Sarah Chen',
    specialty: 'Endocrinology',
    practice: 'Palo Alto Medical Foundation',
    visitsPerYear: 4,
    networkStatus: { 'plan-a': 'out-of-network', 'plan-b': 'in-network', 'plan-c': 'in-network' },
  },
  {
    id: 'doc-2',
    name: 'Dr. Marcus Webb',
    specialty: 'Cardiology',
    practice: 'Stanford Cardiology Group',
    visitsPerYear: 2,
    networkStatus: { 'plan-a': 'out-of-network', 'plan-b': 'in-network', 'plan-c': 'in-network' },
  },
];

const DEMO_RX: Prescription[] = [
  { id: 'rx-1', name: 'Metformin', dosage: '1000mg twice daily', refillsPerYear: 12, tierByPlan: { 'plan-a': 1, 'plan-b': 1, 'plan-c': 1 } },
  { id: 'rx-2', name: 'Jardiance', dosage: '25mg once daily', refillsPerYear: 12, tierByPlan: { 'plan-a': 3, 'plan-b': 2, 'plan-c': 3 } },
];

const ANTICIPATED_EVENTS = [
  'Planned surgery',
  'Pregnancy / childbirth',
  'Ongoing physical therapy',
  'Mental health therapy',
  'Cancer screening',
  'Elective procedure',
];

export default function Profile() {
  const navigate = useNavigate();
  const { state, dispatch } = useApp();

  const existing = state.userProfile;
  const [name, setName] = useState(existing?.name ?? 'Alex Martinez');
  const [age, setAge] = useState(existing?.age ?? 47);
  const [healthUse, setHealthUse] = useState<HealthUse>(existing?.expectedMedicalUse ?? 'medium');
  const [doctors, setDoctors] = useState<Doctor[]>(existing?.doctors ?? DEMO_DOCTORS);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>(existing?.prescriptions ?? DEMO_RX);
  const [events, setEvents] = useState<string[]>(existing?.anticipatedEvents ?? []);

  // Doctor form state
  const [showDoctorForm, setShowDoctorForm] = useState(false);
  const [newDoc, setNewDoc] = useState({ name: '', specialty: '', practice: '', visitsPerYear: 2 });

  // Rx form state
  const [showRxForm, setShowRxForm] = useState(false);
  const [newRx, setNewRx] = useState({ name: '', dosage: '', refillsPerYear: 12 });

  function addDoctor() {
    if (!newDoc.name || !newDoc.specialty) return;
    const networkStatus: Record<string, 'unknown'> = {};
    (state.plans.length > 0 ? state.plans : MOCK_PLANS).forEach((p) => { networkStatus[p.id] = 'unknown'; });
    setDoctors((prev) => [
      ...prev,
      { ...newDoc, id: crypto.randomUUID(), networkStatus },
    ]);
    setNewDoc({ name: '', specialty: '', practice: '', visitsPerYear: 2 });
    setShowDoctorForm(false);
  }

  function addRx() {
    if (!newRx.name) return;
    const tierByPlan: Record<string, 1> = {};
    (state.plans.length > 0 ? state.plans : MOCK_PLANS).forEach((p) => { tierByPlan[p.id] = 1; });
    setPrescriptions((prev) => [
      ...prev,
      { ...newRx, id: crypto.randomUUID(), tierByPlan },
    ]);
    setNewRx({ name: '', dosage: '', refillsPerYear: 12 });
    setShowRxForm(false);
  }

  function toggleEvent(evt: string) {
    setEvents((prev) =>
      prev.includes(evt) ? prev.filter((e) => e !== evt) : [...prev, evt]
    );
  }

  function handleContinue() {
    const profile: UserProfile = {
      name, age, tobaccoUser: false, expectedMedicalUse: healthUse,
      doctors, prescriptions, anticipatedEvents: events,
    };
    dispatch({ type: 'SET_USER_PROFILE', payload: profile });
    dispatch({ type: 'SET_STEP', payload: 'extraction' });
    navigate('/extraction');
  }

  const isValid = name.trim() && doctors.length > 0;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Header />
      <main className="flex-1 max-w-2xl mx-auto w-full px-4 sm:px-6 py-10">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-slate-900">Your Health Profile</h1>
          <p className="mt-1.5 text-slate-500">
            Tell us about your doctors and medications. This drives every cost estimate.
          </p>
        </div>

        {/* Personal Info */}
        <Card className="mb-5">
          <CardHeader>
            <CardTitle>
              <span className="flex items-center gap-2">
                <User className="w-4 h-4 text-indigo-500" /> About You
              </span>
            </CardTitle>
          </CardHeader>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="Your name"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Age</label>
              <input
                type="number"
                value={age}
                onChange={(e) => setAge(Number(e.target.value))}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                min={18} max={99}
              />
            </div>
          </div>
          <div className="mt-4">
            <label className="block text-sm font-medium text-slate-700 mb-2">Expected Medical Use</label>
            <div className="grid grid-cols-3 gap-2">
              {(['low', 'medium', 'high'] as HealthUse[]).map((level) => (
                <button
                  key={level}
                  onClick={() => setHealthUse(level)}
                  className={`py-2.5 px-3 rounded-lg border text-sm font-medium capitalize transition-all ${
                    healthUse === level
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                  }`}
                >
                  {level === 'low' ? '🌱 Low' : level === 'medium' ? '⚖️ Medium' : '🏥 High'}
                  <span className="block text-xs font-normal mt-0.5 text-current opacity-70">
                    {level === 'low' ? 'Rarely sick' : level === 'medium' ? 'Regular care' : 'Frequent care'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </Card>

        {/* Doctors */}
        <Card className="mb-5">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>
                <span className="flex items-center gap-2">
                  <Stethoscope className="w-4 h-4 text-teal-500" /> Your Doctors
                </span>
              </CardTitle>
              <Button size="sm" variant="secondary" icon={<Plus className="w-3.5 h-3.5" />} onClick={() => setShowDoctorForm(true)}>
                Add
              </Button>
            </div>
          </CardHeader>
          <div className="space-y-3">
            {doctors.map((doc) => (
              <div key={doc.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                <div>
                  <p className="text-sm font-medium text-slate-800">{doc.name}</p>
                  <p className="text-xs text-slate-500">{doc.specialty} · {doc.practice}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{doc.visitsPerYear} visits/year</p>
                </div>
                <button onClick={() => setDoctors((prev) => prev.filter((d) => d.id !== doc.id))}
                  className="p-1 text-slate-400 hover:text-red-500 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
            {doctors.length === 0 && (
              <p className="text-sm text-slate-400 text-center py-4">No doctors added yet</p>
            )}
          </div>
          {showDoctorForm && (
            <div className="mt-4 p-4 bg-indigo-50 rounded-lg border border-indigo-100 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <input value={newDoc.name} onChange={(e) => setNewDoc({ ...newDoc, name: e.target.value })}
                  placeholder="Doctor name" className="border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white" />
                <input value={newDoc.specialty} onChange={(e) => setNewDoc({ ...newDoc, specialty: e.target.value })}
                  placeholder="Specialty" className="border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white" />
                <input value={newDoc.practice} onChange={(e) => setNewDoc({ ...newDoc, practice: e.target.value })}
                  placeholder="Practice / Hospital" className="border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white" />
                <input type="number" value={newDoc.visitsPerYear} onChange={(e) => setNewDoc({ ...newDoc, visitsPerYear: Number(e.target.value) })}
                  placeholder="Visits/year" min={1} max={52} className="border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white" />
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={addDoctor}>Add Doctor</Button>
                <Button size="sm" variant="ghost" onClick={() => setShowDoctorForm(false)}>Cancel</Button>
              </div>
            </div>
          )}
        </Card>

        {/* Prescriptions */}
        <Card className="mb-5">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>
                <span className="flex items-center gap-2">
                  <Pill className="w-4 h-4 text-purple-500" /> Prescriptions
                </span>
              </CardTitle>
              <Button size="sm" variant="secondary" icon={<Plus className="w-3.5 h-3.5" />} onClick={() => setShowRxForm(true)}>
                Add
              </Button>
            </div>
          </CardHeader>
          <div className="space-y-3">
            {prescriptions.map((rx) => (
              <div key={rx.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                <div>
                  <p className="text-sm font-medium text-slate-800">{rx.name}</p>
                  <p className="text-xs text-slate-500">{rx.dosage} · {rx.refillsPerYear} refills/year</p>
                </div>
                <button onClick={() => setPrescriptions((prev) => prev.filter((r) => r.id !== rx.id))}
                  className="p-1 text-slate-400 hover:text-red-500 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
            {prescriptions.length === 0 && (
              <p className="text-sm text-slate-400 text-center py-4">No prescriptions added yet</p>
            )}
          </div>
          {showRxForm && (
            <div className="mt-4 p-4 bg-purple-50 rounded-lg border border-purple-100 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <input value={newRx.name} onChange={(e) => setNewRx({ ...newRx, name: e.target.value })}
                  placeholder="Medication name" className="border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white" />
                <input value={newRx.dosage} onChange={(e) => setNewRx({ ...newRx, dosage: e.target.value })}
                  placeholder="Dosage (e.g. 10mg)" className="border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white" />
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={addRx}>Add Medication</Button>
                <Button size="sm" variant="ghost" onClick={() => setShowRxForm(false)}>Cancel</Button>
              </div>
            </div>
          )}
        </Card>

        {/* Anticipated Events */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>
              <span className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" /> Anticipated Events
                <Badge variant="default" size="sm">Optional</Badge>
              </span>
            </CardTitle>
          </CardHeader>
          <p className="text-sm text-slate-500 mb-3">
            Select any major health events you expect in the next 12 months:
          </p>
          <div className="flex flex-wrap gap-2">
            {ANTICIPATED_EVENTS.map((evt) => (
              <button
                key={evt}
                onClick={() => toggleEvent(evt)}
                className={`text-sm px-3 py-1.5 rounded-full border transition-all ${
                  events.includes(evt)
                    ? 'border-amber-400 bg-amber-50 text-amber-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                }`}
              >
                {events.includes(evt) ? '✓ ' : ''}{evt}
              </button>
            ))}
          </div>
        </Card>

        <Button
          size="xl"
          onClick={handleContinue}
          disabled={!isValid}
          iconRight={<ChevronRight className="w-5 h-5" />}
          className="w-full"
        >
          Review Extracted Plan Data
        </Button>
      </main>
    </div>
  );
}
