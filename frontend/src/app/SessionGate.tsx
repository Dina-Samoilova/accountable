import { useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useEffect } from "react";
import { startSession, useSession } from "../api/auth";
import { SignInScreen } from "./SignInScreen";

/** Shows the app to someone signed in, and the sign-in screen at every address to anyone else. */
export function SessionGate({ children }: { children: ReactNode }) {
  const { status, hasEnded } = useSession();
  const queryClient = useQueryClient();

  useEffect(() => void startSession(), []);

  // The next person to sign in must not see what the last one had loaded
  useEffect(() => {
    if (status === "signed-out") queryClient.clear();
  }, [status, queryClient]);

  if (status === "loading") return null;
  if (status === "signed-out") return <SignInScreen hasEnded={hasEnded} />;
  return children;
}
