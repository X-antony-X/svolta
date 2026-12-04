import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
} from "react-router-dom";

import NavBar from "./components/header/NavBar";
import Newsletter from "./components/footer/Newsletter";
import Footer from "./components/footer/Footer";
import ProtectedRoute from "./components/auth/ProtectedRoute";

import HomePage from "./pages/HomePage";
import ProductsPage from "./pages/ProductsPage";
import ProductDetailsPage from "./pages/ProductDetailsPage";
import CartPage from "./pages/CartPage";
import CheckoutPage from "./pages/CheckoutPage";
import LoginPage from "./pages/LoginPage";
import SignUpPage from "./pages/SignUpPage";
import ProfilePage from "./pages/ProfilePage";
import SvoltaSocietyPage from "./pages/SvoltaSocietyPage";
import PaymentPage from "./pages/PaymentPage";
import VodafoneCashPage from "./pages/VodafoneCashPage";
import OrderSuccessPage from "./pages/OrderSuccessPage";
import DashboardPage from "./components/control/DashboardPage";
import ScrollToTop from "./setting/ScrollToTop";
import AdminUsersPage from "./components/control/AdminUsersPage";
import AdminFeedbackPage from "./components/control/AdminFeedbackPage";
import AdminDashboardLayout from "./components/control/AdminDashboardLayout";
import AdminHeroSlidesPage from "./components/control/AdminHeroSlidesPage";
import AdminOrdersPage from "./components/control/AdminOrdersPage";
import AdminContactSocialPage from "./components/control/AdminContactSocialPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import BestSellerPage from "./pages/BestSellerPage";
import AdminBestSellerPage from "./components/control/AdminBestSellerPage";
import AdminBundlePage from "./components/control/AdminBundlesPage";
import BundelsPage from "./pages/BundlesPage";
import BundleDetailsPage from "./pages/BundleDetailsPage";
import AdminPromoCodesPage from "./components/control/AdminPromoCodesPage";
import AdminDeliveryFeesPage from "./components/control/AdminDeliveryFeesPage";

function MainLayout() {
  return (
    <>
      <NavBar />
      <Outlet />
      <Newsletter />
      <Footer />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />

      <Routes>
        <Route path="/" element={<MainLayout />}>
          <Route index element={<HomePage />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="products/:id" element={<ProductDetailsPage />} />
          <Route path="cart" element={<CartPage />} />
          <Route path="checkout" element={<CheckoutPage />} />
          <Route path="payment" element={<PaymentPage />} />
          <Route path="vodafone-cash" element={<VodafoneCashPage />} />
          <Route path="order-success" element={<OrderSuccessPage />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="signup" element={<SignUpPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="svolta-society" element={<SvoltaSocietyPage />} />
          <Route path="reset-password" element={<ResetPasswordPage />} />
          <Route path="best-seller" element={<BestSellerPage />} />
          <Route path="bundles" element={<BundelsPage />} />
          <Route path="bundles/:id" element={<BundleDetailsPage />} />
        </Route>

        <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
          <Route path="/dashboard" element={<AdminDashboardLayout />}>
            <Route index element={<Navigate to="products" replace />} />
            <Route path="products" element={<DashboardPage />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="feedback" element={<AdminFeedbackPage />} />
            <Route path="hero" element={<AdminHeroSlidesPage />} />
            <Route path="orders" element={<AdminOrdersPage />} />
            <Route path="contact-social" element={<AdminContactSocialPage />} />
            <Route path="best-seller-control" element={<AdminBestSellerPage />} />
            <Route path="bundle-control" element={<AdminBundlePage />} />
            <Route path="promo-codes" element={<AdminPromoCodesPage />} />
            <Route path="delivery-fees" element={<AdminDeliveryFeesPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}