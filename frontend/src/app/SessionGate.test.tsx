import { screen } from "@testing-library/react";
import { useLocation } from "react-router-dom";
import * as auth from "../api/auth";
import { keys } from "../api/keys";
import { renderWithApp } from "../test-utils";
import { SessionGate } from "./SessionGate";

function Page() {
  return <p>Page {useLocation().pathname}</p>;
}

function renderGate(session: auth.Session) {
  const start = vi.spyOn(auth, "startSession").mockResolvedValue();
  vi.spyOn(auth, "useSession").mockReturnValue(session);
  const ui = (
    <SessionGate>
      <Page />
    </SessionGate>
  );
  const rendered = renderWithApp(ui, (qc) => qc.setQueryData(keys.deals, ["a deal"]), "/deals/3");
  return { ...rendered, start };
}

describe("SessionGate", () => {
  it("shows nothing until it knows", () => {
    const { start } = renderGate({ status: "loading", hasEnded: false });
    expect(start).toHaveBeenCalled();
    expect(screen.queryByText(/Page/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("shows the page that was asked for to someone signed in", () => {
    const { qc } = renderGate({ status: "signed-in", hasEnded: false });
    expect(screen.getByText("Page /deals/3")).toBeInTheDocument();
    expect(qc.getQueryData(keys.deals)).toEqual(["a deal"]);
  });

  it("shows the sign-in screen when signed out, and forgets the records", () => {
    const { qc } = renderGate({ status: "signed-out", hasEnded: false });
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.queryByText(/Page/)).not.toBeInTheDocument();
    expect(screen.queryByText(/session has ended/)).not.toBeInTheDocument();
    expect(qc.getQueryData(keys.deals)).toBeUndefined();
  });

  it("says when the session has ended", () => {
    renderGate({ status: "signed-out", hasEnded: true });
    expect(screen.getByText("Your session has ended. Sign in again.")).toBeInTheDocument();
  });
});
