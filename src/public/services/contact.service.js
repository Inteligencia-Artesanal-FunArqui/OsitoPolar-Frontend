import httpInstance from '../../shared/http.instance.js';
import { contactFromApi } from '../contact.mapper.js';

/** GET /contact (anonymous): company contact data configured on the backend. Callers fall back to the static copy on failure. */
export async function fetchContact() {
  const response = await httpInstance.get('/contact');
  return contactFromApi(response.data);
}
