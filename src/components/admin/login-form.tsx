"use client";

import { useActionState } from "react";
import { Loader2, Lock } from "lucide-react";
import { loginAdmin, type LoginState } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const INITIAL_STATE: LoginState = { error: null };

export function AdminLoginForm() {
  const [state, formAction, isPending] = useActionState(
    loginAdmin,
    INITIAL_STATE,
  );

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="admin@example.com"
          className="mt-1.5 bg-secondary/55"
        />
      </div>

      <div>
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="mt-1.5 bg-secondary/55"
        />
      </div>

      {state.error && (
        <p
          role="alert"
          className="rounded-2xl bg-destructive/10 px-4 py-2.5 text-sm text-destructive shadow-warm-sm"
        >
          {state.error}
        </p>
      )}

      <Button type="submit" size="xl" disabled={isPending} className="w-full">
        {isPending ? (
          <>
            <Loader2 className="animate-spin" aria-hidden="true" />
            Signing in…
          </>
        ) : (
          <>
            <Lock aria-hidden="true" />
            Sign in
          </>
        )}
      </Button>
    </form>
  );
}
