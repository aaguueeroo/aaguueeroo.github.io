import { Routes, Route, useLocation, Navigate } from "react-router-dom";
import { lazy, Suspense, useEffect } from "react";
import { HelmetProvider } from "react-helmet-async";
import HomePage from "./pages/home/HomePage";
import { AboutPage } from "./pages/about/AboutPage";
import QuotePage from "./pages/quote/QuotePage";
import BlogPage from "./pages/blog/BlogPage";
import PortfolioPage from "./pages/portfolio/PortfolioPage";
import ProjectDetailsRoute from "./pages/portfolio/projects/ProjectDetailsRoute";
import ChotosPrivacyPage from "./pages/chotos/ChotosPrivacyPage";
import FlattoPrivacyPage from "./pages/flatto/FlattoPrivacyPage";
import FlattoSupportPage from "./pages/flatto/FlattoSupportPage";
import FlattoTermsPage from "./pages/flatto/FlattoTermsPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { trackPageView } from "./services/analytics";

// Loaded only when visited, so the rest of the site does not pay for it.
const OfficePage = lazy(() => import("./pages/office/OfficePage"));

// Component to scroll to top on route change and track page views
const ScrollToTop = () => {
  const { pathname, search } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
    // Track page view in Google Analytics
    trackPageView(pathname + search);
  }, [pathname, search]);

  return null;
};

function App() {
  return (
    <HelmetProvider>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route
          path="/office"
          element={
            <Suspense fallback={null}>
              <OfficePage />
            </Suspense>
          }
        />
        <Route path="/build-your-app" element={<QuotePage />} />
        <Route path="/quote" element={<Navigate to="/build-your-app" replace />} />
        <Route path="/blog" element={<BlogPage />} />
        <Route path="/blog/:slug" element={<BlogPage />} />
        <Route path="/portfolio" element={<PortfolioPage />} />
        <Route path="/portfolio/:slug" element={<ProjectDetailsRoute />} />
        <Route path="/chotos/privacidad" element={<ChotosPrivacyPage />} />
        <Route path="/flatto/privacy-policy" element={<FlattoPrivacyPage />} />
        <Route path="/flatto/terms" element={<FlattoTermsPage />} />
        <Route path="/flatto/support" element={<FlattoSupportPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </HelmetProvider>
  );
}

export default App;
