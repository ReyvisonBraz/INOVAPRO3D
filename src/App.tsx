import React, { Suspense, lazy, useEffect, useRef, useState } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigationType,
} from "react-router-dom";
import { AnimatePresence, MotionConfig } from "framer-motion";
import { HelmetProvider } from "react-helmet-async";
import { Navbar } from "./components/layout/Navbar";
import { MobileBottomNav } from "./components/layout/MobileBottomNav";
import { ErrorBoundary } from "./components/layout/ErrorBoundary";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { CartProvider } from "./contexts/CartContext";
import { ThemeProvider, useTheme } from "./contexts/ThemeContext";
import { ProtectedRoute } from "./components/auth/ProtectedRoute";
import { OnboardingProvider, useOnboarding } from "./contexts/OnboardingContext";
import { trackPageView } from "./lib/analytics";
import { maybeShowInstallToast } from "./lib/pwaInstall";
import Home from "./pages/public/Home";

const Catalog = lazy(() => import("./pages/public/Catalog"));
const ProductDetail = lazy(() => import("./pages/public/ProductDetail"));
const FilamentCalculator = lazy(() => import("./pages/public/FilamentCalculator"));
const Checkout = lazy(() => import("./pages/public/Checkout"));
const MyOrders = lazy(() => import("./pages/public/MyOrders"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const Knowledge = lazy(() => import("./pages/public/Knowledge"));
const About = lazy(() => import("./pages/public/About"));
const NotFound = lazy(() => import("./pages/public/NotFound"));
const CompleteProfileModal = lazy(() => import("./components/auth/CompleteProfileModal"));
const CookieConsent = lazy(() => import("./components/CookieConsent"));
const FloatingSupport = lazy(() => import("./components/ui/FloatingSupport"));
const Footer = lazy(() =>
  import("./components/layout/Footer").then((module) => ({ default: module.Footer })),
);
const Toaster = lazy(() => import("sonner").then((module) => ({ default: module.Toaster })));

function RouteLoader() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-6">
      <div className="flex items-center gap-3 text-primary">
        <div className="h-5 w-5 rounded-full border-2 border-primary/20 border-t-primary animate-spin" />
        <span className="text-xs font-semibold tracking-wide">Carregando</span>
      </div>
    </div>
  );
}

function PageWrapper({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    if (location.hash) {
      const targetId = decodeURIComponent(location.hash.slice(1));
      const scrollToTarget = () => {
        const target = document.getElementById(targetId);
        if (target) {
          target.scrollIntoView({ behavior: "smooth", block: "start" });
          return true;
        }
        return false;
      };
      if (!scrollToTarget()) {
        const timer = window.setTimeout(scrollToTarget, 140);
        const timerFallback = window.setTimeout(scrollToTarget, 420);
        return () => {
          window.clearTimeout(timer);
          window.clearTimeout(timerFallback);
        };
      }
      return;
    }

    // Em retornos pelo histórico, deixe o navegador restaurar a posição anterior.
    if (navigationType !== "POP") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [location.pathname, location.hash, navigationType]);

  useEffect(() => {
    trackPageView(location.pathname + location.search);
  }, [location.pathname, location.search]);

  return <div>{children}</div>;
}

export default function App() {
  return (
    <HelmetProvider>
      <ThemeProvider>
        <MotionConfig reducedMotion="user">
          <Router>
            <RouterContent />
          </Router>
        </MotionConfig>
      </ThemeProvider>
    </HelmetProvider>
  );
}

function ProfileModalGate() {
  const { needsProfileCompletion } = useAuth();
  const [dismissed, setDismissed] = useState(false);
  if (!needsProfileCompletion || dismissed) return null;
  return (
    <AnimatePresence>
      <Suspense fallback={null}>
        <CompleteProfileModal onDismiss={() => setDismissed(true)} />
      </Suspense>
    </AnimatePresence>
  );
}

/** Convite de instalação do app — dispara no seu passo do fluxo (2ª+ visita). */
function InstallGate() {
  const { activeStep, advance } = useOnboarding();

  useEffect(() => {
    if (activeStep !== "install") return;
    maybeShowInstallToast();
    advance();
  }, [activeStep, advance]);

  return null;
}

