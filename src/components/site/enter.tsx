"use client";

import { AtSign, Info, Loader2, Send, TriangleAlert } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Reveal, RiseText } from "@/components/fx/reveal";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { DISCORD_NAME, LIMITS, type Submission } from "@/lib/types";
import { cn } from "@/lib/utils";
import { StatusCard } from "./status-card";

const EASE = [0.16, 1, 0.3, 1] as const;
const POLL_MS = 8000;

type Errors = Partial<Record<"discord" | "teammate" | "reason", string>>;

function validate(discord: string, teammate: string, reason: string): Errors {
  const errors: Errors = {};
  const me = discord.trim().replace(/^@/, "");
  const mate = teammate.trim().replace(/^@/, "");
  if (!DISCORD_NAME.test(me)) errors.discord = "Enter a valid Discord username.";
  if (!DISCORD_NAME.test(mate)) errors.teammate = "Enter a valid Discord username.";
  else if (mate.toLowerCase() === me.toLowerCase()) errors.teammate = "Your teammate can't be you.";
  if (reason.trim().length < LIMITS.reasonMin)
    errors.reason = `Give us at least ${LIMITS.reasonMin} characters.`;
  return errors;
}

function FieldError({ id, message }: { id: string; message?: string }) {
  return (
    <AnimatePresence>
      {message && (
        <motion.p
          id={id}
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          className="overflow-hidden text-sm text-loss"
        >
          {message}
        </motion.p>
      )}
    </AnimatePresence>
  );
}

function NameField({
  id,
  label,
  value,
  onChange,
  error,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  placeholder: string;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-sm text-foreground/80">
        {label}
      </Label>
      <div className="relative">
        <AtSign className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-sun/70" />
        <Input
          id={id}
          name={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          maxLength={LIMITS.nameMax + 1}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className="h-12 rounded-xl bg-ink/50 pl-10 text-base md:text-base"
        />
      </div>
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

function EntryForm({ onSubmitted }: { onSubmitted: (submission: Submission) => void }) {
  const [discord, setDiscord] = useState("");
  const [teammate, setTeammate] = useState("");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found = validate(discord, teammate, reason);
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length > 0) return;

    setSending(true);
    try {
      const response = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ discord, teammate, reason }),
      });
      const data = await response.json();
      if (response.ok || (response.status === 409 && data.submission)) {
        if (response.ok) toast.success("Entry sent. Good luck.");
        onSubmitted(data.submission);
        return;
      }
      if (data.fields) setErrors(data.fields);
      else setFailure(data.error ?? "Something went wrong. Try again.");
    } catch {
      setFailure("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setSending(false);
    }
  }

  const count = reason.trim().length;

  return (
    <form onSubmit={submit} noValidate className="lit rounded-[2rem] p-6 sm:p-9">
      <div className="mb-7 flex items-center justify-between">
        <p className="font-mono text-xs tracking-[0.25em] text-sun uppercase">Entry form</p>
        <Tooltip>
          <TooltipTrigger
            type="button"
            aria-label="About your entry"
            className="rounded-full p-1 text-muted-foreground transition-colors hover:text-sun"
          >
            <Info className="size-4" />
          </TooltipTrigger>
          <TooltipContent side="left">
            One entry per duo. We remember it with a cookie in this browser.
          </TooltipContent>
        </Tooltip>
      </div>

      <div className="space-y-6">
        <div className="grid gap-5 sm:grid-cols-2">
          <NameField
            id="discord"
            label="Your Discord username"
            value={discord}
            onChange={setDiscord}
            error={errors.discord}
            placeholder="yourname"
          />
          <NameField
            id="teammate"
            label="Your teammate's Discord username"
            value={teammate}
            onChange={setTeammate}
            error={errors.teammate}
            placeholder="theirname"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-end justify-between">
            <Label htmlFor="reason" className="text-sm text-foreground/80">
              Why should you be in the tourney?
            </Label>
            <span
              className={cn(
                "font-mono text-[11px] tabular-nums",
                count > LIMITS.reasonMax ? "text-loss" : "text-muted-foreground",
              )}
            >
              {count}/{LIMITS.reasonMax}
            </span>
          </div>
          <Textarea
            id="reason"
            name="reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="What makes your duo worth a spot?"
            rows={5}
            maxLength={LIMITS.reasonMax}
            aria-invalid={!!errors.reason}
            aria-describedby={errors.reason ? "reason-error" : undefined}
            className="min-h-36 resize-none rounded-xl bg-ink/50 p-4 text-base md:text-base"
          />
          <FieldError id="reason-error" message={errors.reason} />
        </div>

        {failure && (
          <Alert variant="destructive" className="border-loss/40 bg-loss/10">
            <TriangleAlert />
            <AlertTitle>Entry not sent</AlertTitle>
            <AlertDescription>{failure}</AlertDescription>
          </Alert>
        )}

        <Button
          type="submit"
          size="lg"
          disabled={sending}
          className="group h-13 w-full rounded-full font-display text-sm font-semibold"
        >
          {sending ? (
            <>
              <Loader2 className="animate-spin" /> Sending…
            </>
          ) : (
            <>
              Submit entry
              <Send className="transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-0.5" />
            </>
          )}
        </Button>
      </div>
    </form>
  );
}

