import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as auth from "../api/auth";
import { SignInScreen } from "./SignInScreen";

beforeEach(() => {
  vi.spyOn(auth, "signIn").mockResolvedValue("signed-in");
});

const button = () => screen.getByRole("button", { name: "Sign in" });

async function fill(email: string, password: string) {
  render(<SignInScreen hasEnded={false} />);
  if (email) await userEvent.type(screen.getByLabelText("Email"), email);
  if (password) await userEvent.type(screen.getByLabelText("Password"), password);
}

describe("SignInScreen", () => {
  it("asks for both fields and sends nothing without them", async () => {
    await fill("", "");
    await userEvent.click(button());
    expect(screen.getByText("Add your email")).toBeInTheDocument();
    expect(screen.getByText("Add your password")).toBeInTheDocument();
    expect(auth.signIn).not.toHaveBeenCalled();
  });

  it("signs in with Enter, without the spaces around the email", async () => {
    await fill(" jane@acme.com ", "pass word{Enter}");
    expect(auth.signIn).toHaveBeenCalledExactlyOnceWith("jane@acme.com", "pass word");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it.each([
    ["refused", "That email and password don't match."],
    [
      "unreachable",
      "Can't reach the sign-in service. Check your internet connection and try again.",
    ],
  ] as const)("explains a sign-in that is %s", async (result, message) => {
    vi.mocked(auth.signIn).mockResolvedValue(result);
    await fill("jane@acme.com", "x");
    await userEvent.click(button());
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(button()).toBeEnabled();
  });

  it("disables the button while it waits", async () => {
    let answer: (result: auth.SignInResult) => void = () => {};
    vi.mocked(auth.signIn).mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await fill("jane@acme.com", "x");
    await userEvent.click(button());
    expect(button()).toBeDisabled();
    answer("refused");
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(button()).toBeEnabled();
  });

  it("says who to ask for an account", () => {
    render(<SignInScreen hasEnded={false} />);
    expect(
      screen.getByText("Need an account? Ask the person who looks after Accountable."),
    ).toBeInTheDocument();
  });
});