function DeferredCookieConsent() {
  const { activeStep } = useOnboarding();
  if (activeStep !== "cookies") return null;

  return (
    <Suspense fallback={null}>
      <CookieConsent />
    </Suspense>
  );
}

function DeferredFooter() {
  const footerRef = useRef<HTMLElement>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const footer = footerRef.current;
    if (!footer) return;

    if (!("IntersectionObserver" in window)) {
      const timer = globalThis.setTimeout(() => setEnabled(true), 0);
      return () => globalThis.clearTimeout(timer);
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setEnabled(true);
        observer.disconnect();
      },
      { rootMargin: "800px 0px" },
    );
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  return (
    <footer ref={footerRef} className="min-h-px">
      {enabled && (
        <Suspense fallback={null}>
          <Footer />
        </Suspense>
      )}
    </footer>
  );
}

function RouterContent() {
  const location = useLocation();
  const isAdminPage = location.pathname.startsWith("/admin");
  const isCalculatorPage = location.pathname === "/calculadora";
  const requiresAuth =
    isAdminPage ||
    isCalculatorPage ||
    location.pathname === "/checkout" ||
    location.pathname === "/meus-pedidos";
  const { theme } = useTheme();

  return (
    <AuthProvider eager={requiresAuth}>
      <CartProvider>
        <div className="relative isolate min-h-screen bg-surface text-foreground selection:bg-primary/25 transition-colors duration-200">
          {!isAdminPage && !isCalculatorPage && (
            <div
              aria-hidden="true"
              className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[420px] bg-[radial-gradient(ellipse_75%_50%_at_50%_0%,var(--app-primary-soft),transparent)]"
            />
          )}

          {!isAdminPage && (
            <header>
              <Navbar />
            </header>
          )}

          <main className="relative">
            <ErrorBoundary>
              <Suspense fallback={<RouteLoader />}>
                <Routes>
                  <Route
                    path="/"
                    element={
                      <PageWrapper>
                        <Home />
                      </PageWrapper>
                    }
                  />
                  <Route
                    path="/catalogo"
                    element={
                      <PageWrapper>
                        <Catalog />
                      </PageWrapper>
                    }
                  />
                  <Route
                    path="/produto/:id"
                    element={
                      <PageWrapper>
                        <ProductDetail />
                      </PageWrapper>
                    }
                  />
                  <Route
                    path="/calculadora"
                    element={
                      <ProtectedRoute requireAdmin>
                        <PageWrapper>
                          <FilamentCalculator />
                        </PageWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route path="/upload" element={<Navigate to="/catalogo" replace />} />
                  <Route
                    path="/checkout"
                    element={
                      <PageWrapper>
                        <Checkout />
                      </PageWrapper>
                    }
                  />
                  <Route
                    path="/meus-pedidos"
                    element={
                      <ProtectedRoute>
                        <PageWrapper>
                          <MyOrders />
                        </PageWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin"
                    element={
                      <ProtectedRoute requireAdmin>
                        <PageWrapper>
                          <AdminDashboard />
                        </PageWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/conhecimento"
                    element={
                      <PageWrapper>
                        <Knowledge />
                      </PageWrapper>
                    }
                  />
                  <Route
                    path="/sobre"
                    element={
                      <PageWrapper>
                        <About />
                      </PageWrapper>
                    }
                  />
                  <Route
                    path="*"
                    element={
                      <PageWrapper>
                        <NotFound />
                      </PageWrapper>
                    }
                  />
                </Routes>
              </Suspense>
            </ErrorBoundary>
          </main>

          {!isAdminPage && <DeferredFooter />}
          {!isAdminPage && <MobileBottomNav />}

          {!isAdminPage && (
            <Suspense fallback={null}>
              <FloatingSupport />
            </Suspense>
          )}
          <Suspense fallback={null}>
            <Toaster
              position="top-center"
              offset={72}
              richColors
              closeButton
              theme={theme}
              toastOptions={{ duration: 3000 }}
            />
          </Suspense>
          <ProfileModalGate />
          <OnboardingProvider>
            <DeferredCookieConsent />
            <InstallGate />
          </OnboardingProvider>
        </div>
      </CartProvider>
    </AuthProvider>
  );
}
