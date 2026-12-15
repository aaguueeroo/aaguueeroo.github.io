import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { renderWithProviders } from "../../tests/renderWithProviders";
import { Footer } from "../Footer";
import { officeScene } from "../footerScenes";

afterEach(cleanup);

describe("Footer", () => {
  it("has no picture unless a page gives it one", () => {
    const { container } = renderWithProviders(<Footer />);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByRole("button", { name: "Home" })).toBeInTheDocument();
  });

  it("puts a page's scene on top, as decoration loaded near the end", () => {
    const { container } = renderWithProviders(<Footer scene={officeScene} />);
    const picture = container.querySelector("img");

    expect(picture).toHaveAttribute("alt", "");
    expect(picture).toHaveAttribute("loading", "lazy");
    expect(picture).toHaveAttribute("width", String(officeScene.width));
    expect(picture?.closest("[aria-hidden='true']")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Home" })).toBeInTheDocument();
  });
});
