// App.tsx - top-level routing. Wraps the page tree in Navbar + Footer.
import React, { lazy, Suspense } from 'react';
import { Link, Routes, Route, Navigate, useLocation, useNavigationType } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import Explore from './pages/Explore';
import ArtworkDetail from './pages/ArtworkDetail';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Upload from './pages/Upload';
import MyOrders from './pages/MyOrders';
import MySales from './pages/MySales';
import OrderDetail from './pages/OrderDetail';
import ArtistProfile from './pages/ArtistProfile';
import BecomeArtist from './pages/BecomeArtist';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import ConsentBanner from './components/ConsentBanner';
import Seo from './components/Seo';
import Spinner from './components/Spinner';
import Welcome from './components/Welcome';
import { useAuth } from './auth-firebase';
import type { Role } from './types';

// The charts library is large and only admins need it.
const Admin = lazy(() => import('./pages/Admin'));

const Loading = (): React.ReactElement => (
  <div className="p-16 flex justify-center"><Spinner size={24} /></div>
);

// Titles for pages that do not set their own. None of these belong in search results.
const PRIVATE_TITLES: [RegExp, string][] = [
  [/^\/login$/, 'Log in'],
  [/^\/signup$/, 'Sign up'],
  [/^\/forgot-password$/, 'Reset your password'],
  [/^\/reset-password$/, 'Set a new password'],
  [/^\/become-artist$/, 'Become an artist'],
  [/^\/upload$/, 'Upload artwork'],
  [/^\/orders$/, 'Your orders'],
  [/^\/sales$/, 'Your sales'],
  [/^\/order\/[^/]+$/, 'Order'],
  [/^\/admin$/, 'Admin'],
];

function PrivateSeo(): React.ReactElement | null {
  const { pathname } = useLocation();
  const hit = PRIVATE_TITLES.find(([re]) => re.test(pathname));
  return hit ? <Seo title={`${hit[1]} | Kartz`} noindex /> : null;
}

// Start each new page at the top. Back and forward keep the browser's position.
function ScrollToTop(): null {
  const { pathname } = useLocation();
  const type = useNavigationType();
  React.useEffect(() => {
    if (type !== 'POP') window.scrollTo(0, 0);
  }, [pathname, type]);
  return null;
}

function NotFound(): React.ReactElement {
  return (
    <div className="kz-page py-20">
      <Seo title="Page not found | Kartz" noindex />
      <h1 className="kz-title">Page not found</h1>
      <p className="kz-sub">The link may be old, or the page may have moved.</p>
      <Link to="/explore" className="kz-btn mt-6">Browse art</Link>
    </div>
  );
}

interface RequireAuthProps {
  children: React.ReactNode;
  roles?: Role[];
}

function RequireAuth({ children, roles }: RequireAuthProps): React.ReactElement {
  const { user, loading } = useAuth();
  if (loading) {
    return <Loading />;
  }
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) {
    return (
      <div className="p-16 text-center text-mute">
        <p>This page is only for {roles.join(' and ')} accounts.</p>
      </div>
    );
  }
  return <>{children}</>;
}

export default function App(): React.ReactElement {
  return (
    <div className="min-h-screen flex flex-col">
      <PrivateSeo />
      <ScrollToTop />
      <Navbar />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/explore" element={<Explore />} />
          <Route path="/art/:id" element={<ArtworkDetail />} />
          <Route path="/artist/:id" element={<ArtistProfile />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route
            path="/become-artist"
            element={
              <RequireAuth>
                <BecomeArtist />
              </RequireAuth>
            }
          />
          <Route
            path="/upload"
            element={
              <RequireAuth roles={['artist', 'admin']}>
                <Upload />
              </RequireAuth>
            }
          />
          <Route
            path="/orders"
            element={
              <RequireAuth>
                <MyOrders />
              </RequireAuth>
            }
          />
          <Route
            path="/sales"
            element={
              <RequireAuth roles={['artist', 'admin']}>
                <MySales />
              </RequireAuth>
            }
          />
          <Route
            path="/order/:id"
            element={
              <RequireAuth>
                <OrderDetail />
              </RequireAuth>
            }
          />
          <Route
            path="/admin"
            element={
              <RequireAuth roles={['admin']}>
                <Suspense fallback={<Loading />}>
                  <Admin />
                </Suspense>
              </RequireAuth>
            }
          />
          <Route
            path="*"
            element={<NotFound />}
          />
        </Routes>
      </main>
      <Footer />
      <ConsentBanner />
      <Welcome />
    </div>
  );
}
