import React, { useEffect, useState, useRef } from 'react';
import { Sparkles, Send, Bot, User, TrendingUp, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { businessService } from '../services/business.service';
import { getApiErrorMessage } from '../services/api';
import { formatINR } from '../utils/formatters';
import { PageHeader } from '../components/common/PageHelpers';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';

const samplePrompts = [
  'Store par kitna oil rakha hai?',
  'Aaj kitna oil supply hua?',
  'Kitne buyers ne payment ki aur kitni baaki hai?',
  'Aage se company se kitna oil aane wala hai?',
  'Company ko kitni payment de di hai?',
  'Is month kitna profit hua?',
  'Which oils need reordering?',
];

export default function AIAssistant() {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        'Namaste! Main MotoDesk AI hoon. Aap mujhse Hindi, Hinglish ya English mein pooch sakte hain ki store mein kitna oil rakha hai, kitna supply hua, kitni payment aayi/baaki hai, aur company se kitna oil aane wala hai ya company ko kitni payment de di hai.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [insights, setInsights] = useState(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    businessService
      .getAiInsights()
      .then(setInsights)
      .catch(() => {});
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async (text) => {
    const q = (text ?? input).trim();
    if (!q || loading) return;

    const userMsg = { role: 'user', content: q };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const res = await businessService.askAi({
        message: q,
        history: nextHistory.slice(-6),
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.answer,
          dataUsed: res.dataUsed,
          mode: res.mode,
        },
      ]);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'AI query failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Business Assistant"
        description="Ask questions in Hindi or English backed securely by live PostgreSQL shop data"
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Chat Interface */}
        <Card className="lg:col-span-8 flex flex-col h-[620px]">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[var(--accent-color)]" />
              <CardTitle>MotoDesk Copilot (Read-Only Safe Mode)</CardTitle>
            </div>
            <Badge tone={insights?.aiConfigured ? 'success' : 'info'}>
              {insights?.aiConfigured ? 'OpenAI Connected' : 'Smart Live DB Mode'}
            </Badge>
          </CardHeader>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {m.role === 'assistant' && (
                  <div className="h-8 w-8 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-color)] flex items-center justify-center shrink-0">
                    <Bot className="h-4 w-4" />
                  </div>
                )}
                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-3 text-xs sm:text-sm whitespace-pre-line leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[var(--accent-color)] text-white'
                      : 'bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)]'
                  }`}
                >
                  {m.content}
                  {m.dataUsed?.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-[var(--border-subtle)] flex flex-wrap gap-1">
                      {m.dataUsed.map((fn) => (
                        <span
                          key={fn}
                          className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--bg-surface)] text-[var(--text-muted)]"
                        >
                          {fn}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                {m.role === 'user' && (
                  <div className="h-8 w-8 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <Bot className="h-4 w-4 animate-pulse text-[var(--accent-color)]" />
                Checking live shop records...
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Quick prompts + Input */}
          <div className="p-3 border-t border-[var(--border-subtle)] space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              {samplePrompts.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => sendMessage(p)}
                  className="text-[11px] px-2.5 py-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                >
                  {p}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
              className="flex gap-2"
            >
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask in Hindi or English (e.g. Aaj kitni sale hui?)..."
              />
              <Button type="submit" disabled={loading || !input.trim()}>
                <Send className="h-4 w-4" />
                Ask
              </Button>
            </form>
          </div>
        </Card>

        {/* Live Business Insights Panel */}
        <div className="lg:col-span-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-emerald-400" />
                Daily Business Summary
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              {insights ? (
                <>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">Today's Oil Supply</span>
                    <span className="font-bold tabular-nums">
                      {formatINR(insights.today?.combinedSalesToday)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">Buyer Payment Pending</span>
                    <span className="font-bold tabular-nums text-amber-400">
                      {formatINR(insights.pendingPayments?.totalOutstandingAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">Incoming Oil from Company</span>
                    <span className="font-bold tabular-nums text-sky-400">
                      {insights.incomingStock?.totalPendingUnits} units
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">Paid to Companies</span>
                    <span className="font-bold tabular-nums text-emerald-400">
                      {formatINR(insights.incomingStock?.companyTotalPaid)}
                    </span>
                  </div>
                </>
              ) : (
                <p className="text-[var(--text-muted)]">Loading insights...</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-400" />
                AI Reorder Suggestions
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              {insights?.reorderRecommendations?.length ? (
                insights.reorderRecommendations.map((r) => (
                  <div
                    key={r.sku}
                    className="p-2.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex justify-between items-center gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-medium truncate">{r.name}</p>
                      <p className="text-[10px] text-[var(--text-muted)]">
                        Left: {r.availableQty} (min {r.minStockLevel})
                      </p>
                    </div>
                    <Badge tone="warning">Order {r.suggestedOrderQty}</Badge>
                  </div>
                ))
              ) : (
                <p className="text-xs text-emerald-400">All products are well stocked.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
