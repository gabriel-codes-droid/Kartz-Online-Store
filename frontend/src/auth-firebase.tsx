// auth-firebase.tsx - Firebase Authentication context (using Firebase SDKs directly)
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { 
  onAuthStateChanged,
  User as FirebaseUser
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import { registerUser, loginUser as firebaseLogin, logoutUser as firebaseLogout, getCurrentUser, updateUserProfile, updateUserRole } from './firebase-services';
import type { SignupPayload, UpgradePayload, User } from './types';

export interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login(email: string, password: string): Promise<User>;
  signup(payload: SignupPayload): Promise<User>;
  logout(): Promise<void>;
  upgradeToArtist(payload: UpgradePayload): Promise<User>;
  refresh(): Promise<User | null>;
  updateUser(updates: Partial<User>): Promise<User>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// Convert Firebase user to app User type
async function firebaseUserToAppUser(firebaseUser: FirebaseUser): Promise<User> {
  const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
  const userData = userDoc.data();
  
  return {
    id: firebaseUser.uid,
    username: userData?.username || firebaseUser.displayName || '',
    email: firebaseUser.email || '',
    role: userData?.role || 'user',
    phone: userData?.phone || '',
    displayName: userData?.displayName || firebaseUser.displayName || '',
    bio: userData?.bio || '',
    avatar: userData?.avatar || '',
    subaccountId: userData?.subaccountId || '',
    mobileProvider: userData?.mobileProvider || '',
    createdAt: userData?.createdAt?.toDate?.().toISOString() || new Date().toISOString(),
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const refresh = useCallback(async (): Promise<User | null> => {
    try {
      const appUser = await getCurrentUser();
      setUser(appUser);
      return appUser;
    } catch (error) {
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const appUser = await firebaseUserToAppUser(firebaseUser);
        setUser(appUser);
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  async function login(email: string, password: string): Promise<User> {
    await firebaseLogin(email, password);
    const appUser = await refresh();
    if (!appUser) throw new Error('Failed to get user data');
    return appUser;
  }

  async function signup(payload: SignupPayload): Promise<User> {
    const { email, password, username, displayName } = payload;
    
    const result = await registerUser(email, password, username, displayName || username);
    
    const appUser = await refresh();
    if (!appUser) throw new Error('Failed to get user data');
    return appUser;
  }

  async function logout(): Promise<void> {
    await firebaseLogout();
    setUser(null);
  }

  async function upgradeToArtist(payload: UpgradePayload): Promise<User> {
    const currentUser = auth.currentUser;
    if (!currentUser) throw new Error('Not authenticated');
    
    await updateUserRole(currentUser.uid, 'artist');
    
    const appUser = await refresh();
    if (!appUser) throw new Error('Failed to refresh user data');
    return appUser;
  }

  async function updateUser(updates: Partial<User>): Promise<User> {
    const updatedUser = await updateUserProfile(updates);
    setUser(updatedUser);
    return updatedUser;
  }

  const value: AuthContextValue = {
    user,
    loading,
    login,
    signup,
    logout,
    upgradeToArtist,
    refresh,
    updateUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
