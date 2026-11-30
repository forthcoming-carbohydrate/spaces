import { cn } from "cn";
import { Check, Loader2, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { GuidelinesDialog } from "@/components/new-space/guidelines-dialog";
import { DeviceIcon } from "@/components/new-space/space-preview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type {
  AvailableDevice,
  PolicyVerdict,
  SetupCreateDraft,
} from "@/lib/setup-schema";

export function ReviewStep({
  summary,
  devices,
  value,
  onChange,
  onCreate,
  pending,
  error,
  verdict,
}: {
  summary?: string;
  devices: Array<AvailableDevice>;
  value: SetupCreateDraft;
  onChange: (value: SetupCreateDraft) => void;
  onCreate: () => void;
  pending: boolean;
  error?: string;
  verdict?: PolicyVerdict;
}) {
  const [guidelinesOpen, setGuidelinesOpen] = useState(false);
  const toggleDevice = (ref: string) =>
    onChange({
      ...value,
      deviceRefs: toggled(value.deviceRefs, ref),
      operableDeviceRefs: value.operableDeviceRefs.filter((r) => r !== ref),
    });
  const toggleOperable = (ref: string) =>
    onChange({
      ...value,
      operableDeviceRefs: toggled(value.operableDeviceRefs, ref),
    });
  const operableCandidates = devices.filter(
    (device) =>
      device.actions.length > 0 && value.deviceRefs.includes(device.ref),
  );

  return (
    <form
      className="animate-in duration-500 fade-in slide-in-from-bottom-2"
      onSubmit={(event) => {
        event.preventDefault();
        onCreate();
      }}
    >
      <h1 className="font-heading text-3xl leading-tight tracking-tight md:text-4xl">
        Here&apos;s your space
      </h1>
      <p className="mt-3 text-pretty text-muted-foreground">
        {summary ?? "Check the details, then create it. You can change any of this later."}
      </p>

      <div className="mt-8 space-y-6">
        <div className="space-y-2">
          <Label htmlFor="space-name">Name</Label>
          <Input
            id="space-name"
            value={value.name}
            onChange={(event) => onChange({ ...value, name: event.target.value })}
            className="h-10 text-base"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="space-instructions">What Klaus does here</Label>
          <Textarea
            id="space-instructions"
            value={value.instructions}
            onChange={(event) =>
              onChange({ ...value, instructions: event.target.value })
            }
            rows={5}
            className="text-sm leading-relaxed"
          />
          <p className="text-xs text-muted-foreground">One instruction per line.</p>
        </div>

        {devices.length > 0 && (
          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-medium">Devices</legend>
            <div className="flex flex-wrap gap-2">
              {devices.map((device) => {
                const on = value.deviceRefs.includes(device.ref);
                return (
                  <button
                    key={device.ref}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => toggleDevice(device.ref)}
                    className={cn(
                      "flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors",
                      on
                        ? "border-foreground/70 bg-foreground text-background"
                        : "text-muted-foreground hover:border-foreground/30",
                    )}
                  >
                    {on ? (
                      <Check className="size-3.5" strokeWidth={2.5} />
                    ) : (
                      <DeviceIcon kind={device.kind} className="size-3.5" />
                    )}
                    {device.name}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}

        {operableCandidates.length > 0 && (
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-medium">
              What Klaus can operate
            </legend>
            <p className="text-xs text-muted-foreground">
              Klaus runs these devices&apos; actions on its own when your
              instructions call for it. It only watches the others.
            </p>
            <ul className="space-y-1.5">
              {operableCandidates.map((device) => (
                <li key={device.ref}>
                  <label className="flex items-start gap-2.5 text-sm">
                    <input
                      type="checkbox"
                      checked={value.operableDeviceRefs.includes(device.ref)}
                      onChange={() => toggleOperable(device.ref)}
                      className="mt-0.5 size-4 shrink-0 accent-foreground"
                    />
                    <span>
                      {device.name}
                      <span className="block text-xs text-muted-foreground">
                        {device.actions.map((a) => a.description).join(" · ")}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
        )}
      </div>

      {verdict && !verdict.allowed && (
        <PolicyIssues
          verdict={verdict}
          onUse={(issue) =>
            onChange({
              ...value,
              instructions: value.instructions.replace(
                issue.instruction,
                () => issue.suggestion,
              ),
            })
          }
        />
      )}

      <div className="mt-8 flex items-start gap-3 rounded-xl border bg-card p-4 text-sm">
        <input
          id="accept-guidelines"
          type="checkbox"
          checked={value.acceptGuidelines}
          onChange={(event) =>
            onChange({ ...value, acceptGuidelines: event.target.checked })
          }
          className="mt-0.5 size-4 shrink-0 accent-foreground"
        />
        <div className="space-y-2 text-muted-foreground">
          <label htmlFor="accept-guidelines" className="block text-foreground">
            I agree to the{" "}
            <button
              type="button"
              onClick={() => setGuidelinesOpen(true)}
              className="underline underline-offset-2"
            >
              Klaus Space Guidelines
            </button>{" "}
            and will use this space only as they allow.
          </label>
          <p>
            I own or manage this place, or have the owner&apos;s permission,
            and the people who use it know Klaus watches it.
          </p>
          <p>
            I understand Klaus may warn me, limit or suspend this space, or
            close my account if it&apos;s used against the guidelines, and will
            report to the relevant authorities where someone may be at risk of
            serious harm or the law requires it.
          </p>
        </div>
      </div>
      <GuidelinesDialog open={guidelinesOpen} onOpenChange={setGuidelinesOpen} />

      {error && <p className="mt-6 text-sm text-destructive">{error}</p>}

      <div className="mt-6">
        <Button
          type="submit"
          size="lg"
          disabled={pending || !value.name.trim() || !value.acceptGuidelines}
        >
          {pending && <Loader2 className="animate-spin" data-icon="inline-start" />}
          {pending ? "Checking" : "Create space"}
        </Button>
      </div>
    </form>
  );
}

const toggled = (refs: Array<string>, ref: string) =>
  refs.includes(ref) ? refs.filter((r) => r !== ref) : [...refs, ref];

type Issue = PolicyVerdict["issues"][number];

function PolicyIssues({
  verdict,
  onUse,
}: {
  verdict: PolicyVerdict;
  onUse: (issue: Issue) => void;
}) {
  return (
    <div
      role="alert"
      className="mt-8 animate-in rounded-xl border border-destructive/30 bg-destructive/5 p-4 duration-300 fade-in"
    >
      <p className="flex items-center gap-2 text-sm font-medium">
        <ShieldAlert className="size-4 text-destructive" />
        Klaus won&apos;t create this space as written
      </p>
      <ul className="mt-3 space-y-3">
        {verdict.issues.map((issue) => (
          <li key={`${issue.rule}:${issue.instruction}`} className="text-sm">
            {issue.instruction && (
              <p className="font-medium">&ldquo;{issue.instruction}&rdquo;</p>
            )}
            <p className="text-muted-foreground">
              {issue.rule.replace(/\.$/, "")}. {issue.explanation}
            </p>
            {issue.suggestion && issue.instruction && (
              <button
                type="button"
                onClick={() => onUse(issue)}
                className="mt-1 text-left text-sm underline underline-offset-2 hover:text-foreground"
              >
                Use instead: {issue.suggestion}
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
