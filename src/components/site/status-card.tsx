"use client";

import { Check, Hourglass, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Tilt } from "@/components/fx/tilt";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { shortId, type Submission, type SubmissionStatus } from "@/lib/types";

const EASE = [0.16, 1, 0.3, 1] as const;

const LOOK: Record<
  SubmissionStatus,
  {
    label: string;
    title: string;
    body: string;
    color: string;
    surface: string;
  }
> = {
  pending: {
    label: "Pending",
    title: "Pending review",
    body: "Your entry is in the queue. A reviewer will get to it soon — this card updates by itself.",
    color: "var(--sun)",
    surface: "linear-gradient(160deg, rgb(64 50 6 / 0.8), rgb(14 11 3 / 0.86))",
  },
  accepted: {
    label: "Accepted",
    title: "Accepted",
    body: "You're in. Your duo made the bracket — keep an eye on Discord for what happens next.",
    color: "var(--win)",
    surface: "linear-gradient(160deg, rgb(12 70 36 / 0.82), rgb(5 16 9 / 0.9))",
  },
  declined: {
    label: "Declined",
    title: "Sadly declined, maybe next time.",
    body: "This one didn't make the cut. Thank you for applying — we'd like to see you again.",
    color: "var(--loss)",
    surface: "linear-gradient(160deg, rgb(86 18 18 / 0.82), rgb(18 5 5 / 0.9))",
  },
};

function StatusIcon({ status }: { status: SubmissionStatus }) {
  const color = LOOK[status].color;
  return (
    <div className="relative flex size-24 items-center justify-center">
      {status === "pending" &&
        [0, 1].map((i) => (
          <motion.span
            key={i}
            className="absolute inset-0 rounded-full border"
            style={{ borderColor: color }}
            animate={{ scale: [1, 1.7], opacity: [0.6, 0] }}
            transition={{ duration: 2.4, repeat: Infinity, delay: i * 1.2, ease: "easeOut" }}
          />
        ))}
      {status === "accepted" &&
        Array.from({ length: 10 }, (_, i) => (
          <motion.span
            key={i}
            className="absolute h-3 w-0.5 rounded-full"
            style={{ background: color, rotate: i * 36, transformOrigin: "50% 50%" }}
            initial={{ y: 0, opacity: 0 }}
            animate={{ y: -62, opacity: [0, 1, 0] }}
            transition={{ duration: 0.9, delay: 0.35, ease: "easeOut" }}
          />
        ))}
      <motion.div
        className="relative flex size-24 items-center justify-center rounded-full"
        style={{
          background: color,
          color: "var(--ink)",
        }}
        initial={{ scale: 0, rotate: -90 }}
        animate={
          status === "declined"
            ? { scale: 1, rotate: 0, x: [0, -7, 7, -4, 4, 0] }
            : { scale: 1, rotate: 0 }
        }
        transition={{
          scale: { type: "spring", stiffness: 240, damping: 15 },
          rotate: { duration: 0.7, ease: EASE },
          x: { duration: 0.5, delay: 0.45 },
        }}
      >
        {status === "pending" && (
          <motion.span
            animate={{ rotate: [0, 0, 180, 180] }}
            transition={{ duration: 3, repeat: Infinity, times: [0, 0.6, 0.8, 1], ease: "easeInOut" }}
          >
            <Hourglass className="size-10" strokeWidth={2.2} />
          </motion.span>
        )}
        {status === "accepted" && <Check className="size-12" strokeWidth={3} />}
        {status === "declined" && <X className="size-12" strokeWidth={3} />}
      </motion.div>
    </div>
  );
}

export function StatusCard({ submission }: { submission: Submission }) {
  const look = LOOK[submission.status];
  const submitted = new Date(submission.createdAt).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <Tilt max={4} className="lit overflow-hidden rounded-[2rem]" style={{ background: look.surface }}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={submission.status}
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: 20, filter: "blur(10px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, y: -20, filter: "blur(10px)" }}
          transition={{ duration: 0.6, ease: EASE }}
        >
          {/* status strip: icon + word, so the state never relies on colour alone */}
          <div
            className="flex items-center justify-between px-7 py-3 font-mono text-xs font-bold tracking-[0.25em] uppercase"
            style={{ background: look.color, color: "var(--ink)" }}
          >
            <span className="flex items-center gap-2">
              {submission.status === "pending" && <Hourglass className="size-3.5" />}
              {submission.status === "accepted" && <Check className="size-3.5" strokeWidth={3} />}
              {submission.status === "declined" && <X className="size-3.5" strokeWidth={3} />}
              {look.label}
            </span>
            <span>Entry #{shortId(submission.id)}</span>
          </div>

          <div className="flex flex-col items-center gap-6 px-7 pt-12 pb-8 text-center">
            <StatusIcon status={submission.status} />
            <div className="space-y-3">
              <h3
                className="text-3xl leading-tight font-black tracking-tight text-balance sm:text-4xl"
                style={{ color: look.color }}
              >
                {look.title}
              </h3>
              <p className="mx-auto max-w-sm leading-relaxed text-foreground/70">{look.body}</p>
            </div>
          </div>

          <div className="px-7 pb-7">
            <Separator className="mb-5 bg-white/10" />
            <dl className="grid grid-cols-2 gap-x-4 gap-y-4 text-left text-sm sm:grid-cols-3">
              <div>
                <dt className="font-mono text-[10px] tracking-widest text-foreground/45 uppercase">You</dt>
                <dd className="mt-1 truncate font-medium">@{submission.discord}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] tracking-widest text-foreground/45 uppercase">Teammate</dt>
                <dd className="mt-1 truncate font-medium">@{submission.teammate}</dd>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <dt className="font-mono text-[10px] tracking-widest text-foreground/45 uppercase">Submitted</dt>
                <dd className="mt-1 flex items-center gap-2 font-medium">
                  {submitted}
                  <Badge
                    variant="outline"
                    className="border-current/30 font-mono text-[10px]"
                    style={{ color: look.color }}
                  >
                    {look.label}
                  </Badge>
                </dd>
              </div>
            </dl>
          </div>
        </motion.div>
      </AnimatePresence>
    </Tilt>
  );
}
