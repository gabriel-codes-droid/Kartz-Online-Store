// firebase-services.ts - All backend logic using Firebase SDKs (free tier)
import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  setDoc,
  query, 
  where, 
  orderBy, 
  limit, 
  serverTimestamp,
  Timestamp,
  writeBatch,
  getCountFromServer,
  type WriteBatch
} from 'firebase/firestore';
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signOut, 
  updateProfile,
  sendPasswordResetEmail,
  verifyPasswordResetCode,
  confirmPasswordReset
} from 'firebase/auth';
import { 
  ref, 
  uploadBytes, 
  getDownloadURL, 
  deleteObject 
} from 'firebase/storage';
import { auth, db, storage } from './firebase';
import type { ArtworkPhoto } from './image';
import type { User, Artwork, Order, Notification, UpgradePayload } from './types';

// ==================== AUTHENTICATION ====================

// Profiles are private, so taken names live in their own public collection.
export async function isUsernameTaken(username: string): Promise<boolean> {
  return (await getDoc(doc(db, 'usernames', username.trim().toLowerCase()))).exists();
}

export async function registerUser(email: string, password: string, username: string, displayName?: string) {
  // Check if username exists
  if (await isUsernameTaken(username)) {
    throw new Error('Username already exists');
  }
  
  // Create Firebase Auth user
  const userCredential = await createUserWithEmailAndPassword(auth, email, password);
  
  // Reserve the username and create the profile together, or not at all.
  const batch = writeBatch(db);
  batch.set(doc(db, 'usernames', username.toLowerCase()), { uid: userCredential.user.uid });
  batch.set(doc(db, 'users', userCredential.user.uid), {
    username: username.toLowerCase(),
    email: email.toLowerCase(),
    role: 'user',
    phone: '',
    displayName: displayName || username,
    bio: '',
    avatar: '',
    subaccountId: '',
    mobileProvider: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    // Do not leave a login behind that has no profile: the email would be stuck.
    await userCredential.user.delete().catch(() => undefined);
    throw error;
  }

  if (displayName) {
    await updateProfile(userCredential.user, { displayName }).catch(() => undefined);
  }
  
  return {
    id: userCredential.user.uid,
    username: username.toLowerCase(),
    email: email.toLowerCase(),
    role: 'user',
    phone: '',
    displayName: displayName || username,
    bio: '',
    avatar: '',
    subaccountId: '',
    mobileProvider: '',
    createdAt: new Date().toISOString(),
  };
}

export async function loginUser(email: string, password: string) {
  const userCredential = await signInWithEmailAndPassword(auth, email, password);
  return userCredential.user;
}

export async function logoutUser() {
  await signOut(auth);
}

export async function getCurrentUser() {
  const currentUser = auth.currentUser;
  if (!currentUser) return null;
  
  const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
  const userData = userDoc.data();
  
  return {
    id: currentUser.uid,
    username: userData?.username || currentUser.displayName || '',
    email: currentUser.email || '',
    role: userData?.role || 'user',
    phone: userData?.phone || '',
    displayName: userData?.displayName || currentUser.displayName || '',
    bio: userData?.bio || '',
    avatar: userData?.avatar || '',
    subaccountId: userData?.subaccountId || '',
    mobileProvider: userData?.mobileProvider || '',
    createdAt: userData?.createdAt?.toDate?.().toISOString() || new Date().toISOString(),
  };
}

// Turn the signed-in user into an artist and save their seller details.
export async function becomeArtist(details: UpgradePayload): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Not authenticated');

  const userRef = doc(db, 'users', currentUser.uid);
  const role = (await getDoc(userRef)).data()?.role || 'user';
  await updateDoc(userRef, {
    displayName: details.displayName,
    phone: details.phone,
    mobileProvider: details.mobileProvider,
    bio: details.bio || '',
    // Artists and admins keep the role they already have.
    ...(role === 'user' ? { role: 'artist' } : {}),
    updatedAt: serverTimestamp(),
  });
}

