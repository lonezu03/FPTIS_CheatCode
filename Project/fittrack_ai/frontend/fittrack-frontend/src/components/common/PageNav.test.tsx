import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import PageNav from "./PageNav";

afterEach(cleanup);

describe("PageNav", () => {
  it("stays hidden while the list fits on one page", () => {
    const { container, rerender } = render(<PageNav page={0} pages={0} onChange={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<PageNav page={0} pages={1} onChange={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });
  it("lets the user leave a page that became empty after a delete", () => {
    const onChange = vi.fn();
    render(<PageNav page={1} pages={1} onChange={onChange} />);
    expect(screen.getByRole("button", { name: "Trang sau" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Trang trước" }));
    expect(onChange).toHaveBeenCalledWith(0);
  });
});
