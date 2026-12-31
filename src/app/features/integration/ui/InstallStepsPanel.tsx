/** Guides website owners through configuring, installing and testing the widget. */
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

const steps = [
  {
    title: "Configure your widget",
    detail: (
      <>
        Add your website&apos;s exact origin and enable the widget.{" "}
        <Link
          href="/console/widget"
          className="inline-flex items-center gap-1 font-medium text-primary-700 underline underline-offset-4"
        >
          Open settings <ArrowUpRight aria-hidden="true" className="size-4" />
        </Link>
      </>
    ),
  },
  {
    title: "Add the embed code",
    detail: (
      <>
        Paste the snippet into your website&apos;s HTML or shared template just before{" "}
        <code translate="no" className="rounded-badge bg-brand-mist px-1.5 py-0.5 font-receipt text-[13px] text-brand-ink">
          &lt;/body&gt;
        </code>.
      </>
    ),
  },
  {
    title: "Publish and test",
    detail: "Publish your changes, open the assistant on your site and ask a question covered by your knowledge base.",
  },
];

export const InstallStepsPanel = () => (
  <section aria-labelledby="install-steps">
    <h2 id="install-steps" className="text-lg font-semibold text-brand-ink">
      Installation
    </h2>
    <ol className="mt-5 space-y-5">
      {steps.map(({ title, detail }, index) => (
        <li key={title} className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="grid size-8 shrink-0 place-items-center rounded-full border border-brand-ink/15 bg-white font-receipt text-xs font-semibold text-brand-ink"
          >
            {String(index + 1).padStart(2, "0")}
          </span>
          <div className="text-sm">
            <h3 className="font-semibold text-brand-ink">{title}</h3>
            <p className="mt-1 leading-relaxed text-brand-ink-muted">{detail}</p>
          </div>
        </li>
      ))}
    </ol>
  </section>
);
