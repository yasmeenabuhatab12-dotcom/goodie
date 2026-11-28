import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from './auth/AuthContext';
import type { Role } from './api/types';
import { Layout } from './components/Layout';
import { Spinner } from './components/ui';
import Login from './pages/auth/Login';
import Signup from './pages/auth/Signup';
import Browse from './pages/customer/Browse';
import BagDetail from './pages/customer/BagDetail';
import OrderDetail from './pages/customer/OrderDetail';
import MyOrders from './pages/customer/MyOrders';
import VendorHome from './pages/vendor/VendorHome';
import BagForm from './pages/vendor/BagForm';
import TodaysPickups from './pages/vendor/TodaysPickups';
import VendorApprovals from './pages/admin/VendorApprovals';
import VendorReview from './pages/admin/VendorReview';
import ShopProfile from './pages/vendor/ShopProfile';
import ShopPage from './pages/customer/ShopPage';
import { Faq, HowItWorks, Partners, Privacy, Terms } from './pages/info/InfoPages';
import Landing from './pages/Landing';

export const homeFor = (role?: Role) => (role === 'VENDOR' ? '/vendor' : role === 'ADMIN' ? '/admin' : '/explore');

/** "/": marketing homepage for visitors; signed-in users go straight to their home screen. */
function Home() {
  const { user, ready } = useAuth();
  if (!ready) return <div className="grid min-h-[100dvh] place-items-center text-brand-700"><Spinner /></div>;
  return user ? <Navigate to={homeFor(user.role)} replace /> : <Landing />;
}

function Guard({ role, children }: { role: Role; children: ReactNode }) {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!ready) return <div className="grid min-h-[50vh] place-items-center text-brand-700"><Spinner /></div>;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (user.role !== role) return <Navigate to={homeFor(user.role)} replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/" element={<Home />} />
      <Route element={<Layout />}>
        <Route path="/explore" element={<Browse />} />
        <Route path="/bags/:id" element={<BagDetail />} />
        <Route path="/orders" element={<Guard role="CUSTOMER"><MyOrders /></Guard>} />
        <Route path="/orders/:id" element={<Guard role="CUSTOMER"><OrderDetail /></Guard>} />
        <Route path="/vendor" element={<Guard role="VENDOR"><VendorHome /></Guard>} />
        <Route path="/vendor/bags/new" element={<Guard role="VENDOR"><BagForm /></Guard>} />
        <Route path="/vendor/bags/:id/edit" element={<Guard role="VENDOR"><BagForm /></Guard>} />
        <Route path="/vendor/pickups" element={<Guard role="VENDOR"><TodaysPickups /></Guard>} />
        <Route path="/admin" element={<Guard role="ADMIN"><VendorApprovals /></Guard>} />
        <Route path="/admin/vendors/:id" element={<Guard role="ADMIN"><VendorReview /></Guard>} />
        <Route path="/vendor/profile" element={<Guard role="VENDOR"><ShopProfile /></Guard>} />
        <Route path="/shops/:id" element={<ShopPage />} />
        <Route path="/how-it-works" element={<HowItWorks />} />
        <Route path="/partners" element={<Partners />} />
        <Route path="/faq" element={<Faq />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
