import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router';
import Layout from './components/Layout';
import { GuestOnly, ProtectedRoute } from './components/RouteGuards';
import Approvals from './pages/admin/Approvals';
import { NewBooking, RescheduleBooking } from './pages/BookTable';
import MyBookings from './pages/MyBookings';
import JoinQueue from './pages/JoinQueue';
import MyQueue from './pages/MyQueue';
import QueueConsole from './pages/owner/QueueConsole';
import Kitchen from './pages/owner/Kitchen';
import PreOrder from './pages/PreOrder';
import Forecast from './pages/owner/Forecast';
import LogSales from './pages/owner/LogSales';

// The chart library is big, so it is downloaded only when someone opens this page.
const WasteReport = lazy(() => import('./pages/owner/WasteReport'));
import Dashboard from './pages/Dashboard';
import Home from './pages/Home';
import Login from './pages/Login';
import NotFound from './pages/NotFound';
import Menu from './pages/owner/Menu';
import RestaurantProfile from './pages/owner/RestaurantProfile';
import Tables from './pages/owner/Tables';
import Register from './pages/Register';
import RestaurantDetails from './pages/RestaurantDetails';
import Restaurants from './pages/Restaurants';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/restaurants" element={<Restaurants />} />
        <Route path="/restaurants/:id" element={<RestaurantDetails />} />

        {/* Only for people who are NOT logged in */}
        <Route element={<GuestOnly />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>

        {/* Any logged-in user */}
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<Dashboard />} />
        </Route>

        <Route element={<ProtectedRoute roles={['customer']} />}>
          <Route path="/bookings" element={<MyBookings />} />
          <Route path="/bookings/:id/reschedule" element={<RescheduleBooking />} />
          <Route path="/restaurants/:id/book" element={<NewBooking />} />
          <Route path="/restaurants/:id/queue" element={<JoinQueue />} />
          <Route path="/queue" element={<MyQueue />} />
          <Route path="/bookings/:id/pre-order" element={<PreOrder kind="booking" />} />
          <Route path="/queue/:id/pre-order" element={<PreOrder kind="queue" />} />
        </Route>

        <Route element={<ProtectedRoute roles={['owner']} />}>
          <Route path="/owner/restaurant" element={<RestaurantProfile />} />
          <Route path="/owner/tables" element={<Tables />} />
          <Route path="/owner/menu" element={<Menu />} />
          <Route path="/owner/queue" element={<QueueConsole />} />
          <Route path="/owner/kitchen" element={<Kitchen />} />
          <Route path="/owner/log" element={<LogSales />} />
          <Route path="/owner/forecast" element={<Forecast />} />
          <Route
            path="/owner/waste"
            element={
              <Suspense fallback={<p className="text-stone-500">Loading...</p>}>
                <WasteReport />
              </Suspense>
            }
          />
        </Route>

        <Route element={<ProtectedRoute roles={['admin']} />}>
          <Route path="/admin/restaurants" element={<Approvals />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
