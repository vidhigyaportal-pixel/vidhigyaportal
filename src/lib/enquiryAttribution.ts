export function getEnquiryAttribution(search: string) {
  const params = new URLSearchParams(search);
  const readTag = (key: string) => params.get(key)?.trim().slice(0, 255) || null;

  return {
    utm_source: readTag("utm_source"),
    utm_medium: readTag("utm_medium"),
    utm_campaign: readTag("utm_campaign"),
  };
}
