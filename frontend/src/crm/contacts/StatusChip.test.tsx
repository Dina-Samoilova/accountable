import { render, screen } from "@testing-library/react";
import { STATUS_LABEL, StatusChip } from "./StatusChip";

describe("StatusChip", () => {
  it.each(["lead", "qualified", "customer"] as const)("labels the %s status", (status) => {
    render(<StatusChip status={status} />);
    expect(screen.getByText(STATUS_LABEL[status])).toBeInTheDocument();
  });
});
