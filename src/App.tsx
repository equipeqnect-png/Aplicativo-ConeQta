import React, { useState, useEffect } from 'react';
import {
  AppUser,
  ActiveRoleOption,
  Product,
  Producer,
  Order,
  ChatMessage,
  ReviewItem,
  SealItem,
  CategoryDef,
  SellerReport,
  AppFeedback,
  AppProblemReport,
} from './types';
import { StorageService, UserAddressConfig, reconcileProducersWithUsers, buildProducerFromUser } from './services/storage';
import { authService, appFeedbacksService, problemReportsService, producersService, productsService, usersService } from './services/supabaseClient';
import { formatWhatsappWith55 } from './utils/phone';

// Screens & Layout
import { LandingPage } from './components/LandingPage';
import { SearchDirectoryView } from './components/SearchDirectoryView';
import { RankingView } from './components/RankingView';
import { AboutModal } from './components/AboutModal';
import { LoginScreen } from './components/LoginScreen';
import { AppHeader } from './components/AppHeader';
import { SubHeaderRoleBar } from './components/SubHeaderRoleBar';
import { ConsumerView } from './components/ConsumerView';
import { ProducerView } from './components/ProducerView';
import { AdminView } from './components/AdminView';
import { AppFooter } from './components/AppFooter';

// Modals
import { AddressModal } from './components/AddressModal';
import { ProductDetailModal } from './components/ProductDetailModal';
import { EntrepreneurProfileModal } from './components/EntrepreneurProfileModal';
import { ReportSellerModal } from './components/ReportSellerModal';
import { ReportProblemModal } from './components/ReportProblemModal';
import { SupabaseDiagnosticModal } from './components/SupabaseDiagnosticModal';

const getRoleOptionForUser = (user: AppUser | null): ActiveRoleOption => {
  if (user?.role === 'admin') return 'admin';
  if (user?.role === 'producer') return 'producer';
  return 'consumer';
};

export default function App() {
  // Authentication & Role State (strictly bound to currentUser; cannot switch without logging out)
  const [currentUser, setCurrentUser] = useState<AppUser | null>(() => StorageService.getCurrentUser());
  const [isDiagnosticModalOpen, setIsDiagnosticModalOpen] = useState(false);
  const [welcomeNotice, setWelcomeNotice] = useState<string>('');
  const [openProfileEditOnEntry, setOpenProfileEditOnEntry] = useState(false);
  const currentRoleOption: ActiveRoleOption = getRoleOptionForUser(currentUser);

  // Persistence State
  const [products, setProducts] = useState<Product[]>(() => StorageService.getProducts());
  const [producers, setProducers] = useState<Producer[]>(() => StorageService.getProducers());
  const [orders, setOrders] = useState<Order[]>(() => StorageService.getOrders());
  const [favorites, setFavorites] = useState<string[]>(() => StorageService.getFavorites());
  const [chats, setChats] = useState<ChatMessage[]>(() => StorageService.getChats());
  const [reviews, setReviews] = useState<ReviewItem[]>(() => StorageService.getReviews());
  const [reports, setReports] = useState<SellerReport[]>(() => StorageService.getSellerReports());
  const [appFeedbacks, setAppFeedbacks] = useState<AppFeedback[]>(() => StorageService.getAppFeedbacks());
  const [problemReports, setProblemReports] = useState<AppProblemReport[]>([]);
  const [seals] = useState<SealItem[]>(() => StorageService.getSeals());
  const [categories] = useState<CategoryDef[]>(() => StorageService.getCategories());
  const [users, setUsers] = useState<AppUser[]>(() => StorageService.getUsers());
  const [currentAddress, setCurrentAddress] = useState<UserAddressConfig>(() => StorageService.getUserAddress());

  // Navigation Screen State: always starts on 'landing' (Tela Inicial)
  const [activeScreen, setActiveScreen] = useState<'landing' | 'search' | 'ranking' | 'login' | 'dashboard'>('landing');
  const [isAboutModalOpen, setIsAboutModalOpen] = useState(false);

  // Modal States
  const [isAddressModalOpen, setIsAddressModalOpen] = useState(false);
  const [isReportProblemOpen, setIsReportProblemOpen] = useState(false);
  const [selectedProductDetail, setSelectedProductDetail] = useState<Product | null>(null);
  const [selectedProfileProducer, setSelectedProfileProducer] = useState<Producer | null>(null);
  const [reportingProducer, setReportingProducer] = useState<Producer | null>(null);

  // Listen to cross-storage updates
  useEffect(() => {
    const handleStorageUpdate = () => {
      setProducts(StorageService.getProducts());
      setProducers(StorageService.getProducers());
      setOrders(StorageService.getOrders());
      setUsers(StorageService.getUsers());
      setReviews(StorageService.getReviews());
      setReports(StorageService.getSellerReports());
      setAppFeedbacks(StorageService.getAppFeedbacks());
      setChats(StorageService.getChats());
    };

    const handleFavsUpdate = () => {
      setFavorites(StorageService.getFavorites());
    };

    const handleAddressUpdate = () => {
      setCurrentAddress(StorageService.getUserAddress());
    };

    const handleReviewsUpdate = () => {
      setReviews(StorageService.getReviews());
      setProducts(StorageService.getProducts());
      setProducers(StorageService.getProducers());
    };

    const handleReportsUpdate = () => {
      setReports(StorageService.getSellerReports());
    };

    const handleAppFeedbacksUpdate = () => {
      setAppFeedbacks(StorageService.getAppFeedbacks());
    };

    const handleUserChanged = () => {
      setCurrentUser(StorageService.getCurrentUser());
    };

    window.addEventListener('coneqta_storage_updated', handleStorageUpdate);
    window.addEventListener('coneqta_favs_updated', handleFavsUpdate);
    window.addEventListener('coneqta_address_updated', handleAddressUpdate);
    window.addEventListener('coneqta_reviews_updated', handleReviewsUpdate);
    window.addEventListener('coneqta_reports_updated', handleReportsUpdate);
    window.addEventListener('coneqta_app_feedbacks_updated', handleAppFeedbacksUpdate);
    window.addEventListener('coneqta_user_changed', handleUserChanged);

    return () => {
      window.removeEventListener('coneqta_storage_updated', handleStorageUpdate);
      window.removeEventListener('coneqta_favs_updated', handleFavsUpdate);
      window.removeEventListener('coneqta_address_updated', handleAddressUpdate);
      window.removeEventListener('coneqta_reviews_updated', handleReviewsUpdate);
      window.removeEventListener('coneqta_reports_updated', handleReportsUpdate);
      window.removeEventListener('coneqta_app_feedbacks_updated', handleAppFeedbacksUpdate);
      window.removeEventListener('coneqta_user_changed', handleUserChanged);
    };
  }, []);

  // Load shared sellers & catalog globally so every visitor sees all registered sellers
  useEffect(() => {
    producersService
      .getAll()
      .then((syncedProducers) => {
        setProducers(reconcileProducersWithUsers(syncedProducers, StorageService.getUsers()));
      })
      .catch(() => {});

    productsService
      .getAll()
      .then((syncedProducts) => {
        setProducts(syncedProducts);
      })
      .catch(() => {});

    if (StorageService.getCurrentUser()) {
      authService
        .getCurrentSessionUser()
        .then((sessionUser) => {
          if (sessionUser) {
            setCurrentUser((prev) => (prev ? { ...prev, ...sessionUser } : sessionUser));
          } else {
            setCurrentUser(null);
          }
        })
        .catch(() => {});
    }
  }, []);

  // Load app feedbacks, problem reports, and latest users list from backend/Supabase ONLY when signed in as admin
  useEffect(() => {
    if (currentUser?.role === 'admin') {
      appFeedbacksService
        .getAllForAdmin()
        .then((list) => setAppFeedbacks(list))
        .catch(() => {});

      problemReportsService
        .getAllForAdmin(currentUser)
        .then((list) => setProblemReports(list))
        .catch(() => {});

      usersService
        .getAll()
        .then((syncedUsers) => setUsers(syncedUsers))
        .catch(() => {});

      const handleProblemReportsUpdate = () => {
        problemReportsService
          .getAllForAdmin(currentUser)
          .then((list) => setProblemReports(list))
          .catch(() => {});
      };

      window.addEventListener('coneqta_problem_reports_updated', handleProblemReportsUpdate);
      return () => {
        window.removeEventListener('coneqta_problem_reports_updated', handleProblemReportsUpdate);
      };
    }

    setProblemReports([]);
  }, [currentUser]);

  // Login handler
  const handleLogin = (
    param1: ActiveRoleOption | AppUser,
    param2?: AppUser | ActiveRoleOption,
    notice?: string,
    options?: { isNewSignup?: boolean }
  ) => {
    const user = (typeof param1 === 'string' ? param2 : param1) as AppUser;
    setCurrentUser(user);
    StorageService.setCurrentUser(user);
    setOpenProfileEditOnEntry(Boolean(options?.isNewSignup));
    if (notice) {
      setWelcomeNotice(notice);
    } else {
      setWelcomeNotice('');
    }
    setActiveScreen('dashboard');

    // Sync latest saved stores/catalog from backend/Supabase for seamless cross-device access
    producersService
      .getAll()
      .then((syncedProducers) => {
        setProducers(reconcileProducersWithUsers(syncedProducers, StorageService.getUsers()));
      })
      .catch(() => {});

    productsService
      .getAll()
      .then((syncedProducts) => {
        setProducts(syncedProducts);
      })
      .catch(() => {});
  };

  // Logout handler (returns to landing page)
  const handleLogout = () => {
    setCurrentUser(null);
    setProblemReports([]);
    setOpenProfileEditOnEntry(false);
    StorageService.logout();
    authService.signOut().catch(() => {});
    setActiveScreen('landing');
  };

  // Logout & go directly to login screen to sign in as another user
  const handleSwitchAccount = () => {
    setCurrentUser(null);
    setProblemReports([]);
    setOpenProfileEditOnEntry(false);
    StorageService.logout();
    authService.signOut().catch(() => {});
    setActiveScreen('login');
  };

  // Favorite toggle
  const handleToggleFavorite = (productId: string) => {
    const updated = StorageService.toggleFavorite(productId);
    setFavorites(updated);
  };

  // Address Save
  const handleSaveAddress = (newAddr: UserAddressConfig) => {
    StorageService.saveUserAddress(newAddr);
    setCurrentAddress(newAddr);
  };

  // Product save/delete (Seller/Admin)
  const handleSaveProduct = (prod: Product) => {
    const exists = products.some((p) => p.id === prod.id);
    StorageService.saveProduct(prod);
    setProducts(StorageService.getProducts());

    const syncRemote = async () => {
      if (currentUser?.role === 'producer') {
        const currentProducers = StorageService.getProducers();
        const hasProducer = currentProducers.some((p) => p.id === prod.producerId);
        if (!hasProducer) {
          const ensuredProducer = {
            ...buildProducerFromUser(currentUser),
            id: prod.producerId,
          };
          await producersService.upsert(ensuredProducer, currentUser.id).catch(() => {});
          setProducers(StorageService.getProducers());
        }
      }

      if (exists) {
        await productsService.update(prod.id, prod).catch(() => {});
      } else {
        await productsService.create(prod).catch(() => {});
      }
    };

    syncRemote().catch(() => {});
  };

  const handleDeleteProduct = (productId: string) => {
    StorageService.deleteProduct(productId);
    productsService.delete(productId).catch(() => {});
    setProducts(StorageService.getProducts());
  };

  const handleUpdateOrderStatus = (orderId: string, status: Order['status']) => {
    StorageService.updateOrderStatus(orderId, status);
    setOrders(StorageService.getOrders());
  };

  // Seller save
  const handleSaveProducer = async (prod: Producer) => {
    try {
      await producersService.upsert(prod, currentUser?.id);
    } catch {
      // LocalStorage already updated by upsert
    }
    setProducers(StorageService.getProducers());
  };

  // Send Chat message
  const handleSendMessage = (msg: ChatMessage) => {
    StorageService.saveChatMessage(msg);
    setChats(StorageService.getChats());
  };

  // User moderation save (Admin)
  const handleSaveUser = async (u: AppUser) => {
    await usersService.updateByAdmin(u);
    setUsers(StorageService.getUsers());
  };

  // User deletion (Admin)
  const handleDeleteUser = async (targetUser: AppUser) => {
    await usersService.deleteByAdmin(targetUser);
    setUsers(StorageService.getUsers());
    setProducers(StorageService.getProducers());
    setProducts(StorageService.getProducts());
    setReviews(StorageService.getReviews());
  };

  // Refresh all registered users (Admin)
  const handleRefreshUsers = async () => {
    const synced = await usersService.getAll();
    setUsers(synced);
  };

  // Current user account update (email, phone, password)
  const handleUpdateCurrentUser = (updatedUser: AppUser) => {
    setCurrentUser(updatedUser);
    StorageService.setCurrentUser(updatedUser);
    setUsers(StorageService.getUsers());
    setProducers(StorageService.getProducers());
    setProducts(StorageService.getProducts());
  };

  // Current user account deleted
  const handleAccountDeleted = () => {
    setUsers(StorageService.getUsers());
    setProducers(StorageService.getProducers());
    setProducts(StorageService.getProducts());
    handleLogout();
  };

  // Report status update (Admin)
  const handleUpdateReportStatus = (reportId: string, status: SellerReport['status']) => {
    StorageService.updateSellerReportStatus(reportId, status);
    setReports(StorageService.getSellerReports());
  };

  // App feedback status update (Admin)
  const handleUpdateAppFeedbackStatus = (feedbackId: string, status: AppFeedback['status']) => {
    appFeedbacksService.updateStatus(feedbackId, status);
    setAppFeedbacks(StorageService.getAppFeedbacks());
  };

  // App problem report status update (Admin)
  const handleUpdateProblemReportStatus = async (
    reportId: string,
    status: AppProblemReport['status']
  ) => {
    if (currentUser?.role !== 'admin') return;
    await problemReportsService.updateStatus(reportId, status, currentUser);
    const updated = await problemReportsService.getAllForAdmin(currentUser);
    setProblemReports(updated);
  };

  const pageContextLabel =
    activeScreen === 'landing'
      ? 'Tela Inicial'
      : activeScreen === 'login'
      ? 'Login / Cadastro'
      : activeScreen === 'search'
      ? 'Catálogo Público'
      : activeScreen === 'ranking'
      ? 'Ranking'
      : `Painel (${currentRoleOption})`;

  const renderReportProblemModal = () => (
    <ReportProblemModal
      isOpen={isReportProblemOpen}
      onClose={() => setIsReportProblemOpen(false)}
      currentUser={currentUser}
      pageContext={pageContextLabel}
    />
  );

  // Shared modals for public screens (Search & Ranking)
  const renderSharedCatalogModals = () => (
    <>
      <EntrepreneurProfileModal
        isOpen={!!selectedProfileProducer}
        onClose={() => setSelectedProfileProducer(null)}
        producer={selectedProfileProducer}
        products={products}
        currentUser={currentUser}
        onSaveProducer={handleSaveProducer}
        onOpenProductDetail={setSelectedProductDetail}
        onReportProducer={(prod) => setReportingProducer(prod)}
      />

      <ProductDetailModal
        product={selectedProductDetail}
        producer={selectedProductDetail ? producers.find((p) => p.id === selectedProductDetail.producerId) || null : null}
        currentUser={currentUser}
        onClose={() => setSelectedProductDetail(null)}
        onOpenProducerProfile={(prod) => setSelectedProfileProducer(prod)}
        onReportProducer={(prod) => setReportingProducer(prod)}
      />

      <ReportSellerModal
        isOpen={!!reportingProducer}
        onClose={() => setReportingProducer(null)}
        producer={reportingProducer}
        currentUser={currentUser}
      />

      <AboutModal
        isOpen={isAboutModalOpen}
        onClose={() => setIsAboutModalOpen(false)}
        onExploreProducts={() => {
          setIsAboutModalOpen(false);
          setActiveScreen('search');
        }}
      />

      {renderReportProblemModal()}
    </>
  );

  // 1. TELA INICIAL (Landing Page)
  if (activeScreen === 'landing') {
    return (
      <>
        <LandingPage
          onNavigateHome={() => setActiveScreen('landing')}
          onNavigateSearch={() => setActiveScreen('search')}
          onNavigateRanking={() => setActiveScreen('ranking')}
          onNavigateLogin={() => setActiveScreen('login')}
          onOpenAbout={() => setIsAboutModalOpen(true)}
          onGetStarted={() => setActiveScreen('search')}
          onReportProblem={() => setIsReportProblemOpen(true)}
          currentUser={currentUser}
          onNavigateApp={() => setActiveScreen('dashboard')}
        />

        <AboutModal
          isOpen={isAboutModalOpen}
          onClose={() => setIsAboutModalOpen(false)}
          onExploreProducts={() => {
            setIsAboutModalOpen(false);
            setActiveScreen('search');
          }}
        />
        {renderReportProblemModal()}
      </>
    );
  }

  // 2. TELA DE LOGIN & CADASTRO
  if (activeScreen === 'login') {
    return (
      <>
        <LoginScreen
          onLogin={handleLogin}
          users={users}
          onBackToLanding={() => setActiveScreen('landing')}
          onReportProblem={() => setIsReportProblemOpen(true)}
        />
        <AboutModal
          isOpen={isAboutModalOpen}
          onClose={() => setIsAboutModalOpen(false)}
          onExploreProducts={() => {
            setIsAboutModalOpen(false);
            setActiveScreen('search');
          }}
        />
        {renderReportProblemModal()}
      </>
    );
  }

  // 3. CATÁLOGO PÚBLICO DE PRODUTOS, SERVIÇOS E VENDEDORES
  if (activeScreen === 'search') {
    return (
      <>
        <SearchDirectoryView
          products={products}
          producers={producers}
          favorites={favorites}
          onToggleFavorite={handleToggleFavorite}
          onOpenProductDetail={setSelectedProductDetail}
          onOpenProducerProfile={(prod) => setSelectedProfileProducer(prod)}
          onReportProducer={(prod) => setReportingProducer(prod)}
          onNavigateHome={() => setActiveScreen('landing')}
          onNavigateRanking={() => setActiveScreen('ranking')}
          onNavigateLogin={() => setActiveScreen('login')}
          onOpenAbout={() => setIsAboutModalOpen(true)}
          onReportProblem={() => setIsReportProblemOpen(true)}
        />
        {renderSharedCatalogModals()}
      </>
    );
  }

  // 4. PÁGINA DE RANKING (Lojas Mais Bem Avaliadas & Produtos Mais Vendidos)
  if (activeScreen === 'ranking') {
    return (
      <>
        <RankingView
          producers={producers}
          products={products}
          reviews={reviews}
          orders={orders}
          onOpenProducerProfile={(prod) => setSelectedProfileProducer(prod)}
          onOpenProductDetail={(prod) => setSelectedProductDetail(prod)}
          onReportProducer={(prod) => setReportingProducer(prod)}
          onNavigateHome={() => setActiveScreen('landing')}
          onNavigateCatalog={() => setActiveScreen('search')}
          onNavigateLogin={() => (currentUser ? setActiveScreen('dashboard') : setActiveScreen('login'))}
          onReportProblem={() => setIsReportProblemOpen(true)}
        />
        {renderSharedCatalogModals()}
      </>
    );
  }

  // 5. PAINEL / DASHBOARD (Exige login)
  if (!currentUser) {
    return (
      <>
        <LoginScreen
          onLogin={handleLogin}
          users={users}
          onBackToLanding={() => setActiveScreen('landing')}
          onReportProblem={() => setIsReportProblemOpen(true)}
        />
        {renderReportProblemModal()}
      </>
    );
  }

  const loggedInProducer: Producer | null =
    currentUser?.role === 'producer'
      ? producers.find(
          (p) =>
            p.id === currentUser.producerId ||
            p.id === currentUser.farmId ||
            p.id === currentUser.id ||
            p.id === `prod_${currentUser.id}`
        ) || {
          id: currentUser.producerId || currentUser.farmId || `prod_${currentUser.id}`,
          name: currentUser.name,
          farmName: currentUser.farmName || `Loja de ${currentUser.name}`,
          tagline: `Produtos e serviços locais em ${currentUser.neighborhood || 'Queimados'}`,
          bio: `Empreendedor(a) local em ${currentUser.neighborhood || 'Queimados'}.`,
          story: 'Edite os dados da sua loja na aba "Editar Perfil".',
          avatar: currentUser.avatar || '',
          avatarBgColor: currentUser.avatarBgColor || '#4E553D',
          coverImage: '',
          coverBgColor: currentUser.coverBgColor || '#1F6B38',
          galleryImages: [],
          location: {
            city: currentUser.city || 'Queimados',
            state: 'RJ',
            distanceKm: 1.0,
            neighborhood: currentUser.neighborhood || 'Queimados',
          },
          rating: 0,
          reviewCount: 0,
          certifications: [],
          phone: currentUser.phone || '',
          whatsapp: formatWhatsappWith55(currentUser.phone),
          establishedYear: new Date().getFullYear(),
          harvestDays: ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'],
          deliveryMethods: ['Retirada no Local'],
          specialty: 'Comércio Local',
          viewsCount: 0,
          category: 'outros',
        }
      : null;

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-stone-800 flex flex-col font-sans selection:bg-emerald-200">
      {/* 1. Header */}
      <AppHeader
        currentRoleOption={currentRoleOption}
        currentUser={currentUser}
        onLogout={handleLogout}
        onNavigateHome={() => setActiveScreen('landing')}
      />

      {/* 2. SubHeader Role Bar (Read-only profile indicator; switching requires logout) */}
      <SubHeaderRoleBar
        currentRoleOption={currentRoleOption}
        currentUser={currentUser}
        producerName={currentRoleOption === 'producer' ? loggedInProducer?.farmName : undefined}
        onSwitchAccount={handleSwitchAccount}
      />

      {/* 3. Main Dynamic Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {welcomeNotice && (
          <div className="mb-6 p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-between gap-3 text-xs sm:text-sm text-emerald-900 shadow-2xs">
            <span className="font-semibold">{welcomeNotice}</span>
            <button
              type="button"
              onClick={() => setWelcomeNotice('')}
              className="px-2.5 py-1 rounded-lg hover:bg-emerald-100 text-emerald-800 font-bold text-xs cursor-pointer shrink-0"
            >
              Fechar
            </button>
          </div>
        )}
        {/* VIEW A: CONSUMER VIEW */}
        {currentRoleOption === 'consumer' && (
          <ConsumerView
            currentUser={currentUser}
            currentAddress={currentAddress}
            onOpenAddressModal={() => setIsAddressModalOpen(true)}
            products={products}
            producers={producers}
            reviews={reviews}
            orders={orders}
            favorites={favorites}
            onToggleFavorite={handleToggleFavorite}
            onOpenProductDetail={setSelectedProductDetail}
            onOpenProducerProfile={(prod) => setSelectedProfileProducer(prod)}
            onReportProducer={(prod) => setReportingProducer(prod)}
            onUserUpdated={handleUpdateCurrentUser}
            onAccountDeleted={handleAccountDeleted}
            openProfileEditOnEntry={openProfileEditOnEntry}
            onConsumeOpenProfileEdit={() => setOpenProfileEditOnEntry(false)}
          />
        )}

        {/* VIEW B: SELLER VIEW */}
        {currentRoleOption === 'producer' && loggedInProducer && (
          <ProducerView
            currentProducer={loggedInProducer}
            products={products}
            orders={orders}
            chats={chats}
            currentUser={currentUser}
            onSaveProduct={handleSaveProduct}
            onDeleteProduct={handleDeleteProduct}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onSendMessage={handleSendMessage}
            onSaveProducer={handleSaveProducer}
            onUserUpdated={handleUpdateCurrentUser}
            onAccountDeleted={handleAccountDeleted}
            openProfileEditOnEntry={openProfileEditOnEntry}
            onConsumeOpenProfileEdit={() => setOpenProfileEditOnEntry(false)}
          />
        )}

        {/* VIEW D: ADMIN VIEW */}
        {currentRoleOption === 'admin' && (
          <AdminView
            currentUser={currentUser}
            users={users}
            producers={producers}
            products={products}
            seals={seals}
            reviews={reviews}
            reports={reports}
            appFeedbacks={appFeedbacks}
            problemReports={problemReports}
            categories={categories}
            onSaveUser={handleSaveUser}
            onDeleteUser={handleDeleteUser}
            onRefreshUsers={handleRefreshUsers}
            onDeleteProduct={handleDeleteProduct}
            onUpdateReportStatus={handleUpdateReportStatus}
            onUpdateAppFeedbackStatus={handleUpdateAppFeedbackStatus}
            onUpdateProblemReportStatus={handleUpdateProblemReportStatus}
            onOpenDiagnostics={() => setIsDiagnosticModalOpen(true)}
            onUserUpdated={handleUpdateCurrentUser}
            onAccountDeleted={handleAccountDeleted}
          />
        )}
      </main>

      {/* 4. Footer */}
      <AppFooter
        isAdmin={currentRoleOption === 'admin'}
        onOpenDiagnostics={
          currentRoleOption === 'admin' ? () => setIsDiagnosticModalOpen(true) : undefined
        }
        onReportProblem={() => setIsReportProblemOpen(true)}
      />

      {/* MODALS */}
      <AddressModal
        isOpen={isAddressModalOpen}
        onClose={() => setIsAddressModalOpen(false)}
        currentAddress={currentAddress}
        onSaveAddress={handleSaveAddress}
      />

      <ProductDetailModal
        product={selectedProductDetail}
        producer={selectedProductDetail ? producers.find((p) => p.id === selectedProductDetail.producerId) || null : null}
        currentUser={currentUser}
        onClose={() => setSelectedProductDetail(null)}
        onOpenProducerProfile={(prod) => setSelectedProfileProducer(prod)}
        onReportProducer={(prod) => setReportingProducer(prod)}
      />

      <EntrepreneurProfileModal
        isOpen={!!selectedProfileProducer}
        onClose={() => setSelectedProfileProducer(null)}
        producer={selectedProfileProducer}
        products={products}
        currentUser={currentUser}
        onSaveProducer={handleSaveProducer}
        onOpenProductDetail={setSelectedProductDetail}
        onReportProducer={(prod) => setReportingProducer(prod)}
      />

      <ReportSellerModal
        isOpen={!!reportingProducer}
        onClose={() => setReportingProducer(null)}
        producer={reportingProducer}
        currentUser={currentUser}
      />

      {currentRoleOption === 'admin' && (
        <SupabaseDiagnosticModal
          isOpen={isDiagnosticModalOpen}
          isAdmin={true}
          onClose={() => setIsDiagnosticModalOpen(false)}
        />
      )}

      {renderReportProblemModal()}
    </div>
  );
}
