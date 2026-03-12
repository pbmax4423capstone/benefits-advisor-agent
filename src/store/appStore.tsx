import { createContext, useContext, useReducer, ReactNode } from 'react';
import type {
  AppState,
  Plan,
  UserProfile,
  Recommendation,
  ChatMessage,
  AppStep,
} from '../types';

type Action =
  | { type: 'SET_STEP'; payload: AppStep }
  | { type: 'ADD_PLAN'; payload: Plan }
  | { type: 'UPDATE_PLAN'; payload: { id: string; updates: Partial<Plan> } }
  | { type: 'SET_PLANS'; payload: Plan[] }
  | { type: 'ADD_EXTRACTED_PLAN'; payload: { planId: string; data: unknown } }
  | { type: 'SET_USER_PROFILE'; payload: UserProfile }
  | { type: 'SET_RECOMMENDATION'; payload: Recommendation }
  | { type: 'SET_CHAT_CONTEXT'; payload: string }
  | { type: 'ADD_CHAT_MESSAGE'; payload: ChatMessage }
  | { type: 'UPDATE_CHAT_MESSAGE'; payload: { id: string; updates: Partial<ChatMessage> } }
  | { type: 'SET_EXTRACTING'; payload: boolean }
  | { type: 'SET_ANALYZING'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null }
  | { type: 'SET_USING_DEMO_DATA'; payload: boolean }
  | { type: 'RESET' };

// Extend AppState with integration-specific fields
interface ExtendedAppState extends AppState {
  extractedPlans: Record<string, unknown>;  // planId → raw ExtractedPlan for scoring engine
  chatContext: string;                       // Pre-formatted plan summary for chat API
}

const initialState: ExtendedAppState = {
  currentStep: 'landing',
  plans: [],
  extractedPlans: {},
  userProfile: null,
  recommendation: null,
  chatMessages: [],
  chatContext: '',
  isExtracting: false,
  isAnalyzing: false,
  error: null,
  usingDemoData: false,
};

function reducer(state: ExtendedAppState, action: Action): ExtendedAppState {
  switch (action.type) {
    case 'SET_STEP':
      return { ...state, currentStep: action.payload };
    case 'ADD_PLAN':
      return { ...state, plans: [...state.plans, action.payload] };
    case 'UPDATE_PLAN':
      return {
        ...state,
        plans: state.plans.map((p) =>
          p.id === action.payload.id ? { ...p, ...action.payload.updates } : p
        ),
      };
    case 'SET_PLANS':
      return { ...state, plans: action.payload };
    case 'ADD_EXTRACTED_PLAN':
      return {
        ...state,
        extractedPlans: {
          ...state.extractedPlans,
          [action.payload.planId]: action.payload.data,
        },
      };
    case 'SET_USER_PROFILE':
      return { ...state, userProfile: action.payload };
    case 'SET_RECOMMENDATION':
      return { ...state, recommendation: action.payload };
    case 'SET_CHAT_CONTEXT':
      return { ...state, chatContext: action.payload };
    case 'ADD_CHAT_MESSAGE':
      return { ...state, chatMessages: [...state.chatMessages, action.payload] };
    case 'UPDATE_CHAT_MESSAGE':
      return {
        ...state,
        chatMessages: state.chatMessages.map((m) =>
          m.id === action.payload.id ? { ...m, ...action.payload.updates } : m
        ),
      };
    case 'SET_EXTRACTING':
      return { ...state, isExtracting: action.payload };
    case 'SET_ANALYZING':
      return { ...state, isAnalyzing: action.payload };
    case 'SET_ERROR':
      return { ...state, error: action.payload };
    case 'SET_USING_DEMO_DATA':
      return { ...state, usingDemoData: action.payload };
    case 'RESET':
      return initialState;
    default:
      return state;
  }
}

interface AppContextValue {
  state: ExtendedAppState;
  dispatch: React.Dispatch<Action>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState as ExtendedAppState);
  return (
    <AppContext.Provider value={{ state, dispatch }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
