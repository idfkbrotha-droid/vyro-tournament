"use client";

import { ArrowLeft, KeyRound, Loader2, ShieldCheck, TriangleAlert } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Tilt } from "@/components/fx/tilt";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ReviewPanel } from "./review-panel";

const EASE = [0.16, 1, 0.3, 1] as const;

type State = "checking" | "signed-out" | "signed-in";

function SignIn({ configured, onSignedIn }: { configured: boolean; onSignedIn: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!password) return setError("Enter the admin password.");
    setSending(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (response.ok) return onSignedIn();
      const data = await response.json().catch(() => ({}));
      setError(data.error ?? "Couldn't sign in.");
    } catch {
      setError("Couldn't reach the server.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-16">
      <motion.div
        initial={{ opacity: 0, y: 30, scale: 0.96, filter: "blur(12px)" }}
        animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
        transition={{ duration: 0.9, ease: EASE }}
        className="w-full max-w-sm"
      >
        <Tilt max={5}>
          <Card className="lit rounded-[2rem] py-8 ring-0">
            <CardHeader className="items-center px-8 text-center">
              <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-2xl bg-sun text-ink">
                <ShieldCheck className="size-6" strokeWidth={2.2} />
              </div>
              <CardTitle className="font-display text-2xl font-black">Review panel</CardTitle>
              <CardDescription>Vyro Tournament staff only.</CardDescription>
            </CardHeader>
            <CardContent className="px-8">
              {!configured && (
                <Alert className="mb-5 border-sun/30 bg-sun/10">
                  <TriangleAlert />
                  <AlertTitle>No password set</AlertTitle>
                  <AlertDescription>
                    Add ADMIN_PASSWORD (8+ characters) to .env.local and restart the server.
                  </AlertDescription>
                </Alert>
              )}
              <form onSubmit={submit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-sun/70" />
                    <Input
                      id="password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
                      aria-invalid={!!error}
                      aria-describedby={error ? "password-error" : undefined}
                      className="h-12 rounded-xl bg-ink/50 pl-10 text-base md:text-base"
                    />
                  </div>
                  {error && (
                    <p id="password-error" className="text-sm text-loss">
                      {error}
                    </p>
                  )}
                </div>
                <Button
                  type="submit"
                  size="lg"
                  disabled={sending || !configured}
                  className="h-12 w-full rounded-full font-display text-sm font-semibold"
                >
                  {sending ? <Loader2 className="animate-spin" /> : "Sign in"}
                </Button>
              </form>
            </CardContent>
            <CardFooter className="justify-center border-0 bg-transparent px-8">
              <Link
                href="/"
                className="flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-sun"
              >
                <ArrowLeft className="size-3.5" /> Back to the site
              </Link>
            </CardFooter>
          </Card>
        </Tilt>
      </motion.div>
    </div>
  );
}

export function AdminApp() {
  const [state, setState] = useState<State>("checking");
  const [configured, setConfigured] = useState(true);

  const check = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/session", { cache: "no-store" });
      const data = await response.json();
      setConfigured(data.configured);
      setState(data.authenticated ? "signed-in" : "signed-out");
    } catch {
      setState("signed-out");
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(check, 0);
    return () => clearTimeout(first);
  }, [check]);

  const signedOut = useCallback(() => setState("signed-out"), []);

  return (
    <main className="flex flex-1 flex-col">
      <AnimatePresence mode="wait">
        {state === "checking" && (
          <motion.div
            key="checking"
            exit={{ opacity: 0 }}
            className="flex flex-1 items-center justify-center"
          >
            <Loader2 className="size-6 animate-spin text-sun" aria-label="Loading" />
          </motion.div>
        )}
        {state === "signed-out" && (
          <motion.div key="signed-out" exit={{ opacity: 0 }} className="flex flex-1 flex-col">
            <SignIn configured={configured} onSignedIn={() => setState("signed-in")} />
          </motion.div>
        )}
        {state === "signed-in" && (
          <motion.div
            key="signed-in"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
          >
            <ReviewPanel onSignedOut={signedOut} />
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
