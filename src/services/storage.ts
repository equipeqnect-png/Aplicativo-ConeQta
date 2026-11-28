import { Producer, Product, Order, CartItem, AppUser, ChatMessage, SealItem, ReviewItem, CategoryDef, ProducerStory, StoryComment, SellerReport, AppFeedback, AppProblemReport } from '../types';
import { formatWhatsappWith55 } from '../utils/phone';
import { 
  INITIAL_PRODUCERS, 
  INITIAL_PRODUCTS, 
  INITIAL_ORDERS, 
  INITIAL_USERS, 
  INITIAL_SEALS, 
  INITIAL_CATEGORIES, 
  INITIAL_REVIEWS, 
  INITIAL_STORIES,
  INITIAL_CHATS 
} from '../data/mockData';

const PRODUCERS_KEY = 'coneqta_producers_v3';
const PRODUCTS_KEY = 'coneqta_products_v3';
const ORDERS_KEY = 'coneqta_orders_v3';
const CART_KEY = 'coneqta_cart_v3';
const USERS_KEY = 'coneqta_users_v3';
const SEALS_KEY = 'coneqta_seals_v3';
const CATEGORIES_KEY = 'coneqta_categories_v3';
const REVIEWS_KEY = 'coneqta_reviews_v3';
const REPORTS_KEY = 'coneqta_reports_v3';
const APP_FEEDBACKS_KEY = 'coneqta_app_feedbacks_v1';
const APP_PROBLEM_REPORTS_KEY = 'coneqta_app_problem_reports_v1';
const STORIES_KEY = 'coneqta_stories_v3';
const CHATS_KEY = 'coneqta_chats_v3';
const FAVORITES_KEY = 'coneqta_favorites_v3';
const CURRENT_USER_KEY = 'coneqta_current_user_v3';
const USER_ADDRESS_KEY = 'coneqta_user_address_v3';
const PURGE_DEMO_KEY = 'coneqta_purged_demo_v2';
const DELETED_USERS_KEY = 'coneqta_deleted_users_v1';

export interface UserAddressConfig {
  label: string;
  address: string;
  neighborhood: string;
  city: string;
}

export const DEFAULT_USER_ADDRESS: UserAddressConfig = {
  label: 'Centro de Queimados 🏙️',
  address: 'Rua Olímpia Silva, 210',
  neighborhood: 'Centro',
  city: 'Queimados, RJ',
};

export interface UserLocation {
  city: string;
  state: string;
  neighborhood: string;
  maxDistanceKm: number;
}

export const DEFAULT_USER_LOCATION: UserLocation = {
  city: 'Queimados',
  state: 'RJ',
  neighborhood: 'Centro',
  maxDistanceKm: 30,
};

export function buildProducerFromUser(user: AppUser): Producer {
  const producerId = user.producerId || user.farmId || `prod_${user.id}`;
  const cleanPhone = user.phone || '';
  const numericPhone = cleanPhone.replace(/\D/g, '');
  const neighborhood = user.neighborhood || 'Queimados';

  return {
    id: producerId,
    name: user.name,
    farmName: user.farmName || `Loja de ${user.name}`,
    tagline: `Produtos e serviços locais em ${neighborhood}`,
    bio: `Empreendedor(a) local de ${neighborhood}, Queimados.`,
    story: 'Bem-vindo ao meu espaço no ConeQta! Confira nossos produtos, serviços e avaliações.',
    avatar: user.avatar || '',
    avatarBgColor: user.avatarBgColor || '#4E553D',
    coverImage: '',
    coverBgColor: user.coverBgColor || '#1F6B38',
    galleryImages: [],
    location: {
      city: user.city || 'Queimados',
      state: 'RJ',
      distanceKm: 1.0,
      neighborhood,
      address: `${neighborhood}, Queimados - RJ`,
    },
    rating: 0,
    reviewCount: 0,
    certifications: [],
    phone: cleanPhone,
    whatsapp: formatWhatsappWith55(cleanPhone),
    establishedYear: new Date().getFullYear(),
    harvestDays: ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'],
    deliveryMethods: ['Retirada no Local'],
    specialty: 'Comércio Local',
    viewsCount: 0,
    category: 'outros',
  };
}

