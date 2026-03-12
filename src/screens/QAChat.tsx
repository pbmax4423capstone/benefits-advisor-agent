import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Send, Bot, User, Sparkles, ArrowLeft, TrendingDown, AlertCircle } from 'lucide-react';
import { useApp } from '../store/appStore';
import { MOCK_PLANS, MOCK_RECOMMENDATION } from '../data/mockPlans';
import { sendChatMessage as sendChatAPI, buildUserSummary } from '../services/api';
import { formatCurrency } from '../utils/costCalculator';
import type { ChatMessage } from '../types';
import Header from '../components/layout/Header';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';

const SUGGESTED_QUESTIONS = [
  'What if I have a hospital stay this year?',
  'What if Dr. Chen leaves the network?',
  'What if I need surgery?',
  'How much would I save with an HSA on Plan A?',
  'What happens if I reach my out-of-pocket max?',
  'Which plan is best if I get pregnant?',
];

// Pre-seeded responses for demo — replace with Claude API call
const DEMO_RESPONSES: Record<string, { content: string; hasCostImpact?: boolean }> = {
  'hospital': {
    hasCostImpact: true,
    content: `Great question. Here's how a typical inpatient hospital stay (3 nights, estimated $18,000 billed) would affect each plan:

**Plan A (HDHP Basic)**
- You've likely already met your $3,000 deductible through your medications
- You'd pay 20% coinsurance = ~$3,000 toward hospital stay
- Still below your $5,500 OOP max — so you absorb most of it

**Plan B (PPO Select) ← Still Recommended**
- $250 per-admission copay, then 20% coinsurance
- With prior spending, likely near OOP max (~$4,500) before hospital
- Estimated new cost: $250–$800 depending on prior year claims
- **Net result: Plan B still wins by ~$1,400 even with a hospital stay**

**Plan C (Gold PPO+)**
- $150 per-admission + 10% coinsurance
- Better coinsurance rate, but higher drug costs still dominate
- Still the most expensive option annually

**Bottom line:** A single hospital stay does not change the recommendation. Plan B remains the best choice.`,
  },
  'dr. chen': {
    hasCostImpact: true,
    content: `If Dr. Chen left the BlueCross PPO Select network, it would change the analysis:

**Impact on Plan B**
- You'd pay 50% coinsurance (OON) for endocrinology visits vs. $45 copay
- 4 visits × ~$400/visit × 50% = ~$800 in OON specialist costs
- Annual Plan B total would increase from $6,146 → **~$6,746**

**Does the recommendation change?**
- Plan A would then be: $7,986 (unchanged)
- Plan B (with OON Chen): $6,746
- Plan C: $8,748

**Plan B still wins by $1,240/year.** The Jardiance tier advantage is so significant that Plan B remains the best choice even if Dr. Chen becomes out-of-network.

**What you should do:** Call BlueCross member services (800-XXX-XXXX) to confirm Dr. Chen's current network status before enrolling. Formulary and network directories can change between when this PDF was published and enrollment.`,
  },
  'surgery': {
    hasCostImpact: true,
    content: `For elective surgery (e.g., knee replacement, estimated $32,000 billed):

**Under Plan B (Recommended)**
- $250 admission copay
- 20% coinsurance after deductible
- OOP Max: $4,500 — you'd hit this ceiling
- **Your maximum exposure: $4,500 total for the year (after which everything is covered)**

**Under Plan A (HDHP)**
- $3,000 deductible, then 20% coinsurance
- OOP Max: $5,500
- **Maximum exposure: $5,500**

**Under Plan C (Gold PPO+)**
- $150 admission + 10% coinsurance
- OOP Max: $3,500 — lowest exposure
- **But: Total annual cost is still highest due to premium + Jardiance**

If major surgery is highly likely this year, Plan C's $3,500 OOP max starts to look more competitive. However, you'd need to reach $2,748 in additional medical costs beyond Plan B's scenario before Plan C wins overall.

**Revised recommendation with planned surgery:** Plan B still narrowly wins, but worth a second look at Plan C if surgery is near-certain.`,
  },
  'hsa': {
    content: `Good thinking. Plan A (HDHP Basic) is the only HSA-eligible plan of the three.

**HSA math for Alex:**
- 2024 HSA contribution limit (individual): $4,150
- Tax savings at 24% bracket: ~$996/year
- If you max-contribute and invest, that's a meaningful benefit

**Even with HSA savings:**
- Plan A total: $7,986 − $996 HSA tax savings = **$6,990 effective cost**
- Plan B total: $6,146

Plan B is still $844/year cheaper than Plan A with a maxed HSA. The OON specialist and Tier 3 Jardiance costs are simply too large to overcome with tax savings alone.

**However,** if you're healthy next year (no hospitalizations, fewer specialist visits), the HSA advantage could flip the comparison. The HDHP with HSA is a strong long-term wealth-building tool for people with lower medical use.

**Key caveat:** You cannot contribute to an HSA if you're enrolled in any other non-HDHP coverage (e.g., spouse's plan). Verify your eligibility before choosing Plan A.`,
  },
  'out-of-pocket': {
    content: `Once you hit your out-of-pocket maximum, the plan pays 100% of covered services for the rest of the plan year. Nothing more comes out of your pocket (for in-network care).

**Your OOP Maxes:**
- Plan A: $5,500 individual
- Plan B: $4,500 individual ← Recommended
- Plan C: $3,500 individual

**For Alex's situation:**
Your estimated costs under Plan B fall well below the $4,500 OOP max (~$1,130 in non-premium costs). You'd only hit the OOP max if you had a major medical event — hospitalization, surgery, etc.

**What counts toward OOP max:** Deductibles, copays, and coinsurance for covered services.
**What does NOT count:** Premiums, balance-billed charges (OON), costs for non-covered services.

If you anticipate hitting your OOP max, Plan C's $3,500 cap becomes more attractive — but only if total costs (including premium) still come out ahead.`,
  },
  'pregnant': {
    hasCostImpact: true,
    content: `Pregnancy dramatically changes the cost calculus. Here's how each plan handles maternity:

**Typical pregnancy cost (uncomplicated vaginal delivery):**
- Billed amount: ~$15,000–25,000
- All ACA-compliant plans cover maternity as essential health benefits

**Plan B (Current recommendation):**
- $800 deductible, then 20% coinsurance
- With prenatal visits and delivery, you'd likely hit OOP max: **$4,500 cap**
- Annual total with pregnancy: $5,016 premium + $4,500 OOP = **$9,516**

**Plan C (Gold PPO+):**
- $500 deductible, 10% coinsurance
- OOP Max: $3,500 — much lower exposure
- Annual total with pregnancy: $6,936 premium + $3,500 OOP = **$10,436**

**Plan A (HDHP):**
- Full $3,000 deductible first, then 20% coinsurance
- OOP Max: $5,500
- Annual total: $2,304 premium + $5,500 OOP = **$7,804**

⚠️ **If pregnancy is planned, Plan A or Plan B become much closer.** Plan A could actually win on total cost, though OON maternity care adds risk.

**Recommendation if pregnant:** Strongly reconsider Plan B vs Plan A. Verify your OB-GYN's network status across all plans before deciding.`,
  },
};

