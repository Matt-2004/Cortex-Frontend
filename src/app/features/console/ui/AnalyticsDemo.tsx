/**
 * Displays sample analytics on Overview when enabled in personal Console
 * preferences so users can preview the conversation charts.
 */
import { useConsoleDates } from "@/app/features/console/hooks/useConsoleDates";
import { Badge, SectionHeader, textareaLook } from "./consoleUi";

const samples = [
  {
    daily: [126, 174, 153, 212, 246, 181, 156],
    missed: 72,
    topics: { Shipping: 38, Returns: 26, Payments: 21, Other: 15 },
    gaps: { "Do you ship internationally?": 24, "Can I return a sale item?": 18, "Can I pay with KBZPay?": 12 },
  },
  {
    daily: [42, 58, 75, 63, 52, 30, 40],
    missed: 36,
    topics: { Billing: 45, "Sign-in": 27, Integrations: 18, Other: 10 },
    gaps: { "Can I pay annually?": 14, "How do I reset two-factor authentication?": 9, "Is there a free trial?": 6 },
  },
];

// Keep fixtures separate from live usage. Drafts disappear on organization change.
export const AnalyticsDemo = ({ organizationId }: { organizationId?: string }) => {
  const { weekday } = useConsoleDates();
  const index = organizationId
    ? organizationId.charCodeAt(organizationId.length - 1) % samples.length
    : 0;
  const { daily, missed, topics, gaps } = samples[index];
  const total = daily.reduce((sum, value) => sum + value, 0);
  const rate = ((1 - missed / total) * 100).toFixed(1);

  return (
    <section
      aria-labelledby="overview-analytics"
      className="border-t border-brand-ink/10 pt-8"
    >
      <SectionHeader
        id="overview-analytics"
        title="Conversation analytics"
        actions={<Badge tone="accent">Demo</Badge>}
        description="Sample week only. These numbers and questions are fictional."
      />
      <div className="grid gap-8 py-2 text-sm @2xl:grid-cols-[2fr_1fr]">
        <div className="rounded-box border border-brand-ink/10 p-4">
          <h3 className="text-sm font-semibold text-brand-ink">Daily questions</h3>
          <p className="mt-1 text-xs text-brand-ink-muted">
            {total.toLocaleString()} questions · {rate}% answered · {missed} unanswered
          </p>
          <ol className="mt-4 flex items-end gap-1 overflow-x-auto text-center text-xs tabular-nums">
            {daily.map((count, i) => (
              <li className="min-w-fit flex-1" key={i}>
                {count}
                <div
                  className="mx-auto my-2 w-2/3 max-w-12 rounded-t-control bg-brand-teal"
                  style={{ height: (112 * count) / Math.max(...daily) }}
                />
                {weekday(i)}
              </li>
            ))}
          </ol>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-brand-ink">Top topics</h3>
          {Object.entries(topics).map(([topic, share]) => (
            <div key={topic} className="mt-3">
              <div className="flex justify-between gap-2 text-[13px]">
                <span>{topic}</span>
                <span className="tabular-nums text-brand-ink-muted">{share}%</span>
              </div>
              <div className="mt-1.5 h-1.5 rounded-full bg-brand-wash">
                <div className="h-full rounded-full bg-brand-teal" style={{ width: share + "%" }} />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-6 border-t border-brand-ink/10 pt-5 text-sm">
        <h3 className="mb-2 text-sm font-semibold text-brand-ink">
          Most frequent unanswered questions
        </h3>
        {Object.entries(gaps).map(([question, count]) => (
          <details key={question} className="border-t border-brand-ink/10 py-3">
            <summary className="cursor-pointer text-[13px] text-brand-ink">
              <span className="float-right ml-3 text-xs text-brand-ink-muted tabular-nums">
                {count} asks
              </span>
              {question}
            </summary>
            <label className="mt-3 block text-xs text-brand-ink-muted">
              Demo answer · Drafts are discarded when you switch organizations or leave this page.
              <textarea
                className={textareaLook + " mt-2 min-h-[72px]"}
                placeholder="Draft an answer…"
              />
            </label>
          </details>
        ))}
      </div>
    </section>
  );
};
