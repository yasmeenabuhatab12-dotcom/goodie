import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from './auth/AuthContext';
import type { Role } from './api/types';
import { Layout } from './components/Layout';
import { Spinner } from './components/ui';
import Login from './pages/auth/Login';
import Signup from './pages/auth/Signup';
import VerifyEmail from './pages/auth/VerifyEmail';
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
import Account from './pages/Account';

import { homeFor } from './lib/home';
export { homeFor };

/** "/": the marketing homepage, for everyone. (The installed app opens at /explore — see manifest start_url.) */
function Home() {
  return <Landing />;
}

function Guard({ role, children }: { role: Role; children: ReactNode }) {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!ready) return <div className="grid min-h-[50vh] place-items-center text-brand-700"><Spinner /></div>;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (user.role !== role) return <Navigate to={homeFor(user.role)} replace />;
  if (user.mustVerifyEmail) return <Navigate to="/verify-email" replace state={{ from: loc.pathname }} />;
  return <>{children}</>;
}

function RequireLogin({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!ready) return <div className="grid min-h-[50vh] place-items-center text-brand-700"><Spinner /></div>;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (user.mustVerifyEmail) return <Navigate to="/verify-email" replace state={{ from: loc.pathname }} />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/verify-email" element={<VerifyEmail />} />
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
        <Route path="/account" element={<RequireLogin><Account /></RequireLogin>} />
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