function getResponse(input: string): { content: string; hasCostImpact?: boolean } {
  const lower = input.toLowerCase();
  if (lower.includes('hospital')) return DEMO_RESPONSES['hospital'];
  if (lower.includes('dr. chen') || lower.includes('chen') || lower.includes('network')) return DEMO_RESPONSES['dr. chen'];
  if (lower.includes('surgery')) return DEMO_RESPONSES['surgery'];
  if (lower.includes('hsa')) return DEMO_RESPONSES['hsa'];
  if (lower.includes('out-of-pocket') || lower.includes('oop') || lower.includes('maximum')) return DEMO_RESPONSES['out-of-pocket'];
  if (lower.includes('pregnan') || lower.includes('baby') || lower.includes('maternity')) return DEMO_RESPONSES['pregnant'];

  return {
    content: `That's a great question about your benefits. Based on your profile and the three plans analyzed:

**Plan B (BlueCross PPO Select) remains the recommended choice** for your situation with Dr. Chen in-network and Jardiance at Tier 2.

For this specific scenario, the key factors to consider are:
- Your current estimated annual cost under Plan B: ${formatCurrency(MOCK_RECOMMENDATION.rankedPlans[0].costEstimate.totalEstimatedCost)}
- Savings vs. the next best option: ${formatCurrency(MOCK_RECOMMENDATION.topPickSavings)}/year

For a detailed answer to this scenario, I'd recommend verifying with your carrier directly or running this through your HR benefits portal.

> 💡 *In a full implementation, this question would be answered by Claude with real-time scenario modeling using your extracted plan data.*`,
  };
}

