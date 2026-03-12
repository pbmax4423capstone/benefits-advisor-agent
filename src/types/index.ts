export type PlanType = 'HMO' | 'PPO' | 'HDHP' | 'EPO';
export type HealthUse = 'low' | 'medium' | 'high';
export type ConfidenceLevel = 'high' | 'medium' | 'low';
export type NetworkStatus = 'in-network' | 'out-of-network' | 'unknown';
export type AppStep =
  | 'landing'
  | 'upload'
  | 'profile'
  | 'extraction'
  | 'comparison'
  | 'recommendation'
  | 'chat';

export interface DrugTier {
  copayRetail: number;
  label: string;
}

export interface Plan {
  id: string;
  name: string;
  shortName: string;
  type: PlanType;
  carrier: string;
  fileName: string;
  monthlyPremium: number;
  deductible: { individual: number; family: number };
  outOfPocketMax: { individual: number; family: number };
  coinsurance: number; // percentage patient pays after deductible, e.g. 0.20
  copays: {
    primaryCare: number;
    specialist: number;
    urgentCare: number;
    emergencyRoom: number;
    preventive: number;
  };
  hospitalStay: { perAdmission: number; coinsurance: number };
  drugTiers: {
    tier1: DrugTier;
    tier2: DrugTier;
    tier3: DrugTier;
    tier4: DrugTier;
  };
  network: string;
  color: string; // tailwind color for visual differentiation
  extractionConfidence: number; // 0–1
  uploaded: boolean;
  extracted: boolean;
}

export interface Doctor {
  id: string;
  name: string;
  specialty: string;
  practice: string;
  visitsPerYear: number;
  networkStatus: Record<string, NetworkStatus>;
}

export interface Prescription {
  id: string;
  name: string;
  dosage: string;
  refillsPerYear: number;
  tierByPlan: Record<string, 1 | 2 | 3 | 4>;
}

export interface UserProfile {
  name: string;
  age: number;
  tobaccoUser: boolean;
  expectedMedicalUse: HealthUse;
  doctors: Doctor[];
  prescriptions: Prescription[];
  anticipatedEvents: string[];
}

export interface CostBreakdownItem {
  category: string;
  label: string;
  amount: number;
  note: string;
}

export interface PlanCostEstimate {
  planId: string;
  planName: string;
  annualPremium: number;
  estimatedDeductible: number;
  estimatedDrugCosts: number;
  estimatedCopays: number;
  totalEstimatedCost: number;
  breakdown: CostBreakdownItem[];
}

export interface RankedPlan {
  rank: number;
  planId: string;
  planName: string;
  planShortName: string;
  planColor: string;
  costEstimate: PlanCostEstimate;
  pros: string[];
  cons: string[];
  keyInsight: string;
  savingsVsWorst?: number;
}

export interface Recommendation {
  rankedPlans: RankedPlan[];
  topPickId: string;
  topPickSavings: number;
  reasoning: string;
  assumptions: string[];
  confidenceLevel: ConfidenceLevel;
  confidenceScore: number; // 0–100
  disclaimer: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  isLoading?: boolean;
  costScenario?: PlanCostEstimate[];
}

export interface AppState {
  currentStep: AppStep;
  plans: Plan[];
  userProfile: UserProfile | null;
  recommendation: Recommendation | null;
  chatMessages: ChatMessage[];
  isExtracting: boolean;
  isAnalyzing: boolean;
  error: string | null;
  usingDemoData: boolean;
}
