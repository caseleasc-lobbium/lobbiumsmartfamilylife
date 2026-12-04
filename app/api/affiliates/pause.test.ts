import { describe, expect, it, vi } from "vitest";
import { GET as listAffiliates } from "./route";
import { GET as followAffiliate } from "./[id]/route";
import { isPausedAdmitadCampaign, isPausedAffiliateDeal } from "@/lib/affiliate-pauses";

const { from } = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ getSupabase: () => ({ from }) }));

describe("affiliate promotion holds", () => {
  it("filters paused and inactive partners before limiting the public list", async () => {
    from.mockReturnValueOnce({
      select: () => ({
        order: async () => ({
          data: [
            { id: 150, is_active: true },
            { id: 151, admitad_id: 105191, is_active: true },
            { id: 152, is_active: false },
            { id: 153, is_active: true },
            { id: 114, is_active: true },
            { id: 191, is_active: true },
          ],
        }),
      }),
    });
    const response = await listAffiliates(
      new Request("https://www.lobbium.com/api/affiliates/?limit=1") as never
    );
    expect(await response.json()).toEqual([{ id: 153, is_active: true }]);
  });

  it.each([114, 150, 191])("stops link %i before looking up or recording a click", async (id) => {
    from.mockClear();
    const response = await followAffiliate(
      new Request(`https://www.lobbium.com/api/affiliates/${id}/`),
      { params: Promise.resolve({ id: String(id) }) }
    );
    expect(response.status).toBe(404);
    expect(response.headers.has("location")).toBe(false);
    expect(from).not.toHaveBeenCalled();
  });

  it("recognizes the campaign in existing deals without hiding unrelated offers", () => {
    expect(isPausedAffiliateDeal({ affiliate_id: 150 })).toBe(true);
    expect(isPausedAffiliateDeal({ title: "Symbol fashion Many GEOs" })).toBe(true);
    expect(isPausedAffiliateDeal({ url: "/api/affiliates/150/?src=newsletter" })).toBe(true);
    expect(isPausedAffiliateDeal({ url: "https://example.org/api/affiliates/150/" })).toBe(false);
    expect(isPausedAffiliateDeal({ url: "/api/affiliates/151/" })).toBe(false);
  });

  it("keeps the ended promotions out of the sync, deals and newsletter", () => {
    expect(isPausedAdmitadCampaign("26456")).toBe(true);
    expect(isPausedAdmitadCampaign(145575)).toBe(true);
    expect(isPausedAffiliateDeal({ affiliate_id: 114 })).toBe(true);
    expect(isPausedAffiliateDeal({ partner: "Humanic CZ&SK" })).toBe(true);
    expect(isPausedAffiliateDeal({ title: "Stylevana WW" })).toBe(true);
    expect(isPausedAffiliateDeal({ url: "https://lobbium.com/api/affiliates/191/" })).toBe(true);
    expect(isPausedAffiliateDeal({ url: "https://www.humanic.net/cz/damske/" })).toBe(true);
    expect(isPausedAffiliateDeal({ url: "https://www.humanic.net/de/" })).toBe(false);
    expect(isPausedAffiliateDeal({ url: "https://grfpr.com/g/unrelated/" })).toBe(false);
  });
});
