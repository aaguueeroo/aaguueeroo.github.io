import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../../tests/renderWithProviders";
import OfficePage from "../OfficePage";

// The live room needs WebAssembly and a real canvas; the page test only needs the still room.
vi.mock("../riveRoom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../riveRoom")>()),
  startRoom: () => new Promise(() => {}),
}));

afterEach(cleanup);

describe("OfficePage", () => {
  it("shows the name plaque, the ways in and a way back", () => {
    renderWithProviders(<OfficePage />);
    expect(screen.getByRole("heading", { level: 1, name: "Hulia Agüero" })).toBeInTheDocument();
    expect(screen.getByText("Tireless Builder")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Enter the office" })).toBeInTheDocument();
    expect(screen.getByText("Scroll or knock to open")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to the portfolio" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("img", { name: /Julia's office/ })).toBeInTheDocument();
  });
});
