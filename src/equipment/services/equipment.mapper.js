/** POST /equipments/{id}/readings answers 202 {status:'accepted', persisted:false}: there is no id to read. */
export function readingOutcome(response = {}) {
  const data = response.data || {};
  const persisted = response.status !== 202 && data.persisted !== false;
  return { accepted: true, persisted, id: data.id ?? null };
}
