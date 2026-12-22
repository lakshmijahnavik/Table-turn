import { useQuery } from '@tanstack/react-query';
import api from '../api/client';

// The logged-in owner's restaurant, or null if they have not created one.
export function useMyRestaurant() {
  return useQuery({
    queryKey: ['my-restaurant'],
    queryFn: () => api.get('/restaurants/mine').then((res) => res.data.restaurant),
  });
}