function formatMarkdown(text: string): JSX.Element {
  const lines = text.split('\n');
  return (
    <>
      {lines.map((line, i) => {
        if (line.startsWith('**') && line.endsWith('**')) {
          return <p key={i} className="font-bold text-slate-900 mt-3 mb-1">{line.slice(2, -2)}</p>;
        }
        if (line.startsWith('- ') || line.startsWith('* ')) {
          return <li key={i} className="ml-4 text-slate-700">{line.slice(2)}</li>;
        }
        if (line.startsWith('> ')) {
          return <blockquote key={i} className="border-l-2 border-indigo-300 pl-3 text-slate-500 italic my-2">{line.slice(2)}</blockquote>;
        }
        if (line.startsWith('⚠️')) {
          return <p key={i} className="bg-amber-50 border border-amber-100 rounded p-2 text-amber-700 text-sm my-2">{line}</p>;
        }
        if (line === '') return <br key={i} />;
        // Bold inline
        const parts = line.split(/(\*\*[^*]+\*\*)/g);
        return (
          <p key={i} className="text-slate-700">
            {parts.map((part, j) =>
              part.startsWith('**') && part.endsWith('**')
                ? <strong key={j} className="font-semibold text-slate-900">{part.slice(2, -2)}</strong>
                : part
            )}
          </p>
        );
      })}
    </>
  );
}

