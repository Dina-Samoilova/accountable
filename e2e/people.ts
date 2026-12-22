import path from "node:path";

interface TestPerson {
  name: string;
  email: string;
  /** Written by auth.setup.ts, which signs in through the real sign-in screen */
  savedSession: string;
}

const person = (name: string, email: string): TestPerson => ({
  name,
  email,
  savedSession: path.resolve("test-results", "sessions", `${email}.json`),
});

// The two made-up people in backend/testing.py
export const JANE = person("Jane Smith", "jane.smith@example.com");
export const SAM = person("Sam Lee", "sam.lee@example.com");
export const PASSWORD = "made-up-password";