export function Enter() {
  const [state, setState] = useState<"loading" | "ready">("loading");
  const [submission, setSubmission] = useState<Submission | null>(null);
  const lastStatus = useRef<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/submissions", { cache: "no-store" });
      if (!response.ok) return;
      const data: { submission: Submission | null } = await response.json();
      const next = data.submission;
      if (next && lastStatus.current === "pending" && next.status !== "pending") {
        if (next.status === "accepted") toast.success("You've been accepted.");
        else toast.error("Sadly declined, maybe next time.");
      }
      lastStatus.current = next?.status ?? null;
      setSubmission(next);
    } catch {
      /* keep showing what we have; the next poll will retry */
    } finally {
      setState("ready");
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const timer = setInterval(() => {
      if (!document.hidden && lastStatus.current !== null) load();
    }, POLL_MS);
    const onFocus = () => load();
    window.addEventListener("focus", onFocus);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [load]);

  const heading = submission ? "Your entry." : "Enter your duo.";

  return (
    <section id="enter" className="mx-auto max-w-6xl scroll-mt-24 px-6 pb-36">
      <div className="grid items-start gap-12 lg:grid-cols-[0.85fr_1fr] lg:gap-16">
        <div className="lg:sticky lg:top-32">
          <p className="mb-4 font-mono text-xs tracking-[0.3em] text-sun uppercase">{"// Apply"}</p>
          <h2 className="text-5xl leading-[1.02] font-black tracking-tight sm:text-7xl">
            <RiseText key={heading} text={heading} />
          </h2>
          <Reveal delay={0.2}>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-muted-foreground">
              {submission
                ? "This card is tied to this browser. Come back any time — it changes the moment a reviewer decides."
                : "Two questions, one shot. Once you submit, this form becomes a live status card."}
            </p>
          </Reveal>
        </div>

        <div className="min-h-[30rem]">
          <AnimatePresence mode="wait">
            {state === "loading" ? (
              <motion.div
                key="loading"
                exit={{ opacity: 0 }}
                className="lit space-y-6 rounded-[2rem] p-9"
              >
                <Skeleton className="h-4 w-28 bg-sun/10" />
                <div className="grid gap-5 sm:grid-cols-2">
                  <Skeleton className="h-12 rounded-xl bg-sun/10" />
                  <Skeleton className="h-12 rounded-xl bg-sun/10" />
                </div>
                <Skeleton className="h-36 rounded-xl bg-sun/10" />
                <Skeleton className="h-13 rounded-full bg-sun/10" />
              </motion.div>
            ) : submission ? (
              <motion.div
                key="status"
                initial={{ opacity: 0, scale: 0.94, rotateX: -14, filter: "blur(12px)" }}
                animate={{ opacity: 1, scale: 1, rotateX: 0, filter: "blur(0px)" }}
                transition={{ duration: 0.9, ease: EASE }}
                style={{ transformPerspective: 1200 }}
              >
                <StatusCard submission={submission} />
              </motion.div>
            ) : (
              <motion.div
                key="form"
                initial={{ opacity: 0, y: 30, filter: "blur(12px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, scale: 0.96, filter: "blur(12px)" }}
                transition={{ duration: 0.7, ease: EASE }}
              >
                <EntryForm
                  onSubmitted={(created) => {
                    lastStatus.current = created.status;
                    setSubmission(created);
                  }}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