export async function updateUserProfile(updates: Partial<User>) {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Not authenticated');
  
  const userRef = doc(db, 'users', currentUser.uid);
  await updateDoc(userRef, {
    ...updates,
    updatedAt: serverTimestamp(),
  });
  
  const updatedDoc = await getDoc(userRef);
  const userData = updatedDoc.data();
  
  return {
    id: updatedDoc.id,
    username: userData?.username,
    email: userData?.email,
    role: userData?.role,
    phone: userData?.phone,
    displayName: userData?.displayName,
    bio: userData?.bio,
    avatar: userData?.avatar,
    subaccountId: userData?.subaccountId,
    mobileProvider: userData?.mobileProvider,
    createdAt: userData?.createdAt?.toDate ? userData.createdAt.toDate().toISOString() : new Date().toISOString(),
  };
}

// ==================== ARTWORKS ====================

export async function getArtworks(filters?: {
  category?: string;
  artistId?: string;
  search?: string;
}): Promise<Artwork[]> {
  let artworksQuery = query(collection(db, 'artworks'));
  
  if (filters?.category) {
    artworksQuery = query(artworksQuery, where('category', '==', filters.category));
  }
  
  if (filters?.artistId) {
    artworksQuery = query(artworksQuery, where('artistId', '==', filters.artistId));
  }
  
  if (filters?.search) {
    artworksQuery = query(artworksQuery, where('title', '>=', filters.search));
    artworksQuery = query(artworksQuery, where('title', '<=', filters.search + '\uf8ff'));
  }
  
  artworksQuery = query(artworksQuery, where('sold', '==', false));
  artworksQuery = query(artworksQuery, orderBy('createdAt', 'desc'));
  artworksQuery = query(artworksQuery, limit(50));
  
  const snapshot = await getDocs(artworksQuery);
  return snapshot.docs.map(d => ({
    id: d.id,
    _id: d.id,
    ...d.data(),
    createdAt: d.data().createdAt?.toDate?.().toISOString() || new Date().toISOString(),
    updatedAt: d.data().updatedAt?.toDate?.().toISOString() || new Date().toISOString(),
  })) as unknown as Artwork[];
}

function toArtwork(id: string, data: Record<string, any>): Artwork {
  return {
    ...data,
    id,
    _id: id,
    createdAt: data.createdAt?.toDate?.().toISOString() || new Date().toISOString(),
    updatedAt: data.updatedAt?.toDate?.().toISOString() || new Date().toISOString(),
  } as unknown as Artwork;
}

// Public catalogue, newest first. Uses only Firestore's automatic single-field
// index, so category, search and price sorting happen in the page.
export async function getCatalogue(max = 200): Promise<Artwork[]> {
  const snap = await getDocs(
    query(collection(db, 'artworks'), orderBy('createdAt', 'desc'), limit(max))
  );
  return snap.docs.map((d) => toArtwork(d.id, d.data()));
}

