import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Route } from "@/routes/freshflix.search";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(), searchMedia: vi.fn(), params: { q: "dolittle", type: "translated" },
}));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({ options, useSearch: () => mocks.params }),
  useNavigate: () => mocks.navigate,
}));
vi.mock("@/lib/freshflix/movie-api", () => ({ searchMedia: mocks.searchMedia }));
vi.mock("@/components/freshflix/MediaCard", () => ({ MediaCard: ({ m }: { m: { title: string } }) => <span>{m.title}</span> }));
vi.mock("@/components/freshflix/AdSenseBanner", () => ({ AdSenseBanner: () => null }));

afterEach(() => { cleanup(); vi.clearAllMocks(); localStorage.clear(); });

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const Page = Route.options.component;
  if (!Page) throw new Error("Search page is missing");
  render(<QueryClientProvider client={client}><Page /></QueryClientProvider>);
}

describe("FreshFlix search page", () => {
  it("preserves the translated filter while typing a new query", async () => {
    mocks.searchMedia.mockResolvedValue([]);
    setup();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "avengers" } });
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalled());
    const navigation = mocks.navigate.mock.calls[0]?.[0];
    expect(navigation.search({ q: "dolittle", type: "translated" })).toEqual({ q: "avengers", type: "translated" });
  });
  it("keeps local matches after a successful empty online reply", async () => {
    mocks.searchMedia.mockResolvedValue([]);
    setup();
    await waitFor(() => expect(mocks.searchMedia).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());
    expect(screen.getAllByText("Dr. Dolittle 2").length).toBeGreaterThan(0);
  });
  it("retries failed online search while retaining local matches", async () => {
    mocks.searchMedia.mockRejectedValueOnce(new Error("Offline")).mockResolvedValue([]);
    setup();
    const retry = await screen.findByRole("button", { name: "Retry online search" });
    expect(screen.getAllByText("Dr. Dolittle 2").length).toBeGreaterThan(0);
    fireEvent.click(retry);
    await waitFor(() => expect(mocks.searchMedia).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  });
});