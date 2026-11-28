export type UserRole = 'consumer' | 'producer' | 'admin';

export type ActiveRoleOption = 
  | 'consumer'
  | 'producer'
  | 'admin';

export type Category = 
  | 'todos'
  | 'produtos_agricolas'
  | 'gastronomia'
  | 'estetica_beleza'
  | 'vestuario'
  | 'artesanato'
  | 'outros';

export type Certification = 
  | 'organico'
  | 'familiar'
  | 'agroecologico'
  | 'sem_agrotoxico'
  | 'artesanal'
  | 'selo_verde';

export interface LocationInfo {
  city: string;
  state: string;
  distanceKm: number;
  neighborhood?: string;
  address?: string;
  lat?: number;
  lng?: number;
}

export interface Producer {
  id: string;
  name: string;
  farmName: string;
  tagline: string;
  bio: string;
  story: string;
  avatar: string;
  avatarBgColor?: string;
  coverImage: string;
  coverBgColor?: string;
  galleryImages?: string[];
  location: LocationInfo;
  rating: number;
  reviewCount: number;
  certifications: Certification[];
  phone: string;
  whatsapp: string;
  establishedYear: number;
  harvestDays: string[];
  deliveryMethods: string[];
  hectares?: number;
  specialty: string;
  viewsCount?: number;
  category?: Category;
}

export interface Product {
  id: string;
  producerId: string;
  producerName?: string;
  producerFarm?: string;
  producerDistanceKm?: number;
  title: string;
  description: string;
  price: number;
  unit: string; // 'kg', 'maço', 'dúzia', 'un', 'pote 300g', 'litro', '500g', 'serviço'
  itemType?: 'produto' | 'servico';
  category: string;
  customCategory?: string;
  images: string[];
  stock: number;
  harvestDate: string;
  organic: boolean;
  certifications: Certification[];
  nutritionHighlights?: string[];
  freshnessScore: number; // 1 to 10
  isSeasonal?: boolean;
  featured?: boolean;
  storageTips?: string;
  clicksCount?: number;
  ordersCount?: number;
  rating?: number;
  reviewCount?: number;
  createdAt?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface Order {
  id: string;
  createdAt: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerAddress: string;
  items: CartItem[];
  totalAmount: number;
  deliveryFee: number;
  deliveryType: 'delivery' | 'pickup';
  pickupLocation?: string;
  paymentMethod: 'pix' | 'card' | 'cash';
  paymentStatus: 'paid' | 'pending';
  status: 'recebido' | 'colhendo' | 'embalado' | 'em_transito' | 'entregue';
  trackingCode: string;
  harvestBatchNote: string;
  producerIds: string[];
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: 'consumer' | 'producer' | 'admin';
  recipientId: string;
  text: string;
  timestamp: string;
  productRef?: string;
}

export interface AppUser {
  id: string;
  name: string;
  email: string;
  password?: string;
  cpf?: string;
  role: 'consumer' | 'producer' | 'admin';
  city?: string;
  neighborhood?: string;
  phone: string;
  status?: 'ativo' | 'pendente' | 'bloqueado';
  createdAt: string;
  farmId?: string;
  farmName?: string;
  producerId?: string;
  avatar?: string;
  avatarBgColor?: string;
  coverBgColor?: string;
  verified?: boolean;
}

export interface SeasonalBasket {
  id: string;
  name: string;
  subtitle: string;
  badge: string;
  description: string;
  price: number;
  image: string;
  itemsIncluded: string[];
  serves: string;
  itemsCount: number;
  producerId?: string;
  producerName?: string;
  organic?: boolean;
}

export interface SealItem {
  id: string;
  title: string;
  badge: string;
  description: string;
  icon: string;
  color: string;
  activeCount: number;
}

export interface ReviewItem {
  id: string;
  authorName: string;
  authorAvatar?: string;
  producerId: string;
  producerName?: string;
  productId?: string;
  productTitle?: string;
  targetType?: 'store' | 'product';
  rating: number; // 1 to 5
  comment: string;
  photos?: string[];
  date: string;
  verifiedPurchase?: boolean;
  helpfulCount?: number;
}

export interface SellerReport {
  id: string;
  producerId: string;
  producerName: string;
  farmName: string;
  reporterName: string;
  reporterEmail?: string;
  reason: 'golpe_fraude' | 'produto_enganoso' | 'perfil_falso' | 'comportamento_suspeito' | 'outro';
  description: string;
  createdAt: string;
  status: 'pendente' | 'analisado' | 'resolvido';
}

export interface StoryComment {
  id: string;
  userName: string;
  userAvatar?: string;
  text: string;
  createdAt: string;
}

export interface ProducerStory {
  id: string;
  producerId: string;
  producerName: string;
  producerFarm: string;
  producerAvatar: string;
  videoUrl: string;
  thumbnailUrl?: string;
  title: string;
  caption: string;
  createdAt: string; // ISO String
  expiresAt: string; // ISO String (24 hours after createdAt)
  likesCount: number;
  likedByUsers?: string[];
  comments: StoryComment[];
  viewsCount?: number;
  tag?: string;
}

export interface CategoryDef {
  id: string;
  name: string;
  icon: string;
  count: number;
  color: string;
}

export interface AppFeedback {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userRole: 'consumer' | 'producer' | 'admin';
  userNeighborhood?: string;
  rating: number; // 1 to 5
  experience: string;
  comment?: string;
  suggestion?: string;
  createdAt: string;
  status: 'novo' | 'lido' | 'analisado';
}

export interface AppProblemReport {
  id: string;
  reporterId?: string;
  reporterName: string;
  reporterEmail?: string;
  reporterRole?: UserRole | 'visitante';
  category: 'erro_tecnico' | 'cadastro_login' | 'catalogo_produtos' | 'perfil_fotos' | 'outro';
  pageContext?: string;
  description: string;
  createdAt: string;
  status: 'novo' | 'em_analise' | 'resolvido';
}
