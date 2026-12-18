import { Navigate, createBrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import HomePage from '../customer/home/HomePage.jsx'
import ProductsPage from '../customer/products/ProductsPage.jsx'
import ProductPage from '../customer/products/ProductPage.jsx'
import CategoriesPage from '../customer/categories/CategoriesPage.jsx'
import CategoryPage from '../customer/categories/CategoryPage.jsx'
import SearchPage from '../customer/search/SearchPage.jsx'
import CartPage from '../customer/cart/CartPage.jsx'
import CheckoutPage from '../customer/checkout/CheckoutPage.jsx'
import OrderSuccessPage from '../customer/orders/OrderSuccessPage.jsx'
import TrackOrderPage from '../customer/tracking/TrackOrderPage.jsx'
import AccountPage from '../customer/account/AccountPage.jsx'
import { AboutPage, ContactPage, PolicyPage, NotFoundPage } from '../customer/content/ContentPages.jsx'
import AdminLayout from '../admin/AdminLayout.jsx'
import AdminLoginPage from '../admin/AdminLoginPage.jsx'
import DashboardPage from '../admin/DashboardPage.jsx'
import OrdersPage from '../admin/OrdersPage.jsx'
import OrderDetailPage from '../admin/OrderDetailPage.jsx'
import InvoicesPage from '../admin/InvoicesPage.jsx'
import CustomersPage from '../admin/CustomersPage.jsx'
import AdminProductsPage from '../admin/ProductsPage.jsx'
import ImagesPage from '../admin/ImagesPage.jsx'
import AdminCategoriesPage from '../admin/CategoriesPage.jsx'
import { SettingsPage as AdminSettingsPage } from '../admin/DataEditorPage.jsx'

const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || ''

export const router = createBrowserRouter(
  [
    {
      path: '/',
      element: <App />,
      children: [
        { index: true, element: <HomePage /> },
        { path: 'products', element: <ProductsPage /> },
        { path: 'categories', element: <CategoriesPage /> },
        { path: 'category/:slug', element: <CategoryPage /> },
        { path: 'product/:slug', element: <ProductPage /> },
        { path: 'search', element: <SearchPage /> },
        { path: 'cart', element: <CartPage /> },
        { path: 'checkout', element: <CheckoutPage /> },
        { path: 'order-success/:orderId', element: <OrderSuccessPage /> },
        { path: 'track-order', element: <TrackOrderPage /> },
        { path: 'account', element: <AccountPage /> },
        { path: 'orders', element: <AccountPage /> },
        { path: 'about', element: <AboutPage /> },
        { path: 'contact', element: <ContactPage /> },
        { path: 'policies/:slug', element: <PolicyPage /> },
        { path: '*', element: <NotFoundPage /> },
      ],
    },
    {
      path: 'admin',
      element: <AdminLayout />,
      children: [
        { index: true, element: <Navigate to="dashboard" replace /> },
        { path: 'login', element: <AdminLoginPage /> },
        { path: 'dashboard', element: <DashboardPage /> },
        { path: 'orders', element: <OrdersPage /> },
        { path: 'orders/:orderId', element: <OrderDetailPage /> },
        { path: 'invoices', element: <InvoicesPage /> },
        { path: 'customers', element: <CustomersPage /> },
        { path: 'products', element: <AdminProductsPage /> },
        { path: 'images', element: <ImagesPage /> },
        { path: 'categories', element: <AdminCategoriesPage /> },
        { path: 'settings', element: <AdminSettingsPage /> },
        { path: '*', element: <Navigate to="dashboard" replace /> },
      ],
    },
  ],
  { basename }
)
