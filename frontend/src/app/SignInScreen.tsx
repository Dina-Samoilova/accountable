import { type FormEvent, useState } from "react";
import { signIn } from "../api/auth";
import { Button } from "../components/Button";
import { TextField } from "../components/fields/TextField";
import styles from "./SignInScreen.module.css";

const PROBLEMS = {
  refused: "That email and password don't match.",
  unreachable: "Can't reach the sign-in service. Check your internet connection and try again.",
};

interface Errors {
  email?: string;
  password?: string;
  form?: string;
}

function emptyFields(email: string, password: string): Errors {
  return {
    ...(email ? {} : { email: "Add your email" }),
    ...(password ? {} : { password: "Add your password" }),
  };
}

export function SignInScreen({ hasEnded }: { hasEnded: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [isWaiting, setWaiting] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const missing = emptyFields(email.trim(), password);
    setErrors(missing);
    if (missing.email || missing.password) return;

    setWaiting(true);
    const result = await signIn(email.trim(), password);
    setWaiting(false);
    if (result !== "signed-in") setErrors({ form: PROBLEMS[result] });
  }

  return (
    <main className={styles.page}>
      <form className={styles.panel} onSubmit={submit} noValidate aria-label="Sign in">
        <div className={styles.brand}>
          <span className={styles.mark} aria-hidden>
            A
          </span>
          <h1>Accountable</h1>
        </div>
        {hasEnded && !errors.form && <p role="status">Your session has ended. Sign in again.</p>}
        <TextField
          label="Email"
          type="email"
          autoComplete="username"
          value={email}
          error={errors.email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          value={password}
          error={errors.password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {errors.form && (
          <p role="alert" className={styles.problem}>
            {errors.form}
          </p>
        )}
        <Button type="submit" variant="primary" disabled={isWaiting}>
          Sign in
        </Button>
        <p className="muted">Need an account? Ask the person who looks after Accountable.</p>
      </form>
    </main>
  );
}
