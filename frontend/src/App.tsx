import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { RealtimeProvider } from './context/RealtimeContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { ProfilePage } from './pages/ProfilePage';
import { FarmerDashboard } from './pages/FarmerDashboard';
import { MarketIntelligencePage } from './pages/MarketIntelligencePage';
import { PriceComparisonPage } from './pages/PriceComparisonPage';
import { AiAssistantPage } from './pages/AiAssistantPage';
import { FpoCollectivePage } from './pages/FpoCollectivePage';
import { BuyerMarketplacePage } from './pages/BuyerMarketplacePage';
import { OrderTrackingPage } from './pages/OrderTrackingPage';
import { AdminDashboard } from './pages/AdminDashboard';

export function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <RealtimeProvider>
          <BrowserRouter>
            <div className="flex min-h-screen flex-col bg-[#F5F7F1] text-[#18251C]">
              <Navbar />
              <main id="main-content" className="flex-1">
                <Routes>
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/auth" element={<AuthPage />} />
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route path="/dashboard" element={<FarmerDashboard />} />
                  <Route path="/markets" element={<MarketIntelligencePage />} />
                  <Route path="/compare" element={<PriceComparisonPage />} />
                  <Route path="/ai-assistant" element={<AiAssistantPage />} />
                  <Route path="/fpo" element={<FpoCollectivePage />} />
                  <Route path="/buyers" element={<BuyerMarketplacePage />} />
                  <Route path="/orders" element={<OrderTrackingPage />} />
                  <Route path="/admin" element={<AdminDashboard />} />
                </Routes>
              </main>
              <Footer />
            </div>
          </BrowserRouter>
        </RealtimeProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;
