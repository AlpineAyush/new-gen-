import { useEffect, lazy, Suspense } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import QuickSearch from './components/QuickSearch.jsx';
import Header from './components/Header.jsx';
import Footer from './components/Footer.jsx';
import EmergencyDock from './components/EmergencyDock.jsx';
import CallbackDrawer from './components/CallbackDrawer.jsx';

import Home from './pages/Home.jsx';
import Services from './pages/Services.jsx';
import ServiceDetail from './pages/ServiceDetail.jsx';
import Departments from './pages/Departments.jsx';
import DepartmentDetail from './pages/DepartmentDetail.jsx';
import Doctors from './pages/Doctors.jsx';
import DoctorProfile from './pages/DoctorProfile.jsx';
import Appointment from './pages/Appointment.jsx';
import Reports from './pages/Reports.jsx';
import Emergency from './pages/Emergency.jsx';
import International from './pages/International.jsx';
import Packages from './pages/Packages.jsx';
import LiveStatus from './pages/LiveStatus.jsx';
import PatientsGuide from './pages/PatientsGuide.jsx';
import Contact from './pages/Contact.jsx';
import Login from './pages/Login.jsx';
import Portal from './pages/Portal.jsx';
import Legal from './pages/Legal.jsx';
import WhichDoctor from './pages/WhichDoctor.jsx';
import NotFound from './pages/NotFound.jsx';
import { useLiveSync } from './lib/liveSync.js';

// Staff area is a separate bundle, so patients never download it.
const Admin = lazy(() => import('./admin/Admin.jsx'));

const SITE_TITLE = 'Alpine Hospital — Dehradun';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [pathname]);
  // Each page gets its own tab title from its main heading ("Doctors · Alpine Hospital").
  // Waits briefly for lazy pages and animated headings; the home page keeps the site title.
  useEffect(() => {
    if (pathname === '/' || pathname.startsWith('/admin') || pathname === '/login') { if (pathname === '/') document.title = SITE_TITLE; return; }
    let tries = 0;
    const id = setInterval(() => {
      const h1 = document.querySelector('main h1');
      const text = h1?.textContent.replace(/\s+/g, ' ').trim();
      if (text || ++tries > 20) {
        clearInterval(id);
        document.title = text ? `${text.slice(0, 60)} · Alpine Hospital` : SITE_TITLE;
      }
    }, 100);
    return () => clearInterval(id);
  }, [pathname]);
  return null;
}

export default function App() {
  const { pathname } = useLocation();
  useLiveSync(); // live beds / OPD / blood / doctor settings from the server (no-op in demo mode)
  if (pathname.startsWith('/admin')) {
    return (
      <Suspense fallback={<div className="adm-loading">Loading staff panel…</div>}>
        <ScrollToTop />
        <Routes><Route path="/admin/*" element={<Admin />} /></Routes>
      </Suspense>
    );
  }
  if (pathname === '/login') return <><ScrollToTop /><Login /></>; // full-screen, no site chrome
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <ScrollToTop />
      <Header />
      <QuickSearch />
      <main id="main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/services" element={<Services />} />
          <Route path="/services/:slug" element={<ServiceDetail />} />
          <Route path="/treatments" element={<Departments />} />
          <Route path="/treatments/:slug" element={<DepartmentDetail />} />
          <Route path="/doctors" element={<Doctors />} />
          <Route path="/doctors/:id" element={<DoctorProfile />} />
          <Route path="/appointment" element={<Appointment />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/emergency" element={<Emergency />} />
          <Route path="/international" element={<International />} />
          <Route path="/health-checkups" element={<Packages />} />
          <Route path="/live" element={<LiveStatus />} />
          <Route path="/patients-visitors" element={<PatientsGuide />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/login" element={<Login />} />
          <Route path="/portal" element={<Portal />} />
          <Route path="/which-doctor" element={<WhichDoctor />} />
          <Route path="/privacy" element={<Legal doc="privacy" />} />
          <Route path="/terms" element={<Legal doc="terms" />} />
          <Route path="/patient-rights" element={<Legal doc="patient-rights" />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
      <EmergencyDock />
      <CallbackDrawer />
    </>
  );
}
