const SITE_ORIGIN = "https://www.lobbium.com";

// Symbol Fashion is temporarily paused. Humanic CZ&SK and Stylevana WW ended.
const pausedPartners = [
  {
    id: 150,
    campaignId: 105191,
    name: /\bsymbol\s+fashion\b/i,
  },
  {
    id: 114,
    campaignId: 26456,
    name: /^(?:humanic|humanic\s*cz\s*&?\s*sk)$/i,
    link: /^(?:bednari\.com\/g\/26l34mud9q5026684ff6802cfca7bc|(?:www\.)?humanic\.net\/(?:cz|sk)(?:\/.*)?)$/i,
  },
  {
    id: 191,
    campaignId: 145575,
    name: /\bstylevana\b/i,
    link: /^grfpr\.com\/g\/zaxgnm7sp35026684ff6590a2462b6$/i,
  },
];

export function isAffiliatePaused(partner) {
  return pausedPartners.some(
    ({ id, campaignId }) => id === Number(partner.id) || campaignId === Number(partner.admitad_id)
  );
}

export function isPausedAdmitadCampaign(id) {
  return pausedPartners.some(({ campaignId }) => campaignId === Number(id));
}

export function isPausedAffiliateDeal(deal) {
  const affiliateId = Number(deal.affiliate_id);
  if (isAffiliatePaused({ id: affiliateId })) return true;
  if (!affiliateId && pausedPartners.some(({ name }) =>
    [deal.partner, deal.title].some((value) => name.test((value || "").trim()))
  )) return true;

  try {
    const target = new URL(deal.url, SITE_ORIGIN);
    if (["www.lobbium.com", "lobbium.com"].includes(target.hostname)) {
      const match = target.pathname.match(/^\/api\/affiliates\/(\d+)\/?$/);
      return Boolean(match && isAffiliatePaused({ id: match[1] }));
    }
    const linkKey = `${target.hostname}${target.pathname.replace(/\/+$/, "")}`;
    return pausedPartners.some(({ link }) => link?.test(linkKey));
  } catch {
    return false;
  }
}
