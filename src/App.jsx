import { useEffect, lazy, Suspense } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import QuickSearch from './components/QuickSearch.jsx';
import Header from './components/Header.jsx';
import Footer from './components/Footer.jsx';
import EmergencyDock from './components/EmergencyDock.jsx';
import WhatsAppHelp from './components/WhatsAppHelp.jsx';
import CallbackDrawer from './components/CallbackDrawer.jsx';
import FeedbackHost from './components/FeedbackHost.jsx';
import IntroReveal from './components/IntroReveal.jsx';

import Home from './pages/Home.jsx';
import Emergency from './pages/Emergency.jsx';
import NotFound from './pages/NotFound.jsx';
import { useLiveSync } from './lib/liveSync.js';

// Other pages load when first opened, so the first visit downloads less.
// Home, Emergency and 404 stay in the main file: they must show instantly.
const pages = {
  Services: () => import('./pages/Services.jsx'),
  ServiceDetail: () => import('./pages/ServiceDetail.jsx'),
  Departments: () => import('./pages/Departments.jsx'),
  DepartmentDetail: () => import('./pages/DepartmentDetail.jsx'),
  Doctors: () => import('./pages/Doctors.jsx'),
  DoctorProfile: () => import('./pages/DoctorProfile.jsx'),
  Appointment: () => import('./pages/Appointment.jsx'),
  Reports: () => import('./pages/Reports.jsx'),
  International: () => import('./pages/International.jsx'),
  Packages: () => import('./pages/Packages.jsx'),
  LiveStatus: () => import('./pages/LiveStatus.jsx'),
  PatientsGuide: () => import('./pages/PatientsGuide.jsx'),
  Contact: () => import('./pages/Contact.jsx'),
  Login: () => import('./pages/Login.jsx'),
  Portal: () => import('./pages/Portal.jsx'),
  Legal: () => import('./pages/Legal.jsx'),
  WhichDoctor: () => import('./pages/WhichDoctor.jsx'),
  ReportHelp: () => import('./pages/ReportHelp.jsx'),
};
const Services = lazy(pages.Services);
const ServiceDetail = lazy(pages.ServiceDetail);
const Departments = lazy(pages.Departments);
const DepartmentDetail = lazy(pages.DepartmentDetail);
const Doctors = lazy(pages.Doctors);
const DoctorProfile = lazy(pages.DoctorProfile);
const Appointment = lazy(pages.Appointment);
const Reports = lazy(pages.Reports);
const International = lazy(pages.International);
const Packages = lazy(pages.Packages);
const LiveStatus = lazy(pages.LiveStatus);
const PatientsGuide = lazy(pages.PatientsGuide);
const Contact = lazy(pages.Contact);
const Login = lazy(pages.Login);
const Portal = lazy(pages.Portal);
const Legal = lazy(pages.Legal);
const WhichDoctor = lazy(pages.WhichDoctor);
const ReportHelp = lazy(pages.ReportHelp);
// After the first page is up and the browser is idle, fetch the most-used pages in the background.
if (typeof window !== 'undefined') {
  const warm = () => ['Doctors', 'Appointment', 'WhichDoctor', 'Services', 'Reports'].forEach((n) => pages[n]().catch(() => {}));
  window.addEventListener('load', () => (window.requestIdleCallback || ((f) => setTimeout(f, 2000)))(warm, { timeout: 4000 }), { once: true });
}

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
  if (pathname === '/login') return <Suspense fallback={null}><ScrollToTop /><Login /></Suspense>; // full-screen, no site chrome
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <ScrollToTop />
      <Header />
      <QuickSearch />
      <main id="main">
        <Suspense fallback={<div className="page-loading" aria-busy="true" />}>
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
          <Route path="/understand-report" element={<ReportHelp />} />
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
        </Suspense>
      </main>
      <Footer />
      <EmergencyDock />
      <WhatsAppHelp />
      <CallbackDrawer />
      <FeedbackHost />
      <IntroReveal />
    </>
  );
}
