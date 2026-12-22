import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { vi } from "vitest";
import { DateField } from "./DateField";
import { Field } from "./Field";
import { MoneyField } from "./MoneyField";
import { PercentField } from "./PercentField";
import { RecordPicker, type PickerOption } from "./RecordPicker";
import { SelectField } from "./SelectField";
import { SuggestField } from "./SuggestField";
import { TextArea } from "./TextArea";
import { TextField } from "./TextField";

describe("Field", () => {
  it("labels the control and shows an error as an alert", () => {
    render(
      <Field label="Name" error="Required">
        {({ id, describedBy, invalid }) => (
          <input id={id} aria-describedby={describedBy} aria-invalid={invalid} />
        )}
      </Field>,
    );
    const input = screen.getByLabelText("Name");
    expect(input).toBeInvalid();
    expect(screen.getByRole("alert")).toHaveTextContent("Required");
    expect(input).toHaveAccessibleDescription("Required");
  });

  it("shows a hint until there is an error", () => {
    const { rerender } = render(
      <Field label="Name" hint="Full name">
        {({ id, describedBy }) => <input id={id} aria-describedby={describedBy} />}
      </Field>,
    );
    expect(screen.getByLabelText("Name")).toHaveAccessibleDescription("Full name");
    rerender(
      <Field label="Name" hint="Full name" error="Required">
        {({ id, describedBy }) => <input id={id} aria-describedby={describedBy} />}
      </Field>,
    );
    expect(screen.queryByText("Full name")).not.toBeInTheDocument();
  });

  it("has no description when there is neither hint nor error", () => {
    render(
      <Field label="Name">
        {({ id, describedBy }) => <input id={id} aria-describedby={describedBy} />}
      </Field>,
    );
    expect(screen.getByLabelText("Name")).not.toHaveAttribute("aria-describedby");
  });
});

