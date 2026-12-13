import { lazy, Suspense, type ComponentType } from 'react';
import { Footer, WhatsAppFab } from './components/Footer';
import { Header } from './components/Header';
import { ChatBot } from './components/ChatBot';
import { Loading } from './components/ui';
import { BookingPage } from './pages/BookingPage';
import { HomePage } from './pages/HomePage';
import { MyBookingPage } from './pages/MyBookingPage';
import { ContactsPage, DoctorsPage, NotFoundPage, ReviewsPage, ServicesPage } from './pages/SimplePages';
import { useRouter } from './lib/router';

const AdminApp = lazy(() => import('./admin/AdminApp'));

const routes: Record<string, ComponentType> = {
  '/': HomePage,
  '/services': ServicesPage,
  '/doctors': DoctorsPage,
  '/booking': BookingPage,
  '/my-booking': MyBookingPage,
  '/reviews': ReviewsPage,
  '/contacts': ContactsPage,
};

export default function App() {
  const { pathname } = useRouter();
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;

  if (path === '/admin' || path.startsWith('/admin/')) {
    return (
      <Suspense fallback={<Loading />}>
        <AdminApp />
      </Suspense>
    );
  }

  const Page = routes[path] ?? NotFoundPage;
  return (
    <>
      <a href="#main" className="sr-only">
        Skip to content
      </a>
      <Header />
      <main id="main" key={path}>
        <Page />
      </main>
      <Footer />
      <WhatsAppFab />
      <ChatBot />
    </>
  );
}
