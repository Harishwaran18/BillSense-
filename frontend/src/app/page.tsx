import {
  ArrowRight,
  BadgeCheck,
  Braces,
  Check,
  CircleDollarSign,
  FileSearch,
  FileSignature,
  Gauge,
  Lock,
  Radar,
  Repeat,
  ScanLine,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  UploadCloud,
  Workflow,
} from "lucide-react";

import { DemoButton } from "@/components/demo-button";
import { SamplePicker } from "@/components/sample-picker";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";

const stats = [
  { value: "$41", label: "median monthly leak in the sample set", note: "Across 4 real-shaped bills" },
  { value: "9", label: "distinct issues found on one phone bill", note: "Duplicates, fees, add-ons, rate" },
  { value: "5 min", label: "from upload to a sendable script", note: "No spreadsheet required" },
  { value: "27", label: "plans benchmarked out of the box", note: "Telecom, utility, insurance, subscription" },
];

const steps = [
  {
    number: "01",
    title: "Drop in the bill",
    copy: "PDF or text, up to 15 MB. We pull the text layer, keep the original encrypted, and return a signed, expiring download link.",
    icon: UploadCloud,
  },
  {
    number: "02",
    title: "Every line gets checked",
    copy: "Structured extraction validates each charge, then rules catch arithmetic errors, duplicates, junk fees, zombie add-ons, and above-market rates.",
    icon: ScanLine,
  },
  {
    number: "03",
    title: "Send the document",
    copy: "Get a line-item diff, ranked alternatives from the published catalog, a negotiation script, and a cancellation letter. Copy, download, done.",
    icon: FileSignature,
  },
];

const catches = [
  {
    tag: "Billing error",
    title: "A total that doesn't add up",
    copy: "Line items sum to $147.86 but the statement charges $157.86. We isolate the $10.00 and write the dispute.",
    icon: CircleDollarSign,
  },
  {
    tag: "Duplicate charge",
    title: "The same add-on twice",
    copy: "Two identical cloud-storage lines at $4.99. We flag both the duplicate and the zombie subscription behind it.",
    icon: Repeat,
  },
  {
    tag: "Better rate",
    title: "A published plan you qualify for",
    copy: "Comparable unlimited plans start at $40. We show the spread and ask for the rate without changing your coverage.",
    icon: TrendingDown,
  },
  {
    tag: "Avoidable fee",
    title: "Fees that disappear when you ask",
    copy: "Paper bill, late payment, meter reading, admin. Each gets a specific reversal ask with the amount attached.",
    icon: FileSearch,
  },
];

const craft = [
  { icon: Braces, title: "Schema-checked extraction", copy: "Every parse is validated before a single rule runs. Bad output fails loudly, not silently." },
  { icon: Workflow, title: "Traceable pipeline", copy: "A trace ID follows each job from upload through OCR, extraction, rules, and documents." },
  { icon: ShieldCheck, title: "Private by construction", copy: "Signed downloads expire, account numbers are masked, and bills delete on request." },
  { icon: Radar, title: "Monitoring that survives", copy: "Pro accounts re-check historical bills and surface new savings as alerts, not a one-off report." },
];

const faqs = [
  {
    q: "How does BillSense actually find savings?",
    a: "We extract every printed charge into structured line items, verify the arithmetic, compare recurring spend against a published plan catalog with service-type and feature matching, and apply fee/add-on rules. Each finding carries a confidence score and the evidence behind it.",
  },
  {
    q: "Do I need an OpenAI key?",
    a: "No. The deterministic parser and rules engine run the full demo. If you configure an OpenAI-compatible key, extraction and negotiation drafting upgrade to an LLM with schema validation and a deterministic fallback.",
  },
  {
    q: "What happens to my bill?",
    a: "The file is stored under an unguessable key with encryption at rest in S3 or on local disk in development. Downloads use short-lived HMAC-signed links, and account numbers are masked to the last four characters.",
  },
  {
    q: "Is this financial advice?",
    a: "No. BillSense is a document-auditing tool. It surfaces likely errors and published alternatives so you can make your own decision. Always confirm plan terms with the provider.",
  },
];

