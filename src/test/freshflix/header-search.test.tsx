import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps, MouseEventHandler, ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QuickSearch, mergeQuickSearchMedia } from "@/components/freshflix/QuickSearch";
import type { MediaCardData } from "@/lib/freshflix/movie-catalog";

const mocks = vi.hoisted(() => ({ navigate: vi.fn(), search: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mocks.navigate,
  Link: ({ children, onClick, ...props }: {
    children: ReactNode;
    onClick?: MouseEventHandler<HTMLAnchorElement>;
    to: string;
    params?: Record<string, string>;
    search?: Record<string, string>;
  }) => <a href="#" onClick={onClick} {...props}>{children}</a>,
}));
vi.mock("@/lib/freshflix/movie-api", () => ({ searchMedia: mocks.search }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  localStorage.clear();
});

function setup() {
  HTMLElement.prototype.scrollIntoView = vi.fn();
  mocks.search.mockResolvedValue([]);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><QuickSearch /></QueryClientProvider>);
  return screen.getByRole("combobox");
}

const movie = (id: number, title: string, year = "2026"): MediaCardData => ({
  id, kind: "movie", title, year, poster: null, backdrop: null, rating: 0, overview: "",
});

describe("FreshFlix header search", () => {
  it("opens a keyboard-selected local release directly", async () => {
    const input = setup();
    fireEvent.change(input, { target: { value: "dolitle" } });
    await screen.findByRole("option", { name: /Dr. Dolittle 2/i });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(mocks.navigate).toHaveBeenCalledWith(expect.objectContaining({
      to: "/freshflix/movie/$id",
      params: { id: expect.stringMatching(/^-/) },
    }));
    expect(mocks.navigate).not.toHaveBeenCalledWith(expect.objectContaining({ to: "/freshflix/search" }));
  });

  it("hands Enter without a selection to the dedicated results page", () => {
    const input = setup();
    fireEvent.change(input, { target: { value: "dolitle" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(mocks.navigate).toHaveBeenCalledWith({ to: "/freshflix/search", search: { q: "dolitle" } });
  });

  it("keeps local matches first and removes their remote duplicates", () => {
    const local = { ...movie(-10, "Local Release"), lugandaVj: "VJ Junior" };
    const remote = movie(20, "Remote Release");
    const merged = mergeQuickSearchMedia([local], [movie(30, "Local Release", "2026"), local, remote]);
    expect(merged.map((item) => item.id)).toEqual([-10, 20]);
  });
});