// Every artwork by one artist, newest first.
export async function getArtworksByArtist(artistId: string): Promise<Artwork[]> {
  const snap = await getDocs(
    query(collection(db, 'artworks'), where('artistId', '==', artistId))
  );
  return snap.docs
    .map((d) => toArtwork(d.id, d.data()))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getArtwork(id: string): Promise<Artwork> {
  const artworkRef = doc(db, 'artworks', id);
  const snap = await getDoc(artworkRef);
  if (!snap.exists()) throw new Error('Artwork not found');
  
  return {
    id: snap.id,
    _id: snap.id,
    ...snap.data(),
    createdAt: snap.data().createdAt?.toDate?.().toISOString() || new Date().toISOString(),
    updatedAt: snap.data().updatedAt?.toDate?.().toISOString() || new Date().toISOString(),
  } as unknown as Artwork;
}

export async function createArtwork(data: {
  title: string;
  description?: string;
  price: number;
  category: string;
  photo: ArtworkPhoto;
}): Promise<{ _id: string }> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Not authenticated');
  
  const profile = (await getDoc(doc(db, 'users', currentUser.uid))).data();
  if (profile?.role !== 'artist' && profile?.role !== 'admin') {
    throw new Error('Only artists can create artworks');
  }
  
  const artworkRef = doc(collection(db, 'artworks'));
  const batch = writeBatch(db);
  batch.set(artworkRef, {
    title: data.title,
    description: data.description || '',
    price: Number(data.price),
    category: data.category,
    // Lists show this small copy; the detail page loads the full photo.
    imageUrl: data.photo.thumb,
    artistId: currentUser.uid,
    // User profiles are private, so the public name is stored on the artwork.
    artistName: profile.displayName || profile.username || '',
    sold: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'artworkImages', artworkRef.id), { data: data.photo.full });
  await batch.commit();
  return { _id: artworkRef.id };
}

/** Full-size photo, or '' when the artwork only has its imageUrl. */
export async function getArtworkPhoto(id: string): Promise<string> {
  return (await getDoc(doc(db, 'artworkImages', id))).data()?.data || '';
}

export async function getLikes(id: string): Promise<{ count: number; liked: boolean }> {
  const likes = collection(db, 'artworks', id, 'likes');
  const uid = auth.currentUser?.uid;
  const [total, mine] = await Promise.all([
    getCountFromServer(likes),
    uid ? getDoc(doc(likes, uid)) : null,
  ]);
  return { count: total.data().count, liked: !!mine?.exists() };
}

export async function setLike(id: string, liked: boolean): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Not authenticated');
  const mine = doc(db, 'artworks', id, 'likes', currentUser.uid);
  await (liked ? setDoc(mine, { createdAt: serverTimestamp() }) : deleteDoc(mine));
}

export async function updateArtwork(id: string, updates: Partial<Artwork>): Promise<Artwork> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Not authenticated');
  
  const artworkDoc = await getDoc(doc(db, 'artworks', id));
  if (!artworkDoc.exists()) throw new Error('Artwork not found');
  
  const artworkData = artworkDoc.data();
  if (artworkData.artistId !== currentUser.uid) {
    throw new Error('You can only update your own artworks');
  }
  
  const cleanUpdates = { ...updates };
  delete cleanUpdates.artistId;
  delete cleanUpdates.sold;
  delete cleanUpdates.likes;
  delete cleanUpdates.likedBy;
  delete cleanUpdates.shares;
  delete cleanUpdates.createdAt;
  
  await updateDoc(doc(db, 'artworks', id), {
    ...cleanUpdates,
    updatedAt: serverTimestamp(),
  });
  
  const updatedDoc = await getDoc(doc(db, 'artworks', id));
  return {
    id: updatedDoc.id,
    _id: updatedDoc.id,
    ...updatedDoc.data(),
    createdAt: updatedDoc.data()?.createdAt?.toDate?.().toISOString() || new Date().toISOString(),
    updatedAt: updatedDoc.data()?.updatedAt?.toDate?.().toISOString() || new Date().toISOString(),
  } as unknown as Artwork;
}

export async function deleteArtwork(id: string): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Not authenticated');
  
  const artworkDoc = await getDoc(doc(db, 'artworks', id));
  if (!artworkDoc.exists()) throw new Error('Artwork not found');
  
  const artworkData = artworkDoc.data();
  if (artworkData.artistId !== currentUser.uid) {
    throw new Error('You can only delete your own artworks');
  }
  
  if (artworkData.sold) {
    throw new Error('Cannot delete sold artworks');
  }
  
  const batch = writeBatch(db);
  batch.delete(doc(db, 'artworks', id));
  batch.delete(doc(db, 'artworkImages', id));
  await batch.commit();
}