export default function QAChat() {
  const navigate = useNavigate();
  const { state, dispatch } = useApp();
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const rec = state.recommendation ?? MOCK_RECOMMENDATION;

  // Seed initial assistant message
  const initialMessages: ChatMessage[] = state.chatMessages.length > 0
    ? state.chatMessages
    : [{
        id: 'welcome',
        role: 'assistant',
        content: `I've analyzed your 3 plans and recommended **${rec.rankedPlans[0].planName}** — saving you an estimated **${formatCurrency(rec.topPickSavings)}/year**.

What would you like to explore? You can ask about specific scenarios ("What if I have a hospital stay?"), network questions ("Is my cardiologist covered?"), or cost comparisons ("What's the drug cost difference?").`,
        timestamp: new Date(),
      }];

  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  async function sendMessage(text: string) {
    if (!text.trim() || isTyping) return;

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text.trim(),
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    let replyContent: string;

    try {
      // Build conversation history (exclude welcome message)
      const history = messages
        .filter((m) => m.id !== 'welcome')
        .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));

      // Build plan context — prefer stored chatContext, fallback to inline summary
      const planContext =
        state.chatContext ||
        rec.rankedPlans
          .map(
            (rp, i) =>
              `${i + 1}. ${rp.planName} — est. $${rp.costEstimate.totalAnnual.toLocaleString()}/yr`
          )
          .join('\n');

      // Build user summary from profile
      const userSummary = state.userProfile
        ? buildUserSummary(state.userProfile, rec)
        : 'No profile available.';

      const reply = await sendChatAPI({
        message: text.trim(),
        history,
        planContext,
        userSummary,
        topPick: rec.rankedPlans[0]?.planName ?? 'the recommended plan',
        topPickSavings: rec.topPickSavings ?? 0,
      });

      replyContent = reply;
    } catch {
      // Fallback to local demo responses when API is unavailable
      const fallback = getResponse(text);
      replyContent = fallback.content;
    }

    const assistantMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'assistant',
      content: replyContent,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, assistantMsg]);
    setIsTyping(false);

    // Sync to store
    dispatch({ type: 'ADD_CHAT_MESSAGE', payload: userMsg });
    dispatch({ type: 'ADD_CHAT_MESSAGE', payload: assistantMsg });
  }

  function handleSuggestion(q: string) {
    sendMessage(q);
    inputRef.current?.focus();
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Header />
      <main className="flex-1 flex flex-col max-w-3xl mx-auto w-full px-4 sm:px-6 py-6 gap-4">

        {/* Context Banner */}
        <div className="bg-indigo-50 rounded-xl p-4 border border-indigo-100 flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Badge variant="indigo" icon={<Sparkles className="w-3 h-3" />}>
                Context-Aware
              </Badge>
              <Badge variant="success" size="sm">
                {rec.rankedPlans[0]?.planName ?? 'Top Plan'} Recommended
              </Badge>
            </div>
            <p className="text-sm text-indigo-700">
              Asking about your {rec.rankedPlans.length} plans{state.userProfile ? `, ${state.userProfile.name}'s profile` : ''}, and estimated costs.
              Every answer references your specific situation.
            </p>
          </div>
          <button
            onClick={() => navigate('/recommendation')}
            className="flex items-center gap-1 text-xs text-indigo-500 hover:text-indigo-700 flex-shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back
          </button>
        </div>

        {/* Suggested Questions */}
        <div>
          <p className="text-xs font-medium text-slate-500 mb-2">Suggested questions:</p>
          <div className="flex flex-wrap gap-2">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                onClick={() => handleSuggestion(q)}
                disabled={isTyping}
                className="text-xs bg-white border border-slate-200 text-slate-600 rounded-full px-3 py-1.5 hover:border-indigo-300 hover:text-indigo-600 transition-colors disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Chat Messages */}
        <div className="flex-1 space-y-4 overflow-y-auto min-h-0 max-h-[calc(100vh-380px)]">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-3 animate-slide-up ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
            >
              {/* Avatar */}
              <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                msg.role === 'user'
                  ? 'bg-indigo-600'
                  : 'bg-white border border-slate-200 shadow-sm'
              }`}>
                {msg.role === 'user'
                  ? <User className="w-4 h-4 text-white" />
                  : <Bot className="w-4 h-4 text-indigo-600" />}
              </div>

              {/* Bubble */}
              <div className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                msg.role === 'user'
                  ? 'bg-indigo-600 text-white rounded-tr-sm'
                  : 'bg-white border border-slate-100 shadow-sm rounded-tl-sm'
              }`}>
                {msg.role === 'user' ? (
                  <p className="text-sm">{msg.content}</p>
                ) : (
                  <div className="text-sm space-y-1 prose prose-sm max-w-none">
                    {formatMarkdown(msg.content)}
                  </div>
                )}
                <p className={`text-xs mt-2 ${msg.role === 'user' ? 'text-indigo-200' : 'text-slate-400'}`}>
                  {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
            </div>
          ))}

          {/* Typing Indicator */}
          {isTyping && (
            <div className="flex gap-3 animate-fade-in">
              <div className="w-8 h-8 rounded-full bg-white border border-slate-200 shadow-sm flex items-center justify-center flex-shrink-0">
                <Bot className="w-4 h-4 text-indigo-600" />
              </div>
              <div className="bg-white border border-slate-100 shadow-sm rounded-2xl rounded-tl-sm px-4 py-3">
                <div className="flex gap-1 items-center h-5">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="w-2 h-2 bg-slate-300 rounded-full animate-bounce"
                      style={{ animationDelay: `${i * 150}ms` }}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-3 flex items-center gap-3">
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && sendMessage(input)}
            placeholder="Ask about your plans — e.g. 'What if I have a hospital stay?'"
            className="flex-1 text-sm focus:outline-none text-slate-800 placeholder-slate-400 bg-transparent"
            disabled={isTyping}
          />
          <Button
            size="sm"
            onClick={() => sendMessage(input)}
            disabled={!input.trim() || isTyping}
            icon={<Send className="w-3.5 h-3.5" />}
            className="flex-shrink-0"
          >
            Send
          </Button>
        </div>

        {/* Disclaimer */}
        <div className="flex items-start gap-2">
          <AlertCircle className="w-3.5 h-3.5 text-slate-300 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-slate-400 leading-relaxed">
            Responses are based on extracted plan data and your profile. AI explains and models scenarios —
            all math is deterministic. Verify network status and formulary tiers with your carrier before enrolling.
          </p>
        </div>
      </main>
    </div>
  );
}
