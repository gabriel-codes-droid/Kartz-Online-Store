// firebase-services.ts - All backend logic using Firebase SDKs (free tier)
import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  where, 
  orderBy, 
  limit, 
  serverTimestamp,
  Timestamp,
  writeBatch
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
  imageUrl?: string;
}): Promise<Artwork> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Not authenticated');
  
  // Check if user is artist
  const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
  if (!userDoc.exists() || userDoc.data().role !== 'artist') {
    throw new Error('Only artists can create artworks');
  }
  
  const artworkData = {
    title: data.title,
    description: data.description || '',
    price: Number(data.price),
    category: data.category,
    imageUrl: data.imageUrl || '',
    artistId: currentUser.uid,
    // User profiles are private, so the public name is stored on the artwork.
    artistName: userDoc.data().displayName || userDoc.data().username || '',
    sold: false,
    likes: 0,
    likedBy: [],
    shares: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  
  const docRef = await addDoc(collection(db, 'artworks'), artworkData);
  
  return {
    id: docRef.id,
    _id: docRef.id,
    ...artworkData,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  } as Artwork;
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
  
  await deleteDoc(doc(db, 'artworks', id));
}

// ==================== ORDERS (No Payment Integration) ====================

export async function createOrder(data: {
  artworkId: string;
  customerEmail: string;
  customerPhone?: string;
}): Promise<Order> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Not authenticated');
  
  const artworkDoc = await getDoc(doc(db, 'artworks', data.artworkId));
  if (!artworkDoc.exists()) throw new Error('Artwork not found');
  
  const artworkData = artworkDoc.data();
  if (artworkData.sold) throw new Error('Artwork is already sold');
  if (artworkData.artistId === currentUser.uid) {
    throw new Error('You cannot buy your own artwork');
  }
  
  const price = artworkData.price;
  const commission = Math.round(price * 0.05);
  const artistEarnings = price - commission;
  const orderRef = `KARTZ-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  
  const orderData = {
    artworkId: data.artworkId,
    buyerId: currentUser.uid,
    artistId: artworkData.artistId,
    amount: price,
    commission,
    artistEarnings,
    currency: 'RWF',
    orderRef,
    status: 'pending_payment' as const, // Payment pending (will use Momo later)
    customerEmail: data.customerEmail,
    customerPhone: data.customerPhone || '',
    paymentMethod: 'momo' as const, // Will use Momo payment
    paymentDetails: {},
    completedAt: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  
  const docRef = await addDoc(collection(db, 'orders'), orderData);
  
  return {
    id: docRef.id,
    ...orderData,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  } as Order;
}

export async function getOrders(filters?: {
  status?: string;
}): Promise<Order[]> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Not authenticated');
  
  let ordersQuery = query(collection(db, 'orders'), where('buyerId', '==', currentUser.uid));
  
  if (filters?.status) {
    ordersQuery = query(ordersQuery, where('status', '==', filters.status));
  }
  
  ordersQuery = query(ordersQuery, orderBy('createdAt', 'desc'));
  ordersQuery = query(ordersQuery, limit(50));
  
  const snapshot = await getDocs(ordersQuery);
  
  const orders = await Promise.all(snapshot.docs.map(async (d) => {
    const orderData = d.data();
    const artworkDoc = await getDoc(doc(db, 'artworks', orderData.artworkId));
    const artistDoc = await getDoc(doc(db, 'users', orderData.artistId));
    
    return {
      id: d.id,
      ...orderData,
      artworkId: artworkDoc.exists() ? { 
        id: artworkDoc.id, 
        _id: artworkDoc.id,
        ...artworkDoc.data(),
        createdAt: artworkDoc.data()?.createdAt?.toDate?.().toISOString() || new Date().toISOString(),
        updatedAt: artworkDoc.data()?.updatedAt?.toDate?.().toISOString() || new Date().toISOString(),
      } : orderData.artworkId,
      artistId: artistDoc.exists() ? { 
        id: artistDoc.id, 
        ...artistDoc.data() 
      } : orderData.artistId,
      createdAt: orderData.createdAt?.toDate?.().toISOString() || new Date().toISOString(),
      updatedAt: orderData.updatedAt?.toDate?.().toISOString() || new Date().toISOString(),
      completedAt: orderData.completedAt?.toDate?.().toISOString() || null,
    };
  }));
  
  return orders as unknown as Order[];
}

// Get orders where the current user is the artist (their sales).
export async function getMySales(): Promise<Order[]> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Not authenticated');
  
  let ordersQuery = query(collection(db, 'orders'), where('artistId', '==', currentUser.uid));
  ordersQuery = query(ordersQuery, orderBy('createdAt', 'desc'));
  ordersQuery = query(ordersQuery, limit(50));
  
  const snapshot = await getDocs(ordersQuery);
  
  const orders = await Promise.all(snapshot.docs.map(async (d) => {
    const orderData = d.data();
    const artworkDoc = await getDoc(doc(db, 'artworks', orderData.artworkId));
    const buyerDoc = await getDoc(doc(db, 'users', orderData.buyerId));
    
    return {
      id: d.id,
      ...orderData,
      artworkId: artworkDoc.exists() ? { 
        id: artworkDoc.id, 
        _id: artworkDoc.id,
        ...artworkDoc.data(),
        createdAt: artworkDoc.data()?.createdAt?.toDate?.().toISOString() || new Date().toISOString(),
        updatedAt: artworkDoc.data()?.updatedAt?.toDate?.().toISOString() || new Date().toISOString(),
      } : orderData.artworkId,
      buyerId: buyerDoc.exists() ? { 
        id: buyerDoc.id, 
        ...buyerDoc.data() 
      } : orderData.buyerId,
      createdAt: orderData.createdAt?.toDate?.().toISOString() || new Date().toISOString(),
      updatedAt: orderData.updatedAt?.toDate?.().toISOString() || new Date().toISOString(),
      completedAt: orderData.completedAt?.toDate?.().toISOString() || null,
    };
  }));
  
  return orders as unknown as Order[];
}

// Get a single order by id. Accessible to the buyer or the artist on that order.
export async function getOrder(id: string): Promise<Order> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Not authenticated');
  
  const orderSnap = await getDoc(doc(db, 'orders', id));
  if (!orderSnap.exists()) throw new Error('Order not found');
  const orderData = orderSnap.data();
  
  if (orderData.buyerId !== currentUser.uid && orderData.artistId !== currentUser.uid) {
    throw new Error('Access denied');
  }
  
  const artworkDoc = await getDoc(doc(db, 'artworks', orderData.artworkId));
  const buyerDoc = await getDoc(doc(db, 'users', orderData.buyerId));
  const artistDoc = await getDoc(doc(db, 'users', orderData.artistId));
  
  return {
    id: orderSnap.id,
    ...orderData,
    artworkId: artworkDoc.exists() ? {
      id: artworkDoc.id,
      _id: artworkDoc.id,
      ...artworkDoc.data(),
      createdAt: artworkDoc.data()?.createdAt?.toDate?.().toISOString() || new Date().toISOString(),
      updatedAt: artworkDoc.data()?.updatedAt?.toDate?.().toISOString() || new Date().toISOString(),
    } : orderData.artworkId,
    buyerId: buyerDoc.exists() ? { id: buyerDoc.id, ...buyerDoc.data() } : orderData.buyerId,
    artistId: artistDoc.exists() ? { id: artistDoc.id, ...artistDoc.data() } : orderData.artistId,
    createdAt: orderData.createdAt?.toDate?.().toISOString() || new Date().toISOString(),
    updatedAt: orderData.updatedAt?.toDate?.().toISOString() || new Date().toISOString(),
    completedAt: orderData.completedAt?.toDate?.().toISOString() || null,
  } as unknown as Order;
}

// Mark order as paid (to be called after Momo payment completion)
export async function markOrderPaid(orderId: string, paymentDetails: Record<string, any>): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Not authenticated');
  
  const orderDoc = await getDoc(doc(db, 'orders', orderId));
  if (!orderDoc.exists()) throw new Error('Order not found');
  
  const orderData = orderDoc.data();
  if (orderData.buyerId !== currentUser.uid) {
    throw new Error('You can only update your own orders');
  }
  
  await updateDoc(doc(db, 'orders', orderId), {
    status: 'paid',
    paymentDetails,
    completedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  
  // Mark artwork as sold
  await updateDoc(doc(db, 'artworks', orderData.artworkId), {
    sold: true,
    updatedAt: serverTimestamp(),
  });
  
  // Create notifications
  await addDoc(collection(db, 'notifications'), {
    userId: orderData.artistId,
    type: 'order_completed',
    title: 'Artwork Sold!',
    message: `Your artwork has been purchased for ${orderData.amount} RWF`,
    read: false,
    createdAt: serverTimestamp(),
  });
  
  await addDoc(collection(db, 'notifications'), {
    userId: orderData.buyerId,
    type: 'order_completed',
    title: 'Purchase Complete',
    message: 'Your artwork purchase has been completed successfully',
    read: false,
    createdAt: serverTimestamp(),
  });
}

// ==================== NOTIFICATIONS ====================

export async function getNotifications(): Promise<Notification[]> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Not authenticated');
  
  const notificationsQuery = query(
    collection(db, 'notifications'),
    where('userId', '==', currentUser.uid),
    orderBy('createdAt', 'desc'),
    limit(50)
  );
  
  const snapshot = await getDocs(notificationsQuery);
  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data(),
    createdAt: doc.data().createdAt?.toDate() || new Date(),
  })) as Notification[];
}

export async function markNotificationRead(id: string): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Not authenticated');
  
  const notificationDoc = await getDoc(doc(db, 'notifications', id));
  if (!notificationDoc.exists()) throw new Error('Notification not found');
  
  if (notificationDoc.data().userId !== currentUser.uid) {
    throw new Error('Access denied');
  }
  
  await updateDoc(doc(db, 'notifications', id), {
    read: true,
    updatedAt: serverTimestamp(),
  });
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

export async function resetPassword(code: string, newPassword: string): Promise<void> {
  await confirmPasswordReset(auth, code, newPassword);
}
