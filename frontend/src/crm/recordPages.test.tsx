import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useNavigate } from "react-router-dom";
import { keys } from "../api/keys";
import { EmptyTimeline, STAMPS, makeDeal, renderWithApp, stubApi } from "../test-utils";
import { ContactPage } from "./contacts/ContactPage";
import { DealPage } from "./deals/DealPage";
import { OrganizationPage } from "./organizations/OrganizationPage";

const user = () => userEvent.setup({ pointerEventsCheck: 0 });

const makeContact = (id: number) => ({
  ...STAMPS,
  id,
  name: `Contact ${id}`,
  email: null,
  phone: null,
  job_title: null,
  organization_id: null,
  organization_name: null,
  status: "lead",
  deals: [],
});

const makeOrganization = (id: number) => ({
  ...STAMPS,
  id,
  name: `Organization ${id}`,
  website: null,
  industry: null,
  notes: null,
  contacts: [],
  deals: [],
});

/** Opens record 1 with record 2 already loaded, and returns a way to move between them. */
function openFirstRecord(kind: "contacts" | "deals" | "organizations") {
  stubApi({
    [`GET /${kind}/1/timeline`]: EmptyTimeline,
    [`GET /${kind}/2/timeline`]: EmptyTimeline,
  });
  let navigate: ReturnType<typeof useNavigate>;
  function Navigator() {
    navigate = useNavigate();
    return null;
  }
  renderWithApp(
    <>
      <Navigator />
      <Routes>
        <Route path="/contacts/:id" element={<ContactPage />} />
        <Route path="/deals/:id" element={<DealPage />} />
        <Route path="/organizations/:id" element={<OrganizationPage />} />
      </Routes>
    </>,
    (qc) => {
      for (const id of [1, 2]) {
        qc.setQueryData(keys.contact(id), makeContact(id));
        qc.setQueryData(keys.deal(id), makeDeal(id));
        qc.setQueryData(keys.organization(id), makeOrganization(id));
      }
      qc.setQueryData(keys.organizations, []);
      qc.setQueryData(keys.contacts, []);
    },
    `/${kind}/1`,
  );
  return (id: number) => act(async () => navigate(`/${kind}/${id}`));
}

afterEach(() => vi.unstubAllGlobals());

describe("moving from one record to another that is already loaded", () => {
  it.each([
    ["contacts", "Contact 2"],
    ["deals", "Deal 2"],
  ] as const)("starts with an empty activity form on %s", async (kind, nextName) => {
    const goTo = openFirstRecord(kind);
    await user().type(screen.getByLabelText("Description"), "Only about the first one");
    await goTo(2);
    expect(screen.getByRole("heading", { name: nextName })).toBeInTheDocument();
    expect(screen.getByLabelText("Description")).toHaveValue("");
  });

  it.each([
    ["contacts", "Contact 2"],
    ["deals", "Deal 2"],
    ["organizations", "Organization 2"],
  ] as const)("closes the edit form of the last one on %s", async (kind, nextName) => {
    const goTo = openFirstRecord(kind);
    await user().click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await goTo(2);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: nextName })).toBeInTheDocument();
  });
});
