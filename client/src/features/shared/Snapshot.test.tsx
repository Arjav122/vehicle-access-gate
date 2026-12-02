// Regression: the same snapshot shown in two places (arrivals + review queue) broke when one of
// them unmounted, because a shared blob URL was revoked. Now it is a data: URL.
import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { testQueryClient } from "@/test-utils";
import { Snapshot } from "./Snapshot";

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
const ID = "00000000-0000-4000-8000-0000000000e1";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Snapshot", () => {
  it("shows the photo from a data: URL that survives another copy unmounting", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(new Response(JPEG, { headers: { "Content-Type": "image/jpeg" } })),
      ),
    );
    const revoke = vi.spyOn(URL, "revokeObjectURL");
    const client = testQueryClient();
    const view = (both: boolean) => (
      <QueryClientProvider client={client}>
        <Snapshot eventId={ID} hasSnapshot />
        {both ? <Snapshot eventId={ID} hasSnapshot /> : null}
      </QueryClientProvider>
    );
    const { rerender } = render(view(true));
    const imgs = await screen.findAllByRole("img", { name: "Camera snapshot" });
    expect(imgs).toHaveLength(2);
    expect(imgs[0]?.getAttribute("src")).toMatch(/^data:image\/jpeg;base64,/);

    rerender(view(false)); // one copy goes away
    const left = screen.getByRole("img", { name: "Camera snapshot" });
    expect(left.getAttribute("src")).toMatch(/^data:image\/jpeg;base64,/);
    expect(revoke).not.toHaveBeenCalled();
  });

  it("shows a placeholder when there is no snapshot", () => {
    render(
      <QueryClientProvider client={testQueryClient()}>
        <Snapshot eventId={ID} hasSnapshot={false} />
      </QueryClientProvider>,
    );
    expect(screen.getByText("No snapshot")).toBeInTheDocument();
  });
});
