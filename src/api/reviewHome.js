import client from './client';
import { documentRegistrationApi } from './documentRegistration';
import { logout } from './auth';

export const reviewHomeApi = {
  async list({ signal }) {
    const { data } = await client.get('/reviews', { signal });
    return data.data;
  },
  getReview: documentRegistrationApi.getReview,
  async remove(reviewId) {
    await client.delete('/reviews/' + encodeURIComponent(reviewId));
  },
  logout,
};