export default function HomePage() {
  return (
    <div>
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 grid-paper opacity-70" aria-hidden />
        <div className="pointer-events-none absolute -top-40 right-[-10%] h-[520px] w-[520px] rounded-full bg-mint/45 blur-3xl" aria-hidden />
        <div className="page relative grid gap-14 pb-16 pt-14 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:pb-24 lg:pt-20">
          <div className="animate-rise">
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-paper/70 px-3 py-1.5 text-[11px] font-semibold text-slate-ink">
              <Sparkles className="size-3.5 text-pine" />
              AI bill audit · line items, not vibes
            </span>
            <h1 className="display mt-6 max-w-2xl text-[clamp(2.7rem,5.4vw,4.9rem)] font-semibold leading-[0.98] text-ink">
              Find the <span className="mark whitespace-nowrap">$40 a month</span> you&apos;re losing.
            </h1>
            <p className="mt-6 max-w-xl text-[16px] leading-relaxed text-slate-ink">
              Upload a utility, telecom, insurance, or subscription bill. BillSense parses every line,
              benchmarks it against published plans, flags billing errors and zombie add-ons, then writes the
              negotiation script.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <DemoButton label="Run a free sample audit" />
              <ButtonLink href="/#how" variant="outline" size="lg">
                See how it works <ArrowRight className="size-4" />
              </ButtonLink>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] text-slate-ink">
              <span className="inline-flex items-center gap-1.5"><Check className="size-3.5 text-mint-strong" /> No spreadsheet</span>
              <span className="inline-flex items-center gap-1.5"><Check className="size-3.5 text-mint-strong" /> No signup for the sample</span>
              <span className="inline-flex items-center gap-1.5"><Check className="size-3.5 text-mint-strong" /> Results in about five minutes</span>
            </div>
          </div>

          <div className="relative animate-rise [animation-delay:120ms]">
            <div className="absolute -inset-3 -rotate-2 rounded-[28px] border border-line bg-paper/60" aria-hidden />
            <div className="relative rotate-1 rounded-[22px] border border-line bg-paper p-5 shadow-[0_40px_90px_-50px_rgba(11,31,26,0.55)] sm:p-6">
              <div className="flex items-start justify-between border-b border-line pb-4">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-ink">Audit preview</p>
                  <p className="display mt-1 text-xl text-ink">Northwind Wireless</p>
                  <p className="text-[11px] text-slate-ink">Oct 1 – Oct 31 · Acct •••• 8321</p>
                </div>
                <Badge tone="good" dot>Audit complete</Badge>
              </div>

              <div className="flex items-end justify-between py-5">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-ink">Recoverable</p>
                  <p className="num mt-1 text-4xl font-semibold text-pine">$107.86</p>
                </div>
                <div className="text-right">
                  <p className="num text-sm font-semibold text-ink">$1,294/yr</p>
                  <p className="text-[10px] text-slate-ink">9 findings · grade F</p>
                </div>
              </div>

              <div className="space-y-1.5">
                {[
                  ["Unlimited Plus Plan", "$85.00", "−$45.00", true],
                  ["Device protection add-on", "$17.00", "−$17.00", true],
                  ["Cloud storage 200GB ×2", "$9.98", "−$4.99", true],
                  ["Data overage 3GB", "$15.00", "−$15.00", true],
                  ["Federal excise tax", "$10.00", "—", false],
                ].map(([name, amount, delta, highlight]) => (
                  <div
                    key={String(name)}
                    className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-[12px] ${highlight ? "bg-mint/15" : "bg-transparent"}`}
                  >
                    <span className="truncate pr-2 text-ink">{name}</span>
                    <span className="num shrink-0 text-slate-ink">{amount}</span>
                    <span className={`num w-16 shrink-0 text-right font-semibold ${highlight ? "text-coral" : "text-slate-ink"}`}>{delta}</span>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex items-center justify-between rounded-xl border border-line-dark bg-pine px-3.5 py-3">
                <p className="text-[11px] text-cream/70">Negotiation script ready</p>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-mint">
                  Open document <ArrowRight className="size-3" />
                </span>
              </div>
            </div>
            <div className="absolute -bottom-5 -left-4 rotate-[-3deg] rounded-xl border border-line bg-amber px-3 py-2 shadow-sm">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink">Caught: overage on unlimited</p>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-line bg-paper/60">
        <div className="page grid gap-px overflow-hidden py-0 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="border-line px-1 py-7 sm:border-r sm:last:border-r-0 sm:px-6">
              <p className="num text-3xl font-semibold text-ink">{stat.value}</p>
              <p className="mt-2 text-[12px] font-medium leading-snug text-ink">{stat.label}</p>
              <p className="mt-1 text-[11px] text-slate-ink">{stat.note}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="how" className="page scroll-mt-24 py-20">
        <div className="max-w-2xl">
          <p className="eyebrow">How it works</p>
          <h2 className="display mt-2 text-4xl leading-tight text-ink sm:text-5xl">A bill audit that reads like an audit, not a chatbot.</h2>
          <p className="mt-4 text-[15px] leading-relaxed text-slate-ink">
            Three stages, each inspectable. No black-box savings number: every dollar is tied to a line item, a rule, or a published plan.
          </p>
        </div>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {steps.map((step) => (
            <div key={step.number} className="card relative p-6">
              <div className="flex items-center justify-between">
                <span className="num text-[11px] font-semibold tracking-[0.18em] text-slate-ink">{step.number}</span>
                <span className="grid size-10 place-items-center rounded-xl bg-mint/40 text-pine"><step.icon className="size-[18px]" /></span>
              </div>
              <h3 className="mt-6 text-[17px] font-semibold tracking-tight text-ink">{step.title}</h3>
              <p className="mt-2 text-[13px] leading-relaxed text-slate-ink">{step.copy}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-pine py-20 text-cream">
        <div className="page grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
          <div className="lg:sticky lg:top-24">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-mint/80">What we catch</p>
            <h2 className="display mt-2 text-4xl leading-tight text-cream sm:text-5xl">The leak is rarely one big thing.</h2>
            <p className="mt-4 max-w-md text-[14px] leading-relaxed text-cream/65">
              It is a duplicate add-on, a fee you stopped questioning, and a rate that moved without you. BillSense checks all three on every statement.
            </p>
            <div className="mt-7 flex flex-wrap gap-2">
              {["Arithmetic", "Duplicates", "Junk fees", "Zombie add-ons", "Rate benchmark", "Fee ratio"].map((tag) => (
                <span key={tag} className="rounded-full border border-white/15 px-3 py-1.5 text-[11px] text-cream/75">{tag}</span>
              ))}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {catches.map((item) => (
              <div key={item.tag} className="rounded-2xl border border-white/10 bg-white/[0.045] p-5">
                <span className="inline-flex items-center gap-2 rounded-full bg-mint/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-mint">
                  <item.icon className="size-3" /> {item.tag}
                </span>
                <h3 className="mt-4 text-[15px] font-semibold leading-snug text-cream">{item.title}</h3>
                <p className="mt-2 text-[12px] leading-relaxed text-cream/60">{item.copy}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="page py-20">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="eyebrow">Try it on real-shaped bills</p>
            <h2 className="display mt-2 text-4xl leading-tight text-ink sm:text-5xl">Run a sample. Keep the script.</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-slate-ink">
              Four statements built to exercise different rules — a phone bill with hidden extras, a power bill with avoidable fees, an above-market policy, and a subscription stack.
            </p>
          </div>
          <ButtonLink href="/signup" variant="outline" size="md" className="shrink-0">Audit your own bill <ArrowRight className="size-4" /></ButtonLink>
        </div>
        <div className="mt-8"><SamplePicker /></div>
        <p className="mt-4 text-[11px] text-slate-ink">A sample audit creates a disposable demo account. One free audit per account; Pro removes the limit.</p>
      </section>

      <section className="border-y border-line bg-paper/60 py-20">
        <div className="page">
          <div className="max-w-2xl">
            <p className="eyebrow">Under the hood</p>
            <h2 className="display mt-2 text-4xl leading-tight text-ink sm:text-5xl">Built like a finance tool.</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-slate-ink">
              Document AI is only useful if the boring parts are right: validation, traceability, privacy, and a plan for when a model is unavailable.
            </p>
          </div>
          <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {craft.map((item) => (
              <div key={item.title} className="rounded-2xl border border-line bg-paper p-5">
                <span className="grid size-9 place-items-center rounded-lg bg-ink text-mint"><item.icon className="size-4" /></span>
                <h3 className="mt-4 text-[14px] font-semibold text-ink">{item.title}</h3>
                <p className="mt-1.5 text-[12px] leading-relaxed text-slate-ink">{item.copy}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="page py-20">
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="card flex flex-col p-7">
            <div className="flex items-center justify-between">
              <p className="eyebrow">Free</p>
              <Badge tone="neutral">One audit</Badge>
            </div>
            <p className="num mt-4 text-4xl font-semibold text-ink">$0</p>
            <p className="mt-2 text-[13px] text-slate-ink">Everything you need to see whether the leak is real.</p>
            <ul className="mt-6 flex-1 space-y-2.5 text-[13px] text-ink">
              {["One full line-item audit", "Findings and savings total", "Negotiation script + cancellation letter", "Markdown export"].map((item) => (
                <li key={item} className="flex items-start gap-2"><Check className="mt-0.5 size-3.5 text-mint-strong" /> {item}</li>
              ))}
            </ul>
            <ButtonLink href="/signup" variant="outline" size="md" className="mt-7 w-full">Start free</ButtonLink>
          </div>
          <div className="flex flex-col rounded-2xl border border-line-dark bg-pine p-7 text-cream">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-mint">Pro</p>
              <Badge tone="dark" className="border-white/15 bg-white/10 text-mint">Continuous</Badge>
            </div>
            <p className="num mt-4 text-4xl font-semibold text-cream">$9<span className="text-base text-cream/50">/mo</span></p>
            <p className="mt-2 text-[13px] text-cream/65">For households that want the leak to stay closed.</p>
            <ul className="mt-6 flex-1 space-y-2.5 text-[13px] text-cream/85">
              {["Unlimited bill audits", "Continuous monitoring + alert feed", "Re-check historical bills", "Priority LLM extraction when configured"].map((item) => (
                <li key={item} className="flex items-start gap-2"><BadgeCheck className="mt-0.5 size-3.5 text-mint" /> {item}</li>
              ))}
            </ul>
            <ButtonLink href="/pricing" variant="accent" size="md" className="mt-7 w-full">See Pro</ButtonLink>
          </div>
        </div>
      </section>

      <section className="page pb-20">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="eyebrow">Questions</p>
            <h2 className="display mt-2 text-4xl leading-tight text-ink">The honest answers.</h2>
            <p className="mt-3 text-[13px] leading-relaxed text-slate-ink">BillSense is a sharp tool, not a magic trick. Here is what it does and does not do.</p>
            <div className="mt-6 flex items-center gap-2 text-[12px] text-slate-ink"><Gauge className="size-4 text-pine" /> Deterministic core · optional LLM</div>
            <div className="mt-2 flex items-center gap-2 text-[12px] text-slate-ink"><Lock className="size-4 text-pine" /> Signed URLs · masked accounts</div>
          </div>
          <div className="border-t border-line">
            {faqs.map((faq) => (
              <details key={faq.q} className="group border-b border-line py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[14px] font-semibold text-ink">
                  {faq.q}
                  <span className="text-slate-ink transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-slate-ink">{faq.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="page pb-4">
        <div className="relative overflow-hidden rounded-3xl bg-ink px-6 py-14 text-cream sm:px-12">
          <div className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-mint/20 blur-3xl" aria-hidden />
          <div className="relative max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-mint">Five minutes, one bill</p>
            <h2 className="display mt-3 text-4xl leading-tight sm:text-5xl">Stop donating to your providers.</h2>
            <p className="mt-4 max-w-lg text-[14px] leading-relaxed text-cream/65">
              Run the sample audit, read the line-item diff, and decide for yourself. If it finds nothing, you lost five minutes. If it finds $40, that is the point.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <DemoButton label="Run the free sample" variant="accent" />
              <ButtonLink href="/signup" variant="inverse" size="lg">Create an account <ArrowRight className="size-4" /></ButtonLink>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
