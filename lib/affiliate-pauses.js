// Admitad notified Lobbium of a temporary campaign suspension.
// Remove the hold after Admitad confirms that promotion can resume.
const SYMBOL_FASHION_CAMPAIGN_ID = 105191;
const SYMBOL_FASHION_PARTNER_ID = 150;
const SITE_ORIGIN = "https://www.lobbium.com";

export function isAffiliatePaused(partner) {
  return Number(partner.id) === SYMBOL_FASHION_PARTNER_ID ||
    Number(partner.admitad_id) === SYMBOL_FASHION_CAMPAIGN_ID;
}

export function isPausedAdmitadCampaign(id) {
  return Number(id) === SYMBOL_FASHION_CAMPAIGN_ID;
}

export function isPausedAffiliateDeal(deal) {
  if (Number(deal.affiliate_id) === SYMBOL_FASHION_PARTNER_ID) return true;
  if ([deal.partner, deal.title].some((name) => /\bsymbol\s+fashion\b/i.test(name || ""))) return true;
  try {
    const target = new URL(deal.url, SITE_ORIGIN);
    return ["www.lobbium.com", "lobbium.com"].includes(target.hostname) &&
      /^\/api\/affiliates\/150\/?$/.test(target.pathname);
  } catch {
    return false;
  }
}
