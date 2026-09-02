// api-firebase.ts - Firebase Cloud Functions API client
import { auth } from './firebase';
import type { User, Notification, Artwork, Order } from './types';

const getBaseUrl = () => {
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
  return `https://us-central1-${projectId}.cloudfunctions.net/api`;
};

// Get current Firebase auth token
async function getAuthToken(): Promise<string> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Not authenticated');
  return currentUser.getIdToken();
}

// Generic API wrapper
async function apiCall<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = await getAuthToken();
  const url = `${getBaseUrl()}${endpoint}`;
  
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
      ...options.headers,
    },
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'API request failed');
  }

  return response.json();
}

// Artwork API
export async function fetchArtworks(params?: {
  category?: string;
  artistId?: string;
  search?: string;
}): Promise<Artwork[]> {
  const queryString = new URLSearchParams(params as any).toString();
  const endpoint = `/artworks${queryString ? `?${queryString}` : ''}`;
  return apiCall<Artwork[]>(endpoint);
}

export async function fetchArtwork(id: string): Promise<Artwork> {
  return apiCall<Artwork>(`/artworks/${id}`);
}

export async function createArtwork(data: {
  title: string;
  description?: string;
  price: number;
  category: string;
  imageUrl?: string;
}): Promise<Artwork> {
  return apiCall<Artwork>('/artworks', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateArtwork(
  id: string,
  data: Partial<Artwork>
): Promise<Artwork> {
  return apiCall<Artwork>(`/artworks/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function deleteArtwork(id: string): Promise<void> {
  return apiCall<void>(`/artworks/${id}`, {
    method: 'DELETE',
  });
}

// Order API
export async function createOrder(data: {
  artworkId: string;
  customerEmail: string;
  customerPhone?: string;
}): Promise<Order> {
  return apiCall<Order>('/orders', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function fetchOrders(params?: {
  status?: string;
}): Promise<Order[]> {
  const queryString = new URLSearchParams(params as any).toString();
  const endpoint = `/orders${queryString ? `?${queryString}` : ''}`;
  return apiCall<Order[]>(endpoint);
}

// Notification API
export async function fetchNotifications(): Promise<Notification[]> {
  return apiCall<Notification[]>('/notifications');
}

export async function markNotificationRead(id: string): Promise<void> {
  return apiCall<void>(`/notifications/${id}/read`, {
    method: 'PATCH',
  });
}

// User API
export async function fetchUser(): Promise<User> {
  return apiCall<User>('/user');
}

export async function updateUser(data: Partial<User>): Promise<User> {
  return apiCall<User>('/user', {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

// File upload API
export async function getUploadUrl(data: {
  fileType: 'artwork' | 'avatar';
  fileName: string;
  contentType?: string;
}): Promise<{
  uploadUrl: string;
  filePath: string;
  publicUrl: string;
}> {
  return apiCall<{ uploadUrl: string; filePath: string; publicUrl: string }>(
    '/upload/url',
    {
      method: 'POST',
      body: JSON.stringify(data),
    }
  );
}

// Upload file to signed URL
export async function uploadToSignedUrl(
  uploadUrl: string,
  file: File,
  contentType?: string
): Promise<void> {
  const response = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': contentType || file.type,
    },
    body: file,
  });

  if (!response.ok) {
    throw new Error('Failed to upload file');
  }
}

// Password reset
export async function requestPasswordReset(email: string): Promise<void> {
  await fetch(`${getBaseUrl()}/password-reset/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
}

export async function resetPassword(token: string, newPassword: string): Promise<void> {
  await fetch(`${getBaseUrl()}/password-reset/reset`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, newPassword }),
  });
}
