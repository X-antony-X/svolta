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
import ScrollToTop from "./setting/ScrollToTop";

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
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}