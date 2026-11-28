const safeUrl = url => typeof url === 'string' && /^https?:\/\//i.test(url);

/** GET /contact -> view model; unsafe social links (javascript:, data:) are dropped. */
export function contactFromApi(data) {
  const d = data && typeof data === 'object' ? data : {};
  return {
    company: d.company || '', product: d.product || '', email: d.email || '', phone: d.phone || '', address: d.address || '', hours: d.hours || '',
    social: (Array.isArray(d.social) ? d.social : []).filter(s => s && safeUrl(s.url)).map(s => ({ name: String(s.name || ''), url: s.url }))
  };
}
