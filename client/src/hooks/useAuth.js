import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api, { clearToken, getToken, setToken } from '../api/client';

// Who is logged in? Returns null for a guest.
export function useCurrentUser() {
  return useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      if (!getToken()) return null;
      try {
        const res = await api.get('/auth/me');
        return res.data.user;
      } catch (error) {
        if (error.response?.status === 401) {
          clearToken(); // the token expired or is invalid
          return null;
        }
        throw error;
      }
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

// Login and register do the same thing afterwards, so they share this hook.
// action is 'login' or 'register'.
export function useAuthMutation(action) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (form) => api.post(`/auth/${action}`, form).then((res) => res.data),
    onSuccess: ({ token, user }) => {
      setToken(token);
      queryClient.setQueryData(['me'], user);
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return () => {
    clearToken();
    queryClient.setQueryData(['me'], null);
    // Forget everything else we fetched as this user.
    queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
  };
}
