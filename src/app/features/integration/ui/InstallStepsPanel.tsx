/**
 * The Install panel: plain steps for adding the code to a custom HTML site.
 */
import { clsx } from "clsx";
import {
  Panel,
  PanelHeader,
  mutedText,
} from "@/app/features/console/ui/consoleUi";

const code = "rounded-badge bg-brand-mist px-1 font-receipt text-[13px]";

const STEPS = [
  { title: "Copy the embed code", detail: "Use the Copy code button above." },
  {
    title: "Open your website's HTML",
    detail:
      "Open the HTML file, or the shared template every page uses, so the assistant shows on all pages.",
  },
  {
    title: (
      <>
        Paste the code just before{" "}
        <code translate="no" className={code}>
          &lt;/body&gt;
        </code>
      </>
    ),
    detail: "It's the closing tag near the very end of the file.",
  },
  {
    title: "Save and publish your website",
    detail: "The assistant appears once the published page loads.",
  },
  {
    title: "Test the installed assistant",
    detail:
      "Open the website, launch the assistant, and ask a question covered by an uploaded document.",
  },
];

export const InstallStepsPanel = () => (
  <Panel className="overflow-hidden">
    <section aria-labelledby="install-steps">
      <PanelHeader
        id="install-steps"
        title="Install on your website"
        description="For websites where you can edit the HTML."
      />
      <ol className="flex flex-col gap-3 px-4 py-4">
        {STEPS.map((step, index) => (
          <li key={index} className="flex gap-3">
            <span
              aria-hidden="true"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-brand-ink/15 font-receipt text-xs text-brand-ink-muted tabular-nums"
            >
              {index + 1}
            </span>
            <div className="min-w-0 pt-0.5 text-sm">
              <p className="font-medium text-brand-ink">{step.title}</p>
              <p className={clsx("mt-0.5", mutedText)}>{step.detail}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  </Panel>
);