describe("TextField, TextArea, DateField and SelectField", () => {
  it("TextField takes typing and shows its error", async () => {
    const onChange = vi.fn();
    render(<TextField label="Email" error="Bad email" onChange={onChange} />);
    await userEvent.type(screen.getByLabelText("Email"), "a");
    expect(onChange).toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Bad email");
  });

  it("TextField shows a hint", () => {
    render(<TextField label="Phone" hint="With area code" />);
    expect(screen.getByText("With area code")).toBeInTheDocument();
  });

  it("TextArea takes typing and has three rows by default", async () => {
    const onChange = vi.fn();
    render(<TextArea label="Notes" onChange={onChange} />);
    const area = screen.getByLabelText("Notes");
    expect(area).toHaveAttribute("rows", "3");
    await userEvent.type(area, "hi");
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("DateField is a date input", () => {
    render(<DateField label="Close date" defaultValue="2026-05-01" />);
    expect(screen.getByLabelText("Close date")).toHaveAttribute("type", "date");
    expect(screen.getByLabelText("Close date")).toHaveValue("2026-05-01");
  });

  it("SelectField ticks the chosen option and reports a new one", async () => {
    const onChange = vi.fn();
    render(
      <SelectField
        label="Stage"
        value="new"
        options={[
          { value: "new", label: "New" },
          { value: "won", label: "Won" },
        ]}
        onChange={onChange}
        error="Pick one"
      />,
    );
    await userEvent.click(screen.getByRole("combobox", { name: "Stage" }));
    expect(screen.getByRole("option", { name: "New" })).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("option", { name: "Won" }));
    expect(onChange).toHaveBeenCalledWith("won");
    expect(screen.getByRole("alert")).toHaveTextContent("Pick one");
  });
});

function Money({ initial = null as number | null, onChange = vi.fn(), onBlur = vi.fn() }) {
  const [value, setValue] = useState<number | null>(initial);
  return (
    <>
      <MoneyField
        label="Value"
        value={value}
        onChange={(v) => {
          setValue(v);
          onChange(v);
        }}
        onBlur={onBlur}
        error="Too low"
      />
      <button onClick={() => setValue(5000)}>Set outside</button>
    </>
  );
}

describe("MoneyField", () => {
  it("reports whole dollars as they are typed", async () => {
    const onChange = vi.fn();
    render(<Money onChange={onChange} />);
    await userEvent.type(screen.getByLabelText("Value"), "1,250");
    expect(onChange).toHaveBeenLastCalledWith(1250);
  });

  it("groups digits on blur and shows plain digits on focus", async () => {
    const onBlur = vi.fn();
    render(<Money initial={null} onBlur={onBlur} />);
    const input = screen.getByLabelText("Value");
    await userEvent.type(input, "12000");
    await userEvent.tab();
    expect(input).toHaveValue("12,000");
    expect(onBlur).toHaveBeenCalled();
    await userEvent.click(input);
    expect(input).toHaveValue("12000");
  });

  it("reports null for text that is not a number, and for empty text", async () => {
    const onChange = vi.fn();
    render(<Money onChange={onChange} />);
    const input = screen.getByLabelText("Value");
    await userEvent.type(input, "abc");
    expect(onChange).toHaveBeenLastCalledWith(null);
    await userEvent.clear(input);
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it("follows a change that comes from outside", async () => {
    render(<Money />);
    await userEvent.click(screen.getByRole("button", { name: "Set outside" }));
    expect(screen.getByLabelText("Value")).toHaveValue("5000");
  });

  it("shows its error", () => {
    render(<Money />);
    expect(screen.getByRole("alert")).toHaveTextContent("Too low");
  });
});

function Percent({ onChange = vi.fn() }) {
  const [value, setValue] = useState<number | null>(25);
  return (
    <>
      <PercentField
        label="Probability"
        value={value}
        onChange={(v) => {
          setValue(v);
          onChange(v);
        }}
      />
      <button onClick={() => setValue(90)}>Set outside</button>
    </>
  );
}

describe("PercentField", () => {
  it("starts with the value and reports typed numbers", async () => {
    const onChange = vi.fn();
    render(<Percent onChange={onChange} />);
    const input = screen.getByLabelText("Probability");
    expect(input).toHaveValue("25");
    await userEvent.clear(input);
    expect(onChange).toHaveBeenLastCalledWith(null);
    await userEvent.type(input, "40%");
    expect(onChange).toHaveBeenLastCalledWith(40);
  });

  it("reports null for text that is not a number", async () => {
    const onChange = vi.fn();
    render(<Percent onChange={onChange} />);
    await userEvent.type(screen.getByLabelText("Probability"), "x");
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it("follows a change that comes from outside", async () => {
    render(<Percent />);
    await userEvent.click(screen.getByRole("button", { name: "Set outside" }));
    expect(screen.getByLabelText("Probability")).toHaveValue("90");
  });
});

const options: PickerOption[] = [
  { id: 1, label: "Ada Lovelace", detail: "Analytical Co", first: true },
  { id: 2, label: "Grace Hopper", detail: "Navy" },
  { id: 3, label: "Alan Turing", detail: null },
];

function Picker({
  initial = null as number | null,
  clearable = false,
  onChange = vi.fn(),
  items = options,
}) {
  const [value, setValue] = useState<number | null>(initial);
  return (
    <RecordPicker
      label="Contact"
      value={value}
      options={items}
      clearable={clearable}
      firstLabel="At this company"
      onChange={(id) => {
        setValue(id);
        onChange(id);
      }}
    />
  );
}

describe("RecordPicker", () => {
  it("shows the placeholder, then lists options in groups when opened", async () => {
    render(<Picker />);
    const trigger = screen.getByRole("combobox", { name: "Contact" });
    expect(trigger).toHaveTextContent("Pick one");
    await userEvent.click(trigger);
    expect(await screen.findByText("At this company")).toBeInTheDocument();
    expect(screen.getByText("Everyone else")).toBeInTheDocument();
    expect(screen.getAllByRole("option")).toHaveLength(3);
  });

  it("chooses an option by click and shows it on the button", async () => {
    const onChange = vi.fn();
    render(<Picker onChange={onChange} />);
    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.click(await screen.findByRole("option", { name: /Grace Hopper/ }));
    expect(onChange).toHaveBeenCalledWith(2);
    expect(screen.getByRole("combobox")).toHaveTextContent("Grace Hopper");
  });

  it("filters by what is typed, including the detail", async () => {
    render(<Picker />);
    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.type(await screen.findByLabelText("Search contact"), "navy");
    expect(screen.getAllByRole("option")).toHaveLength(1);
    expect(screen.getByRole("option", { name: /Grace Hopper/ })).toBeInTheDocument();
  });

  it("says when nothing matches", async () => {
    render(<Picker />);
    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.type(await screen.findByLabelText("Search contact"), "zzz");
    expect(screen.getByText("Nothing matches.")).toBeInTheDocument();
  });

  it("moves with the arrow keys and chooses with Enter", async () => {
    const onChange = vi.fn();
    render(<Picker onChange={onChange} />);
    await userEvent.click(screen.getByRole("combobox"));
    await screen.findByLabelText("Search contact");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowUp}{Enter}");
    expect(onChange).toHaveBeenCalledWith(2);
  });

  it("does not run past the ends of the list", async () => {
    const onChange = vi.fn();
    render(<Picker onChange={onChange} />);
    await userEvent.click(screen.getByRole("combobox"));
    await screen.findByLabelText("Search contact");
    await userEvent.keyboard("{ArrowUp}{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}{Enter}");
    expect(onChange).toHaveBeenCalledWith(3);
  });

  it("does nothing on Enter when nothing matches", async () => {
    const onChange = vi.fn();
    render(<Picker onChange={onChange} />);
    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.type(await screen.findByLabelText("Search contact"), "zzz{Enter}");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("can clear a clearable choice", async () => {
    const onChange = vi.fn();
    render(<Picker initial={1} clearable onChange={onChange} />);
    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.click(await screen.findByRole("button", { name: /Clear/ }));
    expect(onChange).toHaveBeenCalledWith(null);
    expect(screen.getByRole("combobox")).toHaveTextContent("Pick one");
  });

  it("has no clear button when nothing is chosen", async () => {
    render(<Picker clearable />);
    await userEvent.click(screen.getByRole("combobox"));
    await screen.findByLabelText("Search contact");
    expect(screen.queryByRole("button", { name: /Clear/ })).not.toBeInTheDocument();
  });

  it("closes on Escape and forgets the search", async () => {
    render(<Picker />);
    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.type(await screen.findByLabelText("Search contact"), "ada");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("combobox"));
    expect(await screen.findByLabelText("Search contact")).toHaveValue("");
  });

  it("highlights an option under the mouse", async () => {
    const onChange = vi.fn();
    render(<Picker onChange={onChange} />);
    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.hover(await screen.findByRole("option", { name: /Alan Turing/ }));
    await userEvent.keyboard("{Enter}");
    expect(onChange).toHaveBeenCalledWith(3);
  });

  it("shows only options without groups when none is marked first", async () => {
    render(<Picker items={options.slice(1)} />);
    await userEvent.click(screen.getByRole("combobox"));
    await screen.findByLabelText("Search contact");
    expect(screen.queryByText("At this company")).not.toBeInTheDocument();
  });
});

describe("DateField calendar", () => {
  const openCalendar = () => userEvent.click(screen.getByRole("button", { name: "Open calendar" }));

  it("writes the picked day into the date box", async () => {
    const onChange = vi.fn();
    render(<DateField label="Close date" defaultValue="2026-05-01" onChange={onChange} />);
    await openCalendar();
    await userEvent.click(screen.getByRole("button", { name: /May 20th, 2026/ }));
    expect(screen.getByLabelText("Close date")).toHaveValue("2026-05-20");
    expect(onChange).toHaveBeenCalled();
    expect(screen.queryByRole("grid")).not.toBeInTheDocument();
  });

  it("clears the date", async () => {
    render(<DateField label="Close date" defaultValue="2026-05-01" />);
    await openCalendar();
    await userEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByLabelText("Close date")).toHaveValue("");
  });

  it("does not offer days before the minimum", async () => {
    render(<DateField label="Close date" defaultValue="2026-05-10" min="2026-05-05" />);
    await openCalendar();
    expect(screen.getByRole("button", { name: /May 4th, 2026/ })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Go to the Next Month" }));
    expect(screen.getByRole("grid")).toHaveAccessibleName("June 2026");
  });
});

function Industry({ onSubmit = vi.fn() }) {
  const [value, setValue] = useState("");
  return (
    <form onSubmit={onSubmit}>
      <SuggestField
        label="Industry"
        value={value}
        onChange={setValue}
        options={["Finance", "Healthcare", "Logistics"]}
      />
    </form>
  );
}

describe("SuggestField", () => {
  const box = () => screen.getByRole("combobox", { name: "Industry" });

  it("narrows the list as you type and picks with the keyboard", async () => {
    render(<Industry />);
    await userEvent.type(box(), "h");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Healthcare"]);
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(box()).toHaveValue("Healthcare");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("shows the whole list again, with the chosen one ticked", async () => {
    render(<Industry />);
    await userEvent.click(box());
    await userEvent.click(screen.getByRole("option", { name: "Finance" }));
    await userEvent.click(box());
    expect(screen.getAllByRole("option")).toHaveLength(3);
    expect(screen.getByRole("option", { name: "Finance" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("keeps text that is not in the list", async () => {
    render(<Industry />);
    await userEvent.type(box(), "Farming");
    await userEvent.tab();
    expect(box()).toHaveValue("Farming");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });
});
