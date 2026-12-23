import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { DashboardNewTransactionMenu } from "./DashboardNewTransactionMenu";

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
}

function renderMenu() {
  return render(
    <MemoryRouter initialEntries={["/dashboard"]}>
      <DashboardNewTransactionMenu />
      <Routes>
        <Route path="*" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>
  );
}

describe("DashboardNewTransactionMenu", () => {
  it("is closed by default with correct aria attributes", () => {
    renderMenu();
    const trigger = screen.getByRole("button", { name: "+ New Transaction" });
    expect(trigger).toHaveAttribute("aria-haspopup", "true");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("opens and closes on trigger click", () => {
    renderMenu();
    const trigger = screen.getByRole("button", { name: "+ New Transaction" });
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("menu")).toBeInTheDocument();
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("closes on Escape", () => {
    renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "+ New Transaction" }));
    expect(screen.getByRole("menu")).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("closes on outside click", () => {
    renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "+ New Transaction" }));
    expect(screen.getByRole("menu")).toBeInTheDocument();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("navigates to /purchase/add-stock and closes the menu on New Purchase", () => {
    renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "+ New Transaction" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "New Purchase" }));
    expect(screen.getByTestId("location")).toHaveTextContent("/purchase/add-stock");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("navigates to /sales/manual on New Sale", () => {
    renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "+ New Transaction" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "New Sale" }));
    expect(screen.getByTestId("location")).toHaveTextContent("/sales/manual");
  });
});