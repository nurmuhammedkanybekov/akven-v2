import { Suspense, lazy } from "react";
import { Heart } from "./brand/Logo";
import { RouteErrorBoundary } from "./components/ErrorBoundary";
import { useT } from "./i18n/I18n";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthContext";
import { CartProvider } from "./cart/CartContext";
import { RequireAuth } from "./components/RequireAuth";
import { ToastProvider } from "./components/Toast";
import { I18nProvider } from "./i18n/I18n";
import { ShopLayout } from "./layouts/ShopLayout";
import { CartPage } from "./pages/Cart";
import { CatalogPage } from "./pages/Catalog";
import { HomePage } from "./pages/Home";
import { LoginPage } from "./pages/Login";
import { NotFoundPage } from "./pages/NotFound";
import { ProductPage } from "./pages/Product";
import { RegisterPage } from "./pages/Register";
import { SavedPage } from "./pages/Saved";
import { SizesPage } from "./pages/Sizes";
import { VisitPage } from "./pages/Visit";
import { WholesalePage } from "./pages/Wholesale";
import { PrivacyPage } from "./pages/Privacy";

// Rarely used screens (admin, checkout, order history, style guide) load on demand, so the shop opens faster.
import { RouteTitle } from "./components/RouteTitle";
import { ScrollManager } from "./components/ScrollManager";
const AdminLayout = lazy(() => import("./admin/AdminLayout").then((m) => ({ default: m.AdminLayout })));
const AdminOrderDetail = lazy(() => import("./admin/AdminOrderDetail").then((m) => ({ default: m.AdminOrderDetail })));
const AdminNegotiations = lazy(() => import("./admin/AdminNegotiations").then((m) => ({ default: m.AdminNegotiations })));
const AdminOrders = lazy(() => import("./admin/AdminOrders").then((m) => ({ default: m.AdminOrders })));
const AdminProducts = lazy(() => import("./admin/AdminProducts").then((m) => ({ default: m.AdminProducts })));
const AdminTerms = lazy(() => import("./admin/AdminTerms").then((m) => ({ default: m.AdminTerms })));
const AdminDashboard = lazy(() => import("./admin/AdminDashboard").then((m) => ({ default: m.AdminDashboard })));
const AdminHandover = lazy(() => import("./admin/AdminHandover").then((m) => ({ default: m.AdminHandover })));
const AdminPricing = lazy(() => import("./admin/AdminPricing").then((m) => ({ default: m.AdminPricing })));
const AdminDelivery = lazy(() => import("./admin/AdminDelivery").then((m) => ({ default: m.AdminDelivery })));
const AdminShopInfo = lazy(() => import("./admin/AdminShopInfo").then((m) => ({ default: m.AdminShopInfo })));
const AdminSizes = lazy(() => import("./admin/AdminSizes").then((m) => ({ default: m.AdminSizes })));
const AdminAccounts = lazy(() => import("./admin/AdminAccounts").then((m) => ({ default: m.AdminAccounts })));
const AdminAssistant = lazy(() => import("./admin/AdminAssistant").then((m) => ({ default: m.AdminAssistant })));
const AdminAudit = lazy(() => import("./admin/AdminAudit").then((m) => ({ default: m.AdminAudit })));
const AdminReviews = lazy(() => import("./admin/AdminReviews").then((m) => ({ default: m.AdminReviews })));
const AdminWholesale = lazy(() => import("./admin/AdminWholesale").then((m) => ({ default: m.AdminWholesale })));
const AdminEmails = lazy(() => import("./admin/AdminEmails").then((m) => ({ default: m.AdminEmails })));
const AdminCustomers = lazy(() => import("./admin/AdminCustomers").then((m) => ({ default: m.AdminCustomers })));
const ProductEditor = lazy(() => import("./admin/ProductEditor").then((m) => ({ default: m.ProductEditor })));
const CheckoutPage = lazy(() => import("./pages/Checkout").then((m) => ({ default: m.CheckoutPage })));
const OrderDetailPage = lazy(() => import("./pages/OrderDetail").then((m) => ({ default: m.OrderDetailPage })));
const ForgotPasswordPage = lazy(() => import("./pages/ForgotPassword").then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import("./pages/ResetPassword").then((m) => ({ default: m.ResetPasswordPage })));
const FindOrderPage = lazy(() => import("./pages/FindOrder").then((m) => ({ default: m.FindOrderPage })));
const AccountPage = lazy(() => import("./pages/Account").then((m) => ({ default: m.AccountPage })));
const GiftPage = lazy(() => import("./pages/Gift").then((m) => ({ default: m.GiftPage })));
const StoryPage = lazy(() => import("./pages/Story").then((m) => ({ default: m.StoryPage })));
const GiftSetsPage = lazy(() => import("./pages/GiftSets").then((m) => ({ default: m.GiftSetsPage })));
const FinderPage = lazy(() => import("./pages/Finder").then((m) => ({ default: m.FinderPage })));
const MakePage = lazy(() => import("./pages/Make").then((m) => ({ default: m.MakePage })));
const FittingPage = lazy(() => import("./pages/Fitting").then((m) => ({ default: m.FittingPage })));
const FamilyPage = lazy(() => import("./pages/Family").then((m) => ({ default: m.FamilyPage })));
const OrdersPage = lazy(() => import("./pages/Orders").then((m) => ({ default: m.OrdersPage })));
const StyleGuide = lazy(() => import("./pages/StyleGuide").then((m) => ({ default: m.StyleGuide })));

/** While a page's code arrives: the logo's heart, beating, and only when it takes longer than a moment. */
function PageLoading() {
  const { t } = useT();
  return <div className="av-container av-page av-pageload" role="status" aria-live="polite"><Heart /><span>{t("crash.loading")}</span></div>;
}

export default function App() {
  return (
    <BrowserRouter>
      <I18nProvider>
      <AuthProvider>
        <ToastProvider>
          <CartProvider>
          <RouteErrorBoundary>
          {/* Outside the Suspense: a page whose code is still loading must not pause the scroll handling. */}
          <ScrollManager />
          <Suspense fallback={<PageLoading />}>
          <RouteTitle />
          <Routes>
            <Route element={<ShopLayout />}>
              <Route index element={<HomePage />} />
              <Route path="shop" element={<CatalogPage />} />
              <Route path="men" element={<CatalogPage category="MEN" />} />
              <Route path="women" element={<CatalogPage category="WOMEN" />} />
              <Route path="kids" element={<CatalogPage category="KIDS" />} />
              <Route path="bundles" element={<CatalogPage category="BUNDLES" />} />
              <Route path="products/:slug" element={<ProductPage />} />
              <Route path="visit" element={<VisitPage />} />
              <Route path="privacy" element={<PrivacyPage />} />
              <Route path="sizes" element={<SizesPage />} />
              <Route path="wholesale" element={<WholesalePage />} />
              <Route path="login" element={<LoginPage />} />
              <Route path="register" element={<RegisterPage />} />
              <Route path="forgot-password" element={<ForgotPasswordPage />} />
              <Route path="reset-password" element={<ResetPasswordPage />} />
              <Route path="cart" element={<CartPage />} />
              <Route path="saved" element={<SavedPage />} />
              <Route path="gift" element={<GiftPage />} />
              <Route path="gifts" element={<GiftSetsPage />} />
              <Route path="story" element={<StoryPage />} />
              <Route path="finder" element={<FinderPage />} />
              <Route path="make" element={<MakePage />} />
              <Route path="fitting" element={<FittingPage />} />
              <Route path="family" element={<FamilyPage />} />
              <Route path="account" element={<RequireAuth><AccountPage /></RequireAuth>} />
              <Route path="checkout" element={<CheckoutPage />} />
              <Route path="orders" element={<RequireAuth><OrdersPage /></RequireAuth>} />
              <Route path="orders/find" element={<FindOrderPage />} />
              <Route path="orders/:id" element={<OrderDetailPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
            <Route path="styleguide" element={<StyleGuide />} />
            <Route path="admin" element={<AdminLayout />}>
              <Route index element={<AdminProducts />} />
              <Route path="products/new" element={<ProductEditor />} />
              <Route path="products/:id" element={<ProductEditor />} />
              <Route path="orders" element={<AdminOrders />} />
              <Route path="negotiations" element={<AdminNegotiations />} />
              <Route path="orders/:id" element={<AdminOrderDetail />} />
              <Route path="sections" element={<AdminTerms />} />
              <Route path="dashboard" element={<AdminDashboard />} />
              <Route path="handover" element={<AdminHandover />} />
              <Route path="pricing" element={<AdminPricing />} />
              <Route path="delivery" element={<AdminDelivery />} />
              <Route path="shop" element={<AdminShopInfo />} />
              <Route path="sizes" element={<AdminSizes />} />
              <Route path="customers" element={<AdminCustomers />} />
              <Route path="reviews" element={<AdminReviews />} />
              <Route path="wholesale" element={<AdminWholesale />} />
              <Route path="emails" element={<AdminEmails />} />
              <Route path="accounts" element={<AdminAccounts />} />
              <Route path="assistant" element={<AdminAssistant />} />
              <Route path="audit" element={<AdminAudit />} />
            </Route>
          </Routes>
          </Suspense>
          </RouteErrorBoundary>
          </CartProvider>
        </ToastProvider>
      </AuthProvider>
      </I18nProvider>
    </BrowserRouter>
  );
}