// ==================== ORDERS ====================
// There is no payment service yet. An order tells the artist who wants the
// piece; they arrange mobile money directly and the artist marks it paid.

type OrderNotice = 'new_order' | 'order_paid' | 'order_cancelled';

function notify(batch: WriteBatch, orderId: string, userId: string, type: OrderNotice, artworkTitle: string): void {
  batch.set(doc(db, 'notifications', `${orderId}_${type}`), {
    userId,
    type,
    orderId,
    artworkTitle,
    read: false,
    createdAt: serverTimestamp(),
  });
}

export async function createOrder(data: {
  artworkId: string;
  customerEmail: string;
  customerPhone: string;
}): Promise<{ id: string }> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Not authenticated');
  
  const [artworkDoc, profileDoc] = await Promise.all([
    getDoc(doc(db, 'artworks', data.artworkId)),
    getDoc(doc(db, 'users', currentUser.uid)),
  ]);
  const artwork = artworkDoc.data();
  if (!artwork) throw new Error('This artwork is not on Kartz any more');
  if (artwork.sold) throw new Error('This artwork has just been sold');
  if (artwork.artistId === currentUser.uid) throw new Error('You cannot buy your own artwork');
  
  const commission = Math.round(artwork.price * 0.05);
  const orderRef = doc(collection(db, 'orders'));
  const batch = writeBatch(db);
  batch.set(orderRef, {
    artworkId: data.artworkId,
    artworkTitle: artwork.title,
    buyerId: currentUser.uid,
    buyerName: profileDoc.data()?.username || '',
    artistId: artwork.artistId,
    artistName: artwork.artistName || '',
    amount: artwork.price,
    commission,
    artistEarnings: artwork.price - commission,
    currency: 'RWF',
    orderRef: `KARTZ-${orderRef.id.slice(0, 8).toUpperCase()}`,
    status: 'pending_payment',
    customerEmail: data.customerEmail,
    customerPhone: data.customerPhone,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  notify(batch, orderRef.id, artwork.artistId, 'new_order', artwork.title);
  await batch.commit();
  return { id: orderRef.id };
}

// Profiles are private, so names come from the order itself.
async function toOrder(id: string, o: Record<string, any>): Promise<Order> {
  const artwork = await getDoc(doc(db, 'artworks', o.artworkId)).catch(() => null);
  return {
    ...o,
    id,
    paymentDetails: o.paymentDetails || {},
    artworkId: artwork?.exists()
      ? toArtwork(artwork.id, artwork.data())
      : { title: o.artworkTitle || 'Artwork' },
    buyerId: { id: o.buyerId, _id: o.buyerId, username: o.buyerName, email: o.customerEmail },
    artistId: { id: o.artistId, _id: o.artistId, displayName: o.artistName },
    createdAt: o.createdAt?.toDate?.().toISOString() || new Date().toISOString(),
    completedAt: o.completedAt?.toDate?.().toISOString() || null,
  } as unknown as Order;
}

async function ordersWhere(field: 'buyerId' | 'artistId'): Promise<Order[]> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Not authenticated');
  // Sorted here so the query needs no composite index.
  const snap = await getDocs(query(collection(db, 'orders'), where(field, '==', currentUser.uid)));
  const orders = await Promise.all(snap.docs.map((d) => toOrder(d.id, d.data())));
  return orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export const getOrders = (): Promise<Order[]> => ordersWhere('buyerId');

/** Orders where the current user is the artist. */
export const getMySales = (): Promise<Order[]> => ordersWhere('artistId');

// Rules only let the buyer, the artist or an admin read an order.
export async function getOrder(id: string): Promise<Order> {
  const snap = await getDoc(doc(db, 'orders', id));
  if (!snap.exists()) throw new Error('Order not found');
  return toOrder(snap.id, snap.data());
}

/** Buyer or artist cancels an order that has not been paid. */
export async function cancelOrder(id: string): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Not authenticated');
  const order = (await getDoc(doc(db, 'orders', id))).data();
  if (!order) throw new Error('Order not found');
  
  const batch = writeBatch(db);
  batch.update(doc(db, 'orders', id), { status: 'cancelled', updatedAt: serverTimestamp() });
  const other = order.buyerId === currentUser.uid ? order.artistId : order.buyerId;
  notify(batch, id, other, 'order_cancelled', order.artworkTitle);
  await batch.commit();
}

/** Artist confirms the money arrived: the order is paid and the piece is sold. */
export async function markOrderPaid(id: string): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Not authenticated');
  const order = (await getDoc(doc(db, 'orders', id))).data();
  if (!order) throw new Error('Order not found');
  
  const batch = writeBatch(db);
  batch.update(doc(db, 'orders', id), {
    status: 'paid',
    completedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'artworks', order.artworkId), { sold: true, updatedAt: serverTimestamp() });
  notify(batch, id, order.buyerId, 'order_paid', order.artworkTitle);
  await batch.commit();
  
  // Anyone else waiting for the same piece should hear it is gone.
  const mine = await getDocs(query(collection(db, 'orders'), where('artistId', '==', currentUser.uid)));
  await Promise.allSettled(
    mine.docs
      .filter((d) => d.data().artworkId === order.artworkId && d.data().status === 'pending_payment')
      .map((d) => cancelOrder(d.id))
  );
}

// ==================== NOTIFICATIONS ====================

export async function getNotifications(): Promise<Notification[]> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Not authenticated');
  const snap = await getDocs(
    query(collection(db, 'notifications'), where('userId', '==', currentUser.uid))
  );
  return snap.docs
    .map((d) => ({
      ...d.data(),
      id: d.id,
      _id: d.id,
      createdAt: d.data().createdAt?.toDate?.().toISOString() || new Date().toISOString(),
    }) as Notification)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 30);
}

export async function markNotificationsRead(ids: string[]): Promise<void> {
  const batch = writeBatch(db);
  for (const id of ids) batch.update(doc(db, 'notifications', id), { read: true, updatedAt: serverTimestamp() });
  await batch.commit();
}

// ==================== FILE UPLOAD ====================

export async function uploadFile(file: File, type: 'artwork' | 'avatar'): Promise<string> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Not authenticated');
  
  let filePath: string;
  if (type === 'artwork') {
    filePath = `artworks/${currentUser.uid}/${Date.now()}-${file.name}`;
  } else {
    filePath = `avatars/${currentUser.uid}/${file.name}`;
  }
  
  const storageRef = ref(storage, filePath);
  await uploadBytes(storageRef, file);
  const downloadURL = await getDownloadURL(storageRef);
  
  return downloadURL;
}

export async function deleteFile(filePath: string): Promise<void> {
  const storageRef = ref(storage, filePath);
  await deleteObject(storageRef);
}

// ==================== ADMIN ====================

export async function getAdminStats(): Promise<{
  users: number;
  artists: number;
  artworks: number;
  totalCompleted: number;
  totalSales: number;
  totalCommission: number;
  totalArtistEarnings: number;
  series: { date: string; sales: number; commission: number }[];
  recentOrders: {
    id: string;
    amount: number;
    commission: number;
    status: string;
    createdAt: string;
    artwork?: { _id?: string; title?: string } | null;
    buyer?: { _id?: string; username?: string; email?: string } | null;
    artist?: { _id?: string; username?: string; displayName?: string } | null;
  }[];
}> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Not authenticated');

  const usersSnap = await getDocs(collection(db, 'users'));
  const users = usersSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const artistCount = users.filter((u: any) => u.role === 'artist').length;

  const artworksSnap = await getDocs(collection(db, 'artworks'));

  const completedQuery = query(collection(db, 'orders'), where('status', '==', 'paid'));
  const completedSnap = await getDocs(completedQuery);

  let totalSales = 0;
  let totalCommission = 0;
  let totalArtistEarnings = 0;
  const salesByDay: Record<string, { sales: number; commission: number }> = {};

  completedSnap.docs.forEach((d) => {
    const o = d.data();
    totalSales += o.amount || 0;
    totalCommission += o.commission || 0;
    totalArtistEarnings += o.artistEarnings || 0;
    const dateKey = (o.createdAt?.toDate?.() || new Date()).toISOString().slice(0, 10);
    if (!salesByDay[dateKey]) salesByDay[dateKey] = { sales: 0, commission: 0 };
    salesByDay[dateKey].sales += o.amount || 0;
    salesByDay[dateKey].commission += o.commission || 0;
  });

  const series = Object.entries(salesByDay)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-7)
    .map(([date, v]) => ({ date, sales: v.sales, commission: v.commission }));

  const recentQuery = query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(10));
  const recentSnap = await getDocs(recentQuery);

  const recentOrders = await Promise.all(
    recentSnap.docs.map(async (d) => {
      const o = d.data();
      const artworkDoc = o.artworkId ? await getDoc(doc(db, 'artworks', o.artworkId)) : null;
      const buyerDoc = o.buyerId ? await getDoc(doc(db, 'users', o.buyerId)) : null;
      const artistDoc = o.artistId ? await getDoc(doc(db, 'users', o.artistId)) : null;
      return {
        id: d.id,
        amount: o.amount || 0,
        commission: o.commission || 0,
        status: o.status,
        createdAt: o.createdAt?.toDate?.().toISOString() || new Date().toISOString(),
        artwork: artworkDoc?.exists() ? { _id: artworkDoc.id, title: artworkDoc.data()?.title } : null,
        buyer: buyerDoc?.exists() ? { _id: buyerDoc.id, username: buyerDoc.data()?.username, email: buyerDoc.data()?.email } : null,
        artist: artistDoc?.exists() ? { _id: artistDoc.id, username: artistDoc.data()?.username, displayName: artistDoc.data()?.displayName } : null,
      };
    })
  );

  return {
    users: users.length,
    artists: artistCount,
    artworks: artworksSnap.size,
    totalCompleted: completedSnap.size,
    totalSales,
    totalCommission,
    totalArtistEarnings,
    series,
    recentOrders,
  };
}

export async function getAdminUsers(): Promise<
  { _id: string; username: string; email: string; role: string; phone?: string; displayName?: string; bio?: string; avatar?: string; createdAt?: string }[]
> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Not authenticated');

  const usersSnap = await getDocs(collection(db, 'users'));
  return usersSnap.docs.map((d) => {
    const data = d.data();
    return {
      _id: d.id,
      username: data.username,
      email: data.email,
      role: data.role,
      phone: data.phone,
      displayName: data.displayName,
      bio: data.bio,
      avatar: data.avatar,
      createdAt: data.createdAt?.toDate?.().toISOString() || undefined,
    };
  });
}

export async function updateUserRole(userId: string, role: string): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Not authenticated');
  
  const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
  if (!userDoc.exists() || userDoc.data().role !== 'admin') {
    throw new Error('Admin access required');
  }
  
  await updateDoc(doc(db, 'users', userId), {
    role,
    updatedAt: serverTimestamp(),
  });
  
  if (role === 'artist') {
    await addDoc(collection(db, 'notifications'), {
      userId,
      type: 'artist_approved',
      title: 'Artist Account Approved',
      message: 'Your artist account has been approved. You can now upload artworks.',
      read: false,
      createdAt: serverTimestamp(),
    });
  }
}

// ==================== PASSWORD RESET ====================

export async function requestPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email);
}

/** Checks a reset link and returns the account's email. */
export async function checkResetCode(code: string): Promise<string> {
  return verifyPasswordResetCode(auth, code);
}

export async function resetPassword(code: string, newPassword: string): Promise<void> {
  await confirmPasswordReset(auth, code, newPassword);
}
