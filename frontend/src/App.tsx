import React, { useState, useEffect } from 'react';
import { User, Store, Product, SalesOrder } from './types';
import { api } from './services/api';
import { zaloBridge } from './services/zaloSdk';
import { NetworkBanner } from './components/NetworkBanner';
import { Toast, ToastMessage } from './components/Toast';
import { Header } from './components/Header';
import { BottomNav, TabKey } from './components/BottomNav';

// Screens
import { OnboardingScreen } from './screens/OnboardingScreen';
import { OrderCreationScreen } from './screens/S1_OrderCreationScreen';
import { DashboardScreen } from './screens/S2_DashboardScreen';
import { OrderListScreen } from './screens/S3_OrderListScreen';
import { ProductCatalogScreen } from './screens/S5_ProductCatalogScreen';
import { PurchaseScreen } from './screens/S6_PurchaseScreen';
import { ReportScreen } from './screens/S8_ReportScreen';
import { TaxStatusScreen } from './screens/S9_TaxStatusScreen';
import { GuideScreen } from './screens/S10_GuideScreen';
import { SettingsScreen } from './screens/S11_SettingsScreen';

export const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [store, setStore] = useState<Store | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [activeTab, setActiveTab] = useState<TabKey>('sales');
  const [activeSubscreen, setActiveSubscreen] = useState<'orders' | 'products' | 'purchases' | 'guide' | null>(null);

  // Toast
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    initApp();
  }, []);

  const initApp = async () => {
    setIsLoading(true);
    try {
      await zaloBridge.authorize();
      const userInfo = await zaloBridge.getUserInfo();

      const session = await api.getSession(userInfo.id);
      setUser(session.user);
      setStore(session.store);

      if (session.store) {
        const [prodList, orderList] = await Promise.all([
          api.getProducts(session.store.id),
          api.getOrders(session.store.id)
        ]);
        setProducts(prodList);
        setOrders(orderList);
      }
    } catch (err) {
      console.error('App init error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefreshProducts = async () => {
    if (!store) return;
    try {
      const prodList = await api.getProducts(store.id);
      setProducts(prodList);
    } catch (err) {
      console.error(err);
    }
  };

  const handleRefreshOrders = async () => {
    if (!store) return;
    try {
      const orderList = await api.getOrders(store.id);
      setOrders(orderList);
    } catch (err) {
      console.error(err);
    }
  };

  const showToast = (toastData: Omit<ToastMessage, 'id'>) => {
    setToast({
      ...toastData,
      id: Date.now().toString()
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center text-slate-400">
        <div className="w-10 h-10 border-4 border-zalo-blue border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-xs font-bold tracking-wide">Đang khởi động Sổ Bán Hàng...</p>
      </div>
    );
  }

  // If new user and no store created yet -> Show Onboarding Screen
  if (!store || !user) {
    return (
      <OnboardingScreen
        userId={user?.id || 'usr_demo'}
        onCompleted={newStore => {
          setStore(newStore);
          initApp();
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 flex justify-center">
      <div className="w-full max-w-md bg-white min-h-screen flex flex-col relative shadow-xl">
        {/* Network Offline Banner */}
        <NetworkBanner />

        {/* Global Toast with 10s Undo */}
        <Toast toast={toast} onClose={() => setToast(null)} />

        {/* Subscreens Header / App Header */}
        {!activeSubscreen && (
          <Header
            store={store}
            onOpenGuide={() => setActiveSubscreen('guide')}
            onOpenProducts={() => setActiveSubscreen('products')}
            onOpenPurchases={() => setActiveSubscreen('purchases')}
          />
        )}

        {/* Main Content Area */}
        <main className="flex-1 flex flex-col min-h-0">
          {activeSubscreen === 'orders' ? (
            <OrderListScreen
              store={store}
              orders={orders}
              onBack={() => {
                setActiveSubscreen(null);
                handleRefreshOrders();
              }}
              onOrderDeleted={orderId => {
                setOrders(prev => prev.filter(o => o.id !== orderId));
              }}
              onOrderUpdated={updated => {
                setOrders(prev => prev.map(o => (o.id === updated.id ? updated : o)));
              }}
            />
          ) : activeSubscreen === 'products' ? (
            <ProductCatalogScreen
              store={store}
              products={products}
              onBack={() => setActiveSubscreen(null)}
              onRefresh={handleRefreshProducts}
            />
          ) : activeSubscreen === 'purchases' ? (
            <PurchaseScreen
              store={store}
              products={products}
              onBack={() => setActiveSubscreen(null)}
              onRefreshProducts={handleRefreshProducts}
            />
          ) : activeSubscreen === 'guide' ? (
            <GuideScreen onBack={() => setActiveSubscreen(null)} />
          ) : activeTab === 'sales' ? (
            <OrderCreationScreen
              store={store}
              products={products}
              onOrderSaved={newOrder => {
                setOrders(prev => [newOrder, ...prev]);
              }}
              onOrderDeleted={orderId => {
                setOrders(prev => prev.filter(o => o.id !== orderId));
              }}
              showToast={showToast}
              onRefreshProducts={handleRefreshProducts}
            />
          ) : activeTab === 'dashboard' ? (
            <DashboardScreen
              store={store}
              onNavigateTab={tab => setActiveTab(tab)}
              onViewOrders={() => setActiveSubscreen('orders')}
            />
          ) : activeTab === 'reports' ? (
            <ReportScreen store={store} />
          ) : activeTab === 'tax' ? (
            <TaxStatusScreen
              store={store}
              onOpenGuide={() => setActiveSubscreen('guide')}
            />
          ) : (
            <SettingsScreen
              user={user}
              store={store}
              onStoreUpdated={updated => setStore(updated)}
              onResetAccount={() => {
                setStore(null);
                setUser(null);
                initApp();
              }}
            />
          )}
        </main>

        {/* Bottom Tab Bar (shown when no subscreen is active) */}
        {!activeSubscreen && (
          <BottomNav activeTab={activeTab} onChangeTab={tab => setActiveTab(tab)} />
        )}
      </div>
    </div>
  );
};