export function reconcileProducersWithUsers(producers: Producer[], users: AppUser[]): Producer[] {
  const fakeIds = new Set(['prod_vivian', 'prod_leo']);
  const byId = new Map<string, Producer>();

  for (const p of producers) {
    if (!p?.id || fakeIds.has(p.id)) continue;
    byId.set(p.id, p);
  }

  for (const u of users) {
    if (u.role !== 'producer') continue;
    const expectedId = u.producerId || u.farmId || `prod_${u.id}`;
    if (fakeIds.has(expectedId)) continue;
    if (!byId.has(expectedId) && !byId.has(u.id)) {
      byId.set(expectedId, buildProducerFromUser(u));
    }
  }

  return Array.from(byId.values());
}

export class StorageService {
  private static safeSetItem(key: string, value: string): boolean {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return false;
      localStorage.setItem(key, value);
      return true;
    } catch (err) {
      console.warn(`LocalStorage quota/write warning for "${key}":`, err);
      return false;
    }
  }

  private static purgeDemoMockDataOnce(): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      if (localStorage.getItem(PURGE_DEMO_KEY) === '1') return;

      const fakeProducerIds = new Set(['prod_vivian', 'prod_leo']);
      const fakeUserIds = new Set(['usr_vivian', 'usr_leo', 'usr_julia']);
      const fakeReviewIds = new Set(['rev_1', 'rev_2']);
      const fakeStoryIds = new Set(['story_vivian_1', 'story_leo_1']);
      const fakeCommentIds = new Set(['com_1', 'com_2']);

      // Remove fake producers
      const rawProducers = localStorage.getItem(PRODUCERS_KEY);
      if (rawProducers) {
        const parsed: Producer[] = JSON.parse(rawProducers);
        localStorage.setItem(
          PRODUCERS_KEY,
          JSON.stringify(parsed.filter((p) => !fakeProducerIds.has(p.id)))
        );
      }

      // Remove fake users
      const rawUsers = localStorage.getItem(USERS_KEY);
      if (rawUsers) {
        const parsed: AppUser[] = JSON.parse(rawUsers);
        localStorage.setItem(
          USERS_KEY,
          JSON.stringify(parsed.filter((u) => !fakeUserIds.has(u.id)))
        );
      }

      // Remove fake reviews
      const rawReviews = localStorage.getItem(REVIEWS_KEY);
      if (rawReviews) {
        const parsed: ReviewItem[] = JSON.parse(rawReviews);
        localStorage.setItem(
          REVIEWS_KEY,
          JSON.stringify(
            parsed.filter(
              (r) => !fakeReviewIds.has(r.id) && !fakeProducerIds.has(r.producerId)
            )
          )
        );
      }

      // Remove fake stories & comments
      const rawStories = localStorage.getItem(STORIES_KEY);
      if (rawStories) {
        const parsed: ProducerStory[] = JSON.parse(rawStories);
        const cleaned = parsed
          .filter((s) => !fakeStoryIds.has(s.id) && !fakeProducerIds.has(s.producerId))
          .map((s) => ({
            ...s,
            comments: (s.comments || []).filter((c) => !fakeCommentIds.has(c.id)),
          }));
        localStorage.setItem(STORIES_KEY, JSON.stringify(cleaned));
      }

      // Clear active session if it belongs to a deleted fake user
      const rawCurrentUser = localStorage.getItem(CURRENT_USER_KEY);
      if (rawCurrentUser) {
        const parsedUser: AppUser = JSON.parse(rawCurrentUser);
        if (fakeUserIds.has(parsedUser.id)) {
          localStorage.removeItem(CURRENT_USER_KEY);
        }
      }

      // Reset default address if it pointed to Sítio Vivian
      const rawAddress = localStorage.getItem(USER_ADDRESS_KEY);
      if (rawAddress) {
        const parsedAddr: UserAddressConfig = JSON.parse(rawAddress);
        if (parsedAddr.label?.includes('Sítio Vivian')) {
          localStorage.setItem(USER_ADDRESS_KEY, JSON.stringify(DEFAULT_USER_ADDRESS));
        }
      }

      localStorage.setItem(PURGE_DEMO_KEY, '1');
    } catch {
      // ignore storage errors
    }
  }

  static logout(): void {
    localStorage.removeItem(CURRENT_USER_KEY);
    window.dispatchEvent(new Event('coneqta_user_changed'));
  }

  static saveChatMessage(msg: ChatMessage): void {
    this.sendChatMessage(msg);
  }

  static getUserLocation(): UserLocation {
    return DEFAULT_USER_LOCATION;
  }

  static saveUserLocation(_loc: UserLocation): void {
    // no-op compatibility
  }
  // Producers
  static getProducers(): Producer[] {
    this.purgeDemoMockDataOnce();
    try {
      const data = localStorage.getItem(PRODUCERS_KEY);
      const parsed: Producer[] = data ? JSON.parse(data) : INITIAL_PRODUCERS;
      const usersRaw = localStorage.getItem(USERS_KEY);
      const users: AppUser[] = usersRaw ? JSON.parse(usersRaw) : [];
      const reconciled = reconcileProducersWithUsers(parsed, users);
      if (!data || reconciled.length !== parsed.length) {
        this.safeSetItem(PRODUCERS_KEY, JSON.stringify(reconciled));
      }
      return reconciled;
    } catch {
      return INITIAL_PRODUCERS;
    }
  }

  static setProducers(producers: Producer[]): void {
    const fakeIds = new Set(['prod_vivian', 'prod_leo']);
    const cleaned = producers.filter((p) => p?.id && !fakeIds.has(p.id));
    this.safeSetItem(PRODUCERS_KEY, JSON.stringify(cleaned));
    window.dispatchEvent(new Event('coneqta_storage_updated'));
  }

  static saveProducer(producer: Producer): void {
    const producers = this.getProducers();
    const index = producers.findIndex((p) => p.id === producer.id);
    if (index >= 0) {
      producers[index] = producer;
    } else {
      producers.unshift(producer);
    }
    this.safeSetItem(PRODUCERS_KEY, JSON.stringify(producers));
    window.dispatchEvent(new Event('coneqta_storage_updated'));

    // Asynchronous backend database persistence
    fetch(`/api/producers/${producer.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(producer),
    }).catch(err => console.warn('API sync warning:', err));
  }

  static deleteProducer(producerId: string): void {
    const producers = this.getProducers().filter((p) => p.id !== producerId);
    this.safeSetItem(PRODUCERS_KEY, JSON.stringify(producers));

    const products = this.getProducts().filter((p) => p.producerId !== producerId);
    this.safeSetItem(PRODUCTS_KEY, JSON.stringify(products));

    const stories = this.getStories(true).filter((s) => s.producerId !== producerId);
    this.safeSetItem(STORIES_KEY, JSON.stringify(stories));

    const reviews = this.getReviews().filter((r) => r.producerId !== producerId);
    this.safeSetItem(REVIEWS_KEY, JSON.stringify(reviews));

    window.dispatchEvent(new Event('coneqta_storage_updated'));
    window.dispatchEvent(new Event('coneqta_stories_updated'));
    window.dispatchEvent(new Event('coneqta_reviews_updated'));

    fetch(`/api/producers/${producerId}`, {
      method: 'DELETE',
    }).catch(err => console.warn('API delete producer warning:', err));
  }

  // Products
  static getProducts(): Product[] {
    try {
      const data = localStorage.getItem(PRODUCTS_KEY);
      if (!data) {
        this.safeSetItem(PRODUCTS_KEY, JSON.stringify(INITIAL_PRODUCTS));
        return INITIAL_PRODUCTS;
      }
      return JSON.parse(data);
    } catch {
      return INITIAL_PRODUCTS;
    }
  }

  static setProducts(products: Product[]): void {
    this.safeSetItem(PRODUCTS_KEY, JSON.stringify(products));
    window.dispatchEvent(new Event('coneqta_storage_updated'));
  }

  static saveProduct(product: Product): void {
    const products = this.getProducts();
    const index = products.findIndex((p) => p.id === product.id);
    if (index >= 0) {
      products[index] = product;
    } else {
      products.unshift(product);
    }
    this.safeSetItem(PRODUCTS_KEY, JSON.stringify(products));
    window.dispatchEvent(new Event('coneqta_storage_updated'));

    // Asynchronous backend database persistence
    fetch(index >= 0 ? `/api/products/${product.id}` : '/api/products', {
      method: index >= 0 ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(product),
    }).catch(err => console.warn('API sync warning:', err));
  }

  static deleteProduct(productId: string): void {
    const products = this.getProducts().filter((p) => p.id !== productId);
    this.safeSetItem(PRODUCTS_KEY, JSON.stringify(products));
    window.dispatchEvent(new Event('coneqta_storage_updated'));

    fetch(`/api/products/${productId}`, {
      method: 'DELETE',
    }).catch(err => console.warn('API sync warning:', err));
  }

  static incrementProductClick(productId: string): void {
    const products = this.getProducts();
    const product = products.find((p) => p.id === productId);
    if (product) {
      product.clicksCount = (product.clicksCount || 0) + 1;
      this.safeSetItem(PRODUCTS_KEY, JSON.stringify(products));
      window.dispatchEvent(new Event('coneqta_storage_updated'));
    }
  }

  // Orders
  static getOrders(): Order[] {
    try {
      const data = localStorage.getItem(ORDERS_KEY);
      if (!data) {
        localStorage.setItem(ORDERS_KEY, JSON.stringify(INITIAL_ORDERS));
        return INITIAL_ORDERS;
      }
      return JSON.parse(data);
    } catch {
      return INITIAL_ORDERS;
    }
  }

  static saveOrder(order: Order): void {
    const orders = this.getOrders();
    const index = orders.findIndex((o) => o.id === order.id);
    if (index >= 0) {
      orders[index] = order;
    } else {
      orders.unshift(order);
    }
    localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));

    // Update order counts for products
    const products = this.getProducts();
    order.items.forEach((item) => {
      const p = products.find((pr) => pr.id === item.product.id);
      if (p) {
        p.ordersCount = (p.ordersCount || 0) + item.quantity;
        p.stock = Math.max(0, p.stock - item.quantity);
      }
    });
    localStorage.setItem(PRODUCTS_KEY, JSON.stringify(products));

    window.dispatchEvent(new Event('coneqta_storage_updated'));
  }

  static updateOrderStatus(orderId: string, status: Order['status']): void {
    const orders = this.getOrders();
    const order = orders.find((o) => o.id === orderId);
    if (order) {
      order.status = status;
      localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
      window.dispatchEvent(new Event('coneqta_storage_updated'));
    }
  }

  // Cart
  static getCart(): CartItem[] {
    try {
      const data = localStorage.getItem(CART_KEY);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  static saveCart(cart: CartItem[]): void {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    window.dispatchEvent(new Event('coneqta_cart_updated'));
  }

  static clearCart(): void {
    localStorage.removeItem(CART_KEY);
    window.dispatchEvent(new Event('coneqta_cart_updated'));
  }

  // Users
  static getDeletedUserIds(): Set<string> {
    try {
      const raw = localStorage.getItem(DELETED_USERS_KEY);
      return new Set(raw ? JSON.parse(raw) : []);
    } catch {
      return new Set();
    }
  }

  static getUsers(): AppUser[] {
    this.purgeDemoMockDataOnce();
    const deletedIds = this.getDeletedUserIds();
    try {
      const data = localStorage.getItem(USERS_KEY);
      if (!data) {
        const initial = INITIAL_USERS.filter(u => !deletedIds.has(u.id));
        localStorage.setItem(USERS_KEY, JSON.stringify(initial));
        return initial;
      }
      const existing: AppUser[] = JSON.parse(data);
      let updated = false;
      for (const defUser of INITIAL_USERS) {
        if (!deletedIds.has(defUser.id) && !existing.some(u => u.id === defUser.id)) {
          existing.push(defUser);
          updated = true;
        }
      }
      if (updated) {
        localStorage.setItem(USERS_KEY, JSON.stringify(existing));
      }
      return existing;
    } catch {
      return INITIAL_USERS.filter(u => !deletedIds.has(u.id));
    }
  }

  static mergeSyncedUsers(remoteUsers: AppUser[]): AppUser[] {
    const fakeIds = new Set(['usr_vivian', 'usr_leo', 'usr_julia']);
    const deletedIds = this.getDeletedUserIds();
    const localUsers = this.getUsers();
    const byKey = new Map<string, AppUser>();

    for (const u of localUsers) {
      if (!u?.id || fakeIds.has(u.id) || deletedIds.has(u.id)) continue;
      byKey.set(u.id, u);
    }

    for (const r of remoteUsers) {
      if (!r?.id || fakeIds.has(r.id) || deletedIds.has(r.id)) continue;
      const existingById = byKey.get(r.id);
      const existingByEmail = !existingById && r.email
        ? Array.from(byKey.values()).find(
            (u) => (u.email || '').toLowerCase() === r.email.toLowerCase()
          )
        : undefined;
      const existing = existingById || existingByEmail;

      if (existing) {
        byKey.set(existing.id, {
          ...existing,
          ...r,
          name: r.name || existing.name,
          email: r.email || existing.email,
          phone: r.phone || existing.phone,
          neighborhood: r.neighborhood || existing.neighborhood,
          role: r.role || existing.role,
          status: r.status || existing.status,
          avatar: r.avatar !== undefined ? r.avatar : existing.avatar,
          avatarBgColor: r.avatarBgColor || existing.avatarBgColor,
          coverBgColor: r.coverBgColor || existing.coverBgColor,
          farmName: r.farmName || existing.farmName,
          producerId: r.producerId || existing.producerId,
          farmId: r.farmId || existing.farmId,
          password: existing.password || r.password,
        });
      } else {
        byKey.set(r.id, r);
      }
    }

    const merged = Array.from(byKey.values());
    this.safeSetItem(USERS_KEY, JSON.stringify(merged));
    return merged;
  }

  static saveUser(user: AppUser): void {
    // If re-registering/saving, ensure ID is not marked deleted
    const deletedIds = this.getDeletedUserIds();
    if (deletedIds.has(user.id)) {
      deletedIds.delete(user.id);
      this.safeSetItem(DELETED_USERS_KEY, JSON.stringify(Array.from(deletedIds)));
    }

    const cleanEmail = (user.email || '').trim().toLowerCase();
    const users = this.getUsers().filter((u) => {
      if (u.id === user.id) return true;
      // Avoid stale duplicate user with same email after delete + re-register
      if (cleanEmail && (u.email || '').trim().toLowerCase() === cleanEmail) return false;
      return true;
    });
    const idx = users.findIndex(u => u.id === user.id);
    if (idx >= 0) {
      users[idx] = user;
    } else {
      users.unshift(user);
    }
    this.safeSetItem(USERS_KEY, JSON.stringify(users));
    window.dispatchEvent(new Event('coneqta_storage_updated'));

    const { password: _pw, ...safeUserPayload } = user;
    fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(safeUserPayload),
    }).catch(err => console.warn('API users sync warning:', err));
  }

  static deleteUser(userId: string, fallbackUser?: AppUser): void {
    void this.deleteUserAsync(userId, fallbackUser);
  }

  static async deleteUserAsync(userId: string, fallbackUser?: AppUser): Promise<void> {
    const users = this.getUsers();
    const localTarget = users.find(u => u.id === userId);
    const targetUser = localTarget || fallbackUser;
    const targetEmail = (targetUser?.email || '').trim().toLowerCase();

    const remainingUsers = users.filter(u => {
      if (u.id === userId) return false;
      if (targetEmail && (u.email || '').trim().toLowerCase() === targetEmail) return false;
      return true;
    });

    // Record deletion before clearing producer so reconcileProducersWithUsers does not re-create it
    const deletedIds = this.getDeletedUserIds();
    deletedIds.add(userId);
    if (localTarget && localTarget.id !== userId) deletedIds.add(localTarget.id);
    this.safeSetItem(DELETED_USERS_KEY, JSON.stringify(Array.from(deletedIds)));
    this.safeSetItem(USERS_KEY, JSON.stringify(remainingUsers));

    const producerIdsToRemove = new Set<string>();
    if (targetUser && targetUser.role === 'producer') {
      producerIdsToRemove.add(targetUser.producerId || targetUser.farmId || `prod_${targetUser.id}`);
      producerIdsToRemove.add(`prod_${userId}`);
      producerIdsToRemove.add(userId);
    }
    producerIdsToRemove.forEach((pid) => {
      this.deleteProducer(pid);
    });

    const active = this.getCurrentUser();
    if (active && (active.id === userId || (targetEmail && (active.email || '').toLowerCase() === targetEmail))) {
      this.logout();
    }

    window.dispatchEvent(new Event('coneqta_storage_updated'));

    const params = new URLSearchParams();
    if (targetEmail) params.set('email', targetEmail);
    if (targetUser?.producerId || targetUser?.farmId) {
      params.set('producerId', targetUser.producerId || targetUser.farmId || '');
    }
    const queryStr = params.toString() ? `?${params.toString()}` : '';

    try {
      await fetch(`/api/users/${encodeURIComponent(userId)}${queryStr}`, {
        method: 'DELETE',
      });
    } catch (err) {
      console.warn('API delete user warning:', err);
    }
  }

  // Seals
  static getSeals(): SealItem[] {
    try {
      const data = localStorage.getItem(SEALS_KEY);
      if (!data) {
        localStorage.setItem(SEALS_KEY, JSON.stringify(INITIAL_SEALS));
        return INITIAL_SEALS;
      }
      return JSON.parse(data);
    } catch {
      return INITIAL_SEALS;
    }
  }

  // Categories
  static getCategories(): CategoryDef[] {
    try {
      const data = localStorage.getItem(CATEGORIES_KEY);
      if (!data) {
        localStorage.setItem(CATEGORIES_KEY, JSON.stringify(INITIAL_CATEGORIES));
        return INITIAL_CATEGORIES;
      }
      return JSON.parse(data);
    } catch {
      return INITIAL_CATEGORIES;
    }
  }

  // Reviews
  static getReviews(): ReviewItem[] {
    this.purgeDemoMockDataOnce();
    try {
      const data = localStorage.getItem(REVIEWS_KEY);
      if (!data) {
        localStorage.setItem(REVIEWS_KEY, JSON.stringify(INITIAL_REVIEWS));
        return INITIAL_REVIEWS;
      }
      return JSON.parse(data);
    } catch {
      return INITIAL_REVIEWS;
    }
  }

  static getReviewsForProducer(producerId: string): ReviewItem[] {
    return this.getReviews().filter(r => r.producerId === producerId);
  }

  static getReviewsForProduct(productId: string): ReviewItem[] {
    return this.getReviews().filter(r => r.productId === productId);
  }

  static addReview(review: ReviewItem): void {
    const reviews = this.getReviews();
    reviews.unshift(review);
    localStorage.setItem(REVIEWS_KEY, JSON.stringify(reviews));

    // Update product rating and review count if review targets a product
    if (review.productId) {
      const productReviews = reviews.filter(r => r.productId === review.productId);
      if (productReviews.length > 0) {
        const avgProdRating = productReviews.reduce((acc, curr) => acc + curr.rating, 0) / productReviews.length;
        const products = this.getProducts();
        const prodIdx = products.findIndex(p => p.id === review.productId);
        if (prodIdx >= 0) {
          products[prodIdx].rating = Number(avgProdRating.toFixed(1));
          products[prodIdx].reviewCount = productReviews.length;
          localStorage.setItem(PRODUCTS_KEY, JSON.stringify(products));
        }
      }
    }

    // Update producer rating and review count
    const producerReviews = reviews.filter(r => r.producerId === review.producerId);
    if (producerReviews.length > 0) {
      const avgRating = producerReviews.reduce((acc, curr) => acc + curr.rating, 0) / producerReviews.length;
      const producers = this.getProducers();
      const pIdx = producers.findIndex(p => p.id === review.producerId);
      if (pIdx >= 0) {
        producers[pIdx].rating = Number(avgRating.toFixed(1));
        producers[pIdx].reviewCount = producerReviews.length;
        localStorage.setItem(PRODUCERS_KEY, JSON.stringify(producers));
      }
    }

    window.dispatchEvent(new Event('coneqta_storage_updated'));
    window.dispatchEvent(new Event('coneqta_reviews_updated'));

    fetch(`/api/producers/${review.producerId}/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(review)
    }).catch(err => console.warn('API reviews sync warning:', err));
  }

  // Seller Reports (Denúncias de golpe ou atividades suspeitas)
  static getSellerReports(): SellerReport[] {
    try {
      const data = localStorage.getItem(REPORTS_KEY);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  static addSellerReport(report: SellerReport): void {
    const reports = this.getSellerReports();
    reports.unshift(report);
    localStorage.setItem(REPORTS_KEY, JSON.stringify(reports));
    window.dispatchEvent(new Event('coneqta_storage_updated'));
    window.dispatchEvent(new Event('coneqta_reports_updated'));
  }

  static updateSellerReportStatus(reportId: string, status: SellerReport['status']): void {
    const reports = this.getSellerReports();
    const report = reports.find(r => r.id === reportId);
    if (report) {
      report.status = status;
      localStorage.setItem(REPORTS_KEY, JSON.stringify(reports));
      window.dispatchEvent(new Event('coneqta_storage_updated'));
      window.dispatchEvent(new Event('coneqta_reports_updated'));
    }
  }

  // Private App Feedbacks (Visible strictly to Administrator)
  static getAppFeedbacks(): AppFeedback[] {
    try {
      const data = localStorage.getItem(APP_FEEDBACKS_KEY);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  static addAppFeedback(feedback: AppFeedback): void {
    const feedbacks = this.getAppFeedbacks();
    feedbacks.unshift(feedback);
    localStorage.setItem(APP_FEEDBACKS_KEY, JSON.stringify(feedbacks));
    window.dispatchEvent(new Event('coneqta_storage_updated'));
    window.dispatchEvent(new Event('coneqta_app_feedbacks_updated'));
  }

  static updateAppFeedbackStatus(feedbackId: string, status: AppFeedback['status']): void {
    const feedbacks = this.getAppFeedbacks();
    const item = feedbacks.find(f => f.id === feedbackId);
    if (item) {
      item.status = status;
      localStorage.setItem(APP_FEEDBACKS_KEY, JSON.stringify(feedbacks));
      window.dispatchEvent(new Event('coneqta_storage_updated'));
      window.dispatchEvent(new Event('coneqta_app_feedbacks_updated'));
    }
  }

  // App Problem Reports (Visible strictly to Administrator)
  static getAppProblemReports(): AppProblemReport[] {
    try {
      const data = localStorage.getItem(APP_PROBLEM_REPORTS_KEY);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  static addAppProblemReport(report: AppProblemReport): void {
    const list = this.getAppProblemReports();
    list.unshift(report);
    localStorage.setItem(APP_PROBLEM_REPORTS_KEY, JSON.stringify(list));
    window.dispatchEvent(new Event('coneqta_storage_updated'));
    window.dispatchEvent(new Event('coneqta_problem_reports_updated'));
  }

  static updateAppProblemReportStatus(reportId: string, status: AppProblemReport['status']): void {
    const list = this.getAppProblemReports();
    const item = list.find(r => r.id === reportId);
    if (item) {
      item.status = status;
      localStorage.setItem(APP_PROBLEM_REPORTS_KEY, JSON.stringify(list));
      window.dispatchEvent(new Event('coneqta_storage_updated'));
      window.dispatchEvent(new Event('coneqta_problem_reports_updated'));
    }
  }

  // Stories / Vídeos Curtos (24 Horas)
  static getStories(includeExpired = false): ProducerStory[] {
    this.purgeDemoMockDataOnce();
    try {
      const data = localStorage.getItem(STORIES_KEY);
      let list: ProducerStory[] = [];
      if (!data) {
        localStorage.setItem(STORIES_KEY, JSON.stringify(INITIAL_STORIES));
        list = INITIAL_STORIES;
      } else {
        list = JSON.parse(data);
      }
      
      // Filter out stories older than 24 hours unless includeExpired is requested
      if (!includeExpired) {
        const now = Date.now();
        list = list.filter(story => {
          const expTime = new Date(story.expiresAt).getTime();
          return expTime > now;
        });
      }
      return list;
    } catch {
      return INITIAL_STORIES;
    }
  }

  static getStoriesForProducer(producerId: string): ProducerStory[] {
    return this.getStories().filter(s => s.producerId === producerId);
  }

  static saveStory(story: ProducerStory): void {
    const all = this.getStories(true);
    const idx = all.findIndex(s => s.id === story.id);
    if (idx >= 0) {
      all[idx] = story;
    } else {
      all.unshift(story);
    }
    localStorage.setItem(STORIES_KEY, JSON.stringify(all));
    window.dispatchEvent(new Event('coneqta_stories_updated'));

    fetch('/api/stories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(story)
    }).catch(err => console.warn('API stories sync warning:', err));
  }

  static deleteStory(storyId: string): void {
    const all = this.getStories(true).filter(s => s.id !== storyId);
    localStorage.setItem(STORIES_KEY, JSON.stringify(all));
    window.dispatchEvent(new Event('coneqta_stories_updated'));

    fetch(`/api/stories/${storyId}`, {
      method: 'DELETE'
    }).catch(err => console.warn('API stories delete warning:', err));
  }

  static likeStory(storyId: string, userId: string): { liked: boolean; count: number } {
    const all = this.getStories(true);
    const story = all.find(s => s.id === storyId);
    if (!story) return { liked: false, count: 0 };

    story.likedByUsers = story.likedByUsers || [];
    const uIdx = story.likedByUsers.indexOf(userId);
    let liked = false;
    if (uIdx >= 0) {
      story.likedByUsers.splice(uIdx, 1);
      story.likesCount = Math.max(0, (story.likesCount || 1) - 1);
      liked = false;
    } else {
      story.likedByUsers.push(userId);
      story.likesCount = (story.likesCount || 0) + 1;
      liked = true;
    }

    localStorage.setItem(STORIES_KEY, JSON.stringify(all));
    window.dispatchEvent(new Event('coneqta_stories_updated'));

    fetch(`/api/stories/${storyId}/like`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, liked })
    }).catch(err => console.warn('API like warning:', err));

    return { liked, count: story.likesCount };
  }

  static addStoryComment(storyId: string, comment: StoryComment): void {
    const all = this.getStories(true);
    const story = all.find(s => s.id === storyId);
    if (!story) return;

    story.comments = story.comments || [];
    story.comments.push(comment);

    localStorage.setItem(STORIES_KEY, JSON.stringify(all));
    window.dispatchEvent(new Event('coneqta_stories_updated'));

    fetch(`/api/stories/${storyId}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(comment)
    }).catch(err => console.warn('API comment warning:', err));
  }

  // Chats
  static getChats(): ChatMessage[] {
    try {
      const data = localStorage.getItem(CHATS_KEY);
      if (!data) {
        localStorage.setItem(CHATS_KEY, JSON.stringify(INITIAL_CHATS));
        return INITIAL_CHATS;
      }
      return JSON.parse(data);
    } catch {
      return INITIAL_CHATS;
    }
  }

  static sendChatMessage(msg: ChatMessage): void {
    const chats = this.getChats();
    chats.push(msg);
    localStorage.setItem(CHATS_KEY, JSON.stringify(chats));
    window.dispatchEvent(new Event('coneqta_storage_updated'));
  }

  // Favorites
  static getFavorites(): string[] {
    try {
      const data = localStorage.getItem(FAVORITES_KEY);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  static toggleFavorite(productId: string): string[] {
    const favs = this.getFavorites();
    const idx = favs.indexOf(productId);
    if (idx >= 0) {
      favs.splice(idx, 1);
    } else {
      favs.push(productId);
    }
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favs));
    window.dispatchEvent(new Event('coneqta_favs_updated'));
    return favs;
  }

  // User Address
  static getUserAddress(): UserAddressConfig {
    try {
      const data = localStorage.getItem(USER_ADDRESS_KEY);
      return data ? JSON.parse(data) : DEFAULT_USER_ADDRESS;
    } catch {
      return DEFAULT_USER_ADDRESS;
    }
  }

  static saveUserAddress(address: UserAddressConfig): void {
    localStorage.setItem(USER_ADDRESS_KEY, JSON.stringify(address));
    window.dispatchEvent(new Event('coneqta_address_updated'));
  }

  // Current session user
  static getCurrentUser(): AppUser | null {
    this.purgeDemoMockDataOnce();
    try {
      const data = localStorage.getItem(CURRENT_USER_KEY);
      if (data) return JSON.parse(data);
      return null;
    } catch {
      return null;
    }
  }

  static setCurrentUser(user: AppUser): void {
    this.safeSetItem(CURRENT_USER_KEY, JSON.stringify(user));
    window.dispatchEvent(new Event('coneqta_user_changed'));
  }
}
