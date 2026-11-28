import React, { useState, useEffect, useRef } from 'react';
import { 
  TrendingUp, 
  Package, 
  MessageSquare, 
  Settings, 
  Star, 
  MapPin, 
  Calendar, 
  Plus, 
  Edit3, 
  Trash2, 
  CheckCircle, 
  Clock, 
  Truck, 
  User, 
  Send,
  Leaf,
  Video,
  Play,
  Heart,
  MessageCircle,
  Film,
  Upload,
  Image as ImageIcon,
  Camera,
  Check,
  Save,
  Award,
  ExternalLink,
  Sparkles,
  Phone,
  Store,
  X,
  AlertCircle,
  CheckCircle2,
  MessageSquarePlus,
  UserCog
} from 'lucide-react';
import { Producer, Product, Order, ChatMessage, AppUser, ProducerStory, Category, Certification } from '../types';
import { ProductFormModal } from './ProductFormModal';
import { StorageService } from '../services/storage';
import { authService, productsService } from '../services/supabaseClient';
import { formatWhatsappWith55 } from '../utils/phone';
import { compressImageFile } from '../utils/image';
import { StoryPostModal } from './StoryPostModal';
import { StoryViewerModal } from './StoryViewerModal';
import { EntrepreneurProfileModal } from './EntrepreneurProfileModal';
import { AppFeedbackTab } from './AppFeedbackTab';
import { AccountSettingsTab } from './AccountSettingsTab';
import { AvatarDisplay, CoverDisplay, ColorPalettePicker } from './ProfileMedia';

interface ProducerViewProps {
  currentProducer: Producer;
  products: Product[];
  orders: Order[];
  chats: ChatMessage[];
  currentUser: AppUser;
  onSaveProduct: (product: Product) => void;
  onDeleteProduct: (productId: string) => void;
  onUpdateOrderStatus: (orderId: string, status: Order['status']) => void;
  onSendMessage: (msg: ChatMessage) => void;
  onSaveProducer: (producer: Producer) => void;
  onUserUpdated?: (user: AppUser) => void;
  onAccountDeleted?: () => void;
  openProfileEditOnEntry?: boolean;
  onConsumeOpenProfileEdit?: () => void;
}

export const ProducerView: React.FC<ProducerViewProps> = ({
  currentProducer,
  products,
  orders,
  chats,
  currentUser,
  onSaveProduct,
  onDeleteProduct,
  onUpdateOrderStatus,
  onSendMessage,
  onSaveProducer,
  onUserUpdated,
  onAccountDeleted,
  openProfileEditOnEntry = false,
  onConsumeOpenProfileEdit,
}) => {
  // Tabs: Catálogo, Stories, Conversas, Propriedade, Avaliar Aplicativo, Configurações da Conta
  const [activeTab, setActiveTab] = useState<'catalogo' | 'stories' | 'conversas' | 'propriedade' | 'feedback' | 'conta'>(
    openProfileEditOnEntry ? 'propriedade' : 'catalogo'
  );

  // Stories state
  const [producerStories, setProducerStories] = useState<ProducerStory[]>([]);
  const [selectedStoryIndex, setSelectedStoryIndex] = useState<number | null>(null);
  const [isPostStoryOpen, setIsPostStoryOpen] = useState(false);

  // Modals
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isPreviewProfileOpen, setIsPreviewProfileOpen] = useState(false);
  const [savedProducerPreview, setSavedProducerPreview] = useState<Producer | null>(null);
  const [profileModalSuccessMsg, setProfileModalSuccessMsg] = useState('');

  // Chat message input
  const [replyText, setReplyText] = useState('');

  // ============================================================================
  // FORM STATE PARA EDIÇÃO DA PROPRIEDADE, PERFIL, CONTATOS E FOTOS
  // ============================================================================
  const [farmName, setFarmName] = useState(currentProducer.farmName);
  const [producerName, setProducerName] = useState(currentProducer.name);
  const [tagline, setTagline] = useState(currentProducer.tagline || '');
  const [bio, setBio] = useState(currentProducer.bio || '');
  const [story, setStory] = useState(currentProducer.story || '');
  const [specialty, setSpecialty] = useState(currentProducer.specialty || '');
  const [category, setCategory] = useState<Category>(currentProducer.category || 'produtos_agricolas');
  const [phone, setPhone] = useState(currentProducer.phone || '');
  const [whatsapp, setWhatsapp] = useState(
    formatWhatsappWith55(currentProducer.whatsapp || currentProducer.phone || '')
  );
  const [address, setAddress] = useState(currentProducer.location.address || '');
  const [neighborhood, setNeighborhood] = useState(currentProducer.location.neighborhood || 'Zona Rural');
  const [city, setCity] = useState(currentProducer.location.city || 'Queimados');
  const [state, setState] = useState(currentProducer.location.state || 'RJ');
  const [establishedYear, setEstablishedYear] = useState<number>(currentProducer.establishedYear || 2020);
  const [avatar, setAvatar] = useState(currentProducer.avatar || '');
  const [avatarBgColor, setAvatarBgColor] = useState(currentProducer.avatarBgColor || currentUser?.avatarBgColor || '#4E553D');
  const [coverImage, setCoverImage] = useState(currentProducer.coverImage || '');
  const [coverBgColor, setCoverBgColor] = useState(currentProducer.coverBgColor || currentUser?.coverBgColor || '#1F6B38');
  const [galleryImages, setGalleryImages] = useState<string[]>(
    (currentProducer.galleryImages || []).filter(Boolean)
  );
  const [harvestDays, setHarvestDays] = useState<string[]>(currentProducer.harvestDays || ['Segunda', 'Quarta', 'Sexta']);
  const [deliveryMethods, setDeliveryMethods] = useState<string[]>(
    currentProducer.deliveryMethods || ['Entrega Local em Queimados', 'Retirada no Sítio']
  );
  const [certifications, setCertifications] = useState<Certification[]>(currentProducer.certifications || ['familiar']);

  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');
  const [saveErrorMsg, setSaveErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Catalog feedback & explicit save state
  const [catalogSuccessMsg, setCatalogSuccessMsg] = useState('');
  const [isSavingCatalog, setIsSavingCatalog] = useState(false);
  const [recentlyAddedProductId, setRecentlyAddedProductId] = useState<string | null>(null);
  const catalogMsgTimerRef = useRef<number | null>(null);

  // Hidden file input refs
  const avatarFileInputRef = useRef<HTMLInputElement>(null);
  const coverFileInputRef = useRef<HTMLInputElement>(null);
  const galleryFileInputRef = useRef<HTMLInputElement>(null);

  // Synchronize form when currentProducer changes
  useEffect(() => {
    setFarmName(currentProducer.farmName);
    setProducerName(currentProducer.name);
    setTagline(currentProducer.tagline || '');
    setBio(currentProducer.bio || '');
    setStory(currentProducer.story || '');
    setSpecialty(currentProducer.specialty || '');
    setCategory(currentProducer.category || 'produtos_agricolas');
    setPhone(currentProducer.phone || '');
    setWhatsapp(formatWhatsappWith55(currentProducer.whatsapp || currentProducer.phone || ''));
    setAddress(currentProducer.location.address || '');
    setNeighborhood(currentProducer.location.neighborhood || 'Zona Rural');
    setCity(currentProducer.location.city || 'Queimados');
    setState(currentProducer.location.state || 'RJ');
    setEstablishedYear(currentProducer.establishedYear || 2020);
    setAvatar(currentProducer.avatar || '');
    setAvatarBgColor(currentProducer.avatarBgColor || currentUser?.avatarBgColor || '#4E553D');
    setCoverImage(currentProducer.coverImage || '');
    setCoverBgColor(currentProducer.coverBgColor || currentUser?.coverBgColor || '#1F6B38');
    setGalleryImages((currentProducer.galleryImages || []).filter(Boolean));
    setHarvestDays(currentProducer.harvestDays || ['Segunda', 'Quarta', 'Sexta']);
    setDeliveryMethods(currentProducer.deliveryMethods || ['Entrega Local em Queimados', 'Retirada no Sítio']);
    setCertifications(currentProducer.certifications || ['familiar']);
  }, [currentProducer]);

  useEffect(() => {
    if (openProfileEditOnEntry) {
      setActiveTab('propriedade');
      onConsumeOpenProfileEdit?.();
    }
  }, [openProfileEditOnEntry, onConsumeOpenProfileEdit]);

  const loadStories = () => {
    setProducerStories(StorageService.getStoriesForProducer(currentProducer.id));
  };

  useEffect(() => {
    loadStories();
    const handleUpdate = () => loadStories();
    window.addEventListener('coneqta_stories_updated', handleUpdate);
    return () => {
      window.removeEventListener('coneqta_stories_updated', handleUpdate);
    };
  }, [currentProducer.id]);

  // File Upload Handlers (comprime e converte imagens locais para salvar sem estourar cota)
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, target: 'avatar' | 'cover' | 'gallery') => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 15 * 1024 * 1024) {
      setSaveErrorMsg('A imagem selecionada é muito grande. Escolha uma foto de até 15MB.');
      e.target.value = '';
      return;
    }

    setSaveErrorMsg('');
    try {
      const options =
        target === 'avatar'
          ? { maxWidth: 512, maxHeight: 512, quality: 0.8 }
          : target === 'cover'
          ? { maxWidth: 1280, maxHeight: 720, quality: 0.78 }
          : { maxWidth: 1024, maxHeight: 1024, quality: 0.78 };

      const compressed = await compressImageFile(file, options);
      if (target === 'avatar') {
        setAvatar(compressed);
      } else if (target === 'cover') {
        setCoverImage(compressed);
      } else if (target === 'gallery') {
        setGalleryImages(prev => [...prev, compressed]);
      }
    } catch {
      setSaveErrorMsg('Não foi possível processar a imagem selecionada. Tente outra foto.');
    } finally {
      e.target.value = '';
    }
  };

  // Days of week
  const weekDays = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];

  // Save Producer Handler
  const handleSaveProperty = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSaveErrorMsg('');
    setSaveSuccessMsg('');

    const cleanProducerName = producerName.trim();
    const cleanFarmName = farmName.trim();
    const cleanNeighborhood = neighborhood.trim() || currentProducer.location.neighborhood || 'Queimados';
    const cleanAddress = address.trim() || `${cleanNeighborhood}, Queimados - RJ`;
    const cleanPhone = phone.trim() || currentProducer.phone || currentUser?.phone || '';
    const cleanWhatsapp = formatWhatsappWith55(whatsapp.trim() || cleanPhone);

    if (!cleanProducerName) {
      setSaveErrorMsg('Informe o nome do vendedor / responsável antes de salvar.');
      return;
    }
    if (!cleanFarmName) {
      setSaveErrorMsg('Informe o nome da sua loja, sítio ou propriedade antes de salvar.');
      return;
    }

    setIsSaving(true);

    const updated: Producer = {
      ...currentProducer,
      name: cleanProducerName,
      farmName: cleanFarmName,
      tagline: tagline.trim(),
      bio: bio.trim(),
      story: story.trim(),
      specialty: specialty.trim(),
      category,
      phone: cleanPhone,
      whatsapp: cleanWhatsapp,
      avatar: avatar.trim(),
      avatarBgColor,
      coverImage: coverImage.trim(),
      coverBgColor,
      galleryImages: galleryImages.filter(Boolean),
      establishedYear: Number(establishedYear) || currentProducer.establishedYear,
      harvestDays,
      deliveryMethods,
      certifications,
      location: {
        ...currentProducer.location,
        address: cleanAddress,
        neighborhood: cleanNeighborhood,
        city: city.trim() || 'Queimados',
        state: state.trim() || 'RJ',
      }
    };

    try {
      await Promise.resolve(onSaveProducer(updated));

      // Sync seller/store name changes into this seller's catalog items
      const sellerProducts = products.filter((p) => p.producerId === updated.id);
      for (const item of sellerProducts) {
        if (item.producerName !== updated.name || item.producerFarm !== updated.farmName) {
          const syncedProduct: Product = {
            ...item,
            producerName: updated.name,
            producerFarm: updated.farmName,
          };
          StorageService.saveProduct(syncedProduct);
          await productsService.create(syncedProduct).catch(() => {});
        }
      }

      // Synchronize current logged-in user profile if linked
      if (currentUser) {
        const updatedUser: AppUser = {
          ...currentUser,
          name: cleanProducerName || currentUser.name,
          phone: cleanPhone || currentUser.phone,
          farmName: cleanFarmName || currentUser.farmName,
          city: city.trim() || currentUser.city,
          neighborhood: cleanNeighborhood || currentUser.neighborhood,
          avatar: avatar.trim(),
          avatarBgColor,
          coverBgColor,
        };
        await authService.updateUserProfile(updatedUser);
        StorageService.setCurrentUser(updatedUser);
        onUserUpdated?.(updatedUser);
      }

      setSavedProducerPreview(updated);
      setSaveSuccessMsg('Perfil atualizado com sucesso!');
      setProfileModalSuccessMsg('Perfil atualizado com sucesso!');
      setIsPreviewProfileOpen(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setTimeout(() => {
        setSaveSuccessMsg('');
      }, 6000);
    } catch {
      setSaveErrorMsg('Não foi possível salvar as alterações do perfil. Tente novamente.');
    } finally {
      setIsSaving(false);
    }
  };

  // Filter orders relevant to this producer
  const producerOrders = orders.filter(
    o => o.producerIds.includes(currentProducer.id) || o.items.some(i => i.product.producerId === currentProducer.id)
  );

  // Filter products of this producer
  const producerProducts = products.filter(p => p.producerId === currentProducer.id);

  const showCatalogBanner = (message: string) => {
    setCatalogSuccessMsg(message);
    if (catalogMsgTimerRef.current) {
      window.clearTimeout(catalogMsgTimerRef.current);
    }
    catalogMsgTimerRef.current = window.setTimeout(() => {
      setCatalogSuccessMsg('');
    }, 6000);
  };

  const handleCatalogProductSave = (savedProduct: Product) => {
    const isNew = !editingProduct && !producerProducts.some((p) => p.id === savedProduct.id);
    onSaveProduct(savedProduct);
    setActiveTab('catalogo');
    setIsProductModalOpen(false);
    setEditingProduct(null);
    setRecentlyAddedProductId(savedProduct.id);
    showCatalogBanner(
      isNew
        ? 'Produto adicionado com sucesso!'
        : 'Alterações do produto salvas com sucesso!'
    );
  };

  const handleSaveCatalogChanges = async () => {
    setIsSavingCatalog(true);
    try {
      await Promise.resolve(onSaveProducer(currentProducer));
      for (const item of producerProducts) {
        StorageService.saveProduct(item);
        await productsService.create(item).catch(() => {});
      }
      showCatalogBanner('Alterações do catálogo salvas com sucesso!');
    } finally {
      setIsSavingCatalog(false);
    }
  };

  // Filter chats relevant to this producer
  const producerChats = chats.filter(
    c => c.recipientId === currentProducer.id || c.senderId === currentProducer.id
  );

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim()) return;

    const newMsg: ChatMessage = {
      id: `msg_${Date.now()}`,
      senderId: currentProducer.id,
      senderName: currentProducer.name,
      senderRole: 'producer',
      recipientId: 'usr_mariana',
      text: replyText.trim(),
      timestamp: 'Agora mesmo',
    };

    onSendMessage(newMsg);
    setReplyText('');
  };

  return (
    <div className="space-y-6">
      
      {/* 1. Panoramic Farm Hero Banner */}
      <div className="bg-stone-800 rounded-3xl overflow-hidden shadow-sm relative border border-stone-300">
        
        {/* Cover Photo or Background Color */}
        <div className="h-44 sm:h-56 w-full relative">
          <CoverDisplay
            src={currentProducer.coverImage}
            bgColor={currentProducer.coverBgColor || coverBgColor}
            alt={currentProducer.farmName}
            className="w-full h-full object-cover brightness-75"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent" />
        </div>

        {/* Floating Farm Info Overlay */}
        <div className="absolute bottom-4 left-4 right-4 sm:left-6 sm:right-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-white">
          
          <div className="flex items-center gap-4">
            {/* Avatar */}
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border-2 border-white/80 shadow-md bg-stone-100 shrink-0 relative group">
              <AvatarDisplay
                src={currentProducer.avatar}
                bgColor={currentProducer.avatarBgColor || avatarBgColor}
                name={currentProducer.name || currentProducer.farmName}
                className="w-full h-full"
                textClassName="text-2xl"
              />
              <button
                type="button"
                onClick={() => setActiveTab('propriedade')}
                title="Editar Perfil"
                className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white text-[10px] font-bold cursor-pointer"
              >
                <Camera className="w-4 h-4" />
              </button>
            </div>

            {/* Farm Title & Location */}
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 bg-[#FAF0CA] text-[#7A5A00] text-[9px] font-extrabold tracking-widest uppercase rounded-full">
                  PAINEL DO VENDEDOR
                </span>
                <span className="text-[11px] text-emerald-300 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{currentProducer.name}</span>
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold font-serif text-white tracking-tight leading-tight">
                {currentProducer.farmName}
              </h2>
              <p className="text-xs text-stone-200 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-amber-400" />
                <span>{currentProducer.location.address || currentProducer.location.neighborhood} • {currentProducer.location.city}, {currentProducer.location.state}</span>
              </p>
            </div>
          </div>

          {/* Quick Action Buttons & Rating on right */}
          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
            
            {/* Direct button to Edit Profile */}
            <button
              type="button"
              id="hero-btn-edit-property"
              onClick={() => setActiveTab('propriedade')}
              className="bg-white/20 hover:bg-white/30 active:bg-white/40 backdrop-blur-md px-3.5 py-2 rounded-2xl border border-white/30 flex items-center gap-1.5 text-xs font-bold text-white transition-all shadow-sm cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5 text-amber-300" />
              <span>Editar Perfil</span>
            </button>

            {/* Preview as customer */}
            <button
              type="button"
              id="hero-btn-preview-profile"
              onClick={() => setIsPreviewProfileOpen(true)}
              className="bg-black/40 hover:bg-black/60 active:bg-black/80 backdrop-blur-md px-3.5 py-2 rounded-2xl border border-white/20 flex items-center gap-1.5 text-xs font-bold text-stone-200 hover:text-white transition-all shadow-sm cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5 text-lime-300" />
              <span>Ver Perfil Público</span>
            </button>

            {/* Rating Badge */}
            <div className="bg-black/40 backdrop-blur-md px-3 py-1.5 rounded-2xl border border-white/20 flex items-center gap-1.5">
              <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
              <div className="text-xs font-bold text-white leading-none">
                {currentProducer.rating.toFixed(1)}
              </div>
            </div>

          </div>

        </div>

      </div>

      {/* 2. Navigation Tabs */}
      <div className="bg-white rounded-2xl border border-stone-200 shadow-2xs overflow-x-auto">
        <div className="flex items-center min-w-max border-b border-stone-200/80">
          
          <button
            onClick={() => setActiveTab('catalogo')}
            className={`flex items-center gap-2 px-5 py-3.5 text-xs font-bold transition-all border-b-2 cursor-pointer ${
              activeTab === 'catalogo'
                ? 'border-[#D35400] text-[#D35400] bg-orange-50/40'
                : 'border-transparent text-stone-600 hover:text-stone-900 hover:bg-stone-50'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>Catálogo de Produtos e Serviços ({producerProducts.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('stories')}
            className={`flex items-center gap-2 px-5 py-3.5 text-xs font-bold transition-all border-b-2 cursor-pointer ${
              activeTab === 'stories'
                ? 'border-[#D35400] text-[#D35400] bg-orange-50/40'
                : 'border-transparent text-stone-600 hover:text-stone-900 hover:bg-stone-50'
            }`}
          >
            <Video className="w-4 h-4 text-pink-600" />
            <span>Postar Vídeos (24h) ({producerStories.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('conversas')}
            className={`flex items-center gap-2 px-5 py-3.5 text-xs font-bold transition-all border-b-2 cursor-pointer ${
              activeTab === 'conversas'
                ? 'border-[#D35400] text-[#D35400] bg-orange-50/40'
                : 'border-transparent text-stone-600 hover:text-stone-900 hover:bg-stone-50'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>Conversas ({producerChats.length})</span>
          </button>

          {/* EDITAR PERFIL */}
          <button
            id="tab-producer-property-btn"
            onClick={() => setActiveTab('propriedade')}
            className={`flex items-center gap-2 px-5 py-3.5 text-xs font-bold transition-all border-b-2 cursor-pointer ${
              activeTab === 'propriedade'
                ? 'border-[#D35400] text-[#D35400] bg-orange-50/40'
                : 'border-transparent text-stone-600 hover:text-stone-900 hover:bg-stone-50'
            }`}
          >
            <Settings className="w-4 h-4 text-[#D35400]" />
            <span>Editar Perfil</span>
          </button>

          {/* AVALIAR APLICATIVO (Privado para Administrador) */}
          <button
            id="tab-producer-app-feedback-btn"
            onClick={() => setActiveTab('feedback')}
            className={`flex items-center gap-2 px-5 py-3.5 text-xs font-bold transition-all border-b-2 cursor-pointer ${
              activeTab === 'feedback'
                ? 'border-[#D35400] text-[#D35400] bg-orange-50/40'
                : 'border-transparent text-stone-600 hover:text-stone-900 hover:bg-stone-50'
            }`}
          >
            <MessageSquarePlus className="w-4 h-4 text-[#D35400]" />
            <span>Avaliar Aplicativo</span>
          </button>

          {/* CONFIGURAÇÕES DA CONTA */}
          <button
            id="tab-producer-account-btn"
            onClick={() => setActiveTab('conta')}
            className={`flex items-center gap-2 px-5 py-3.5 text-xs font-bold transition-all border-b-2 cursor-pointer ${
              activeTab === 'conta'
                ? 'border-[#D35400] text-[#D35400] bg-orange-50/40'
                : 'border-transparent text-stone-600 hover:text-stone-900 hover:bg-stone-50'
            }`}
          >
            <UserCog className="w-4 h-4 text-[#D35400]" />
            <span>Configurações da Conta</span>
          </button>

        </div>
      </div>

      {/* ==================================================================== */}
      {/* TAB 1: CATÁLOGO DE PRODUTOS E SERVIÇOS                              */}
      {/* ==================================================================== */}
      {activeTab === 'catalogo' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-stone-900 text-base font-serif">Seu Catálogo de Produtos e Serviços</h3>
              <p className="text-xs text-stone-500">Divulgue seus produtos, serviços locais e valores de referência no catálogo de Queimados.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                id="btn-add-catalog-product"
                onClick={() => {
                  setEditingProduct(null);
                  setIsProductModalOpen(true);
                }}
                className="px-4 py-2 bg-[#D35400] hover:bg-[#BA4A00] text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Cadastrar Produto / Serviço</span>
              </button>

              {producerProducts.length > 0 && (
                <button
                  type="button"
                  id="btn-save-catalog-changes"
                  disabled={isSavingCatalog}
                  onClick={handleSaveCatalogChanges}
                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
                >
                  <Save className="w-4 h-4" />
                  <span>{isSavingCatalog ? 'Salvando...' : 'Salvar Alterações'}</span>
                </button>
              )}
            </div>
          </div>

          {catalogSuccessMsg && (
            <div
              role="status"
              className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-between text-xs sm:text-sm text-emerald-800 shadow-xs"
            >
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span className="font-bold">{catalogSuccessMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => setCatalogSuccessMsg('')}
                className="text-emerald-700 hover:text-emerald-900 font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          {producerProducts.length === 0 ? (
            <div className="bg-white rounded-3xl p-10 text-center border border-stone-200 text-stone-400">
              <Package className="w-12 h-12 mx-auto text-stone-300 mb-3" />
              <p className="font-semibold text-stone-700 text-sm">Nenhum produto ou serviço cadastrado no catálogo.</p>
              <p className="text-xs text-stone-400 mt-1">Clique em "Cadastrar Produto / Serviço" para exibir seus itens aos moradores.</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {producerProducts.map((prod) => (
                  <div
                    key={prod.id}
                    className={`bg-white rounded-3xl p-4 border shadow-2xs flex flex-col justify-between transition-all ${
                      recentlyAddedProductId === prod.id
                        ? 'border-emerald-400 ring-2 ring-emerald-100'
                        : 'border-stone-200'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="h-36 rounded-2xl overflow-hidden bg-stone-100 relative">
                        <img
                          src={prod.images?.[0] || 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=600&q=80'}
                          alt={prod.title}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute top-2 left-2 bg-stone-900/75 text-white text-[10px] font-bold uppercase px-2 py-0.5 rounded-full">
                          {prod.itemType === 'servico' ? 'Serviço' : 'Produto'}
                        </span>
                        {recentlyAddedProductId === prod.id && (
                          <span className="absolute top-2 right-2 bg-emerald-600 text-white text-[10px] font-bold uppercase px-2 py-0.5 rounded-full shadow-xs">
                            Salvo no Catálogo
                          </span>
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                          <h4 className="font-bold text-stone-900 text-sm">{prod.title}</h4>
                          {prod.category === 'outros' && prod.customCategory && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-50 text-[#D35400] border border-orange-200">
                              {prod.customCategory}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-stone-500 line-clamp-2 mt-0.5">{prod.description}</p>
                      </div>
                      <div className="flex items-baseline justify-between pt-1">
                        <span className="text-base font-extrabold text-[#D35400]">
                          R$ {prod.price.toFixed(2).replace('.', ',')} <span className="text-[10px] font-normal text-stone-500">/ {prod.unit}</span>
                        </span>
                        <span className="text-[10px] text-stone-500 font-medium">
                          {prod.ordersCount || 0} vendas • ★ {(prod.rating || 0).toFixed(1)}
                        </span>
                      </div>
                    </div>

                    <div className="flex gap-2 pt-3 mt-3 border-t border-stone-100">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingProduct(prod);
                          setIsProductModalOpen(true);
                        }}
                        className="flex-1 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-xs rounded-xl flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Editar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProduct(prod.id)}
                        className="p-1.5 text-red-500 hover:bg-red-50 rounded-xl cursor-pointer transition-colors"
                        title="Excluir item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-white rounded-2xl p-4 border border-stone-200 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3">
                <p className="text-xs text-stone-500 text-center sm:text-left">
                  Adicionou ou editou itens? Confirme para garantir que todas as informações fiquem salvas no catálogo.
                </p>
                <button
                  type="button"
                  id="btn-save-catalog-changes-bottom"
                  disabled={isSavingCatalog}
                  onClick={handleSaveCatalogChanges}
                  className="w-full sm:w-auto px-5 py-2.5 bg-[#D35400] hover:bg-[#BA4A00] disabled:opacity-50 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 shadow-xs cursor-pointer transition-colors"
                >
                  <Save className="w-4 h-4" />
                  <span>{isSavingCatalog ? 'Salvando...' : 'Salvar Alterações'}</span>
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 3: STORIES / VÍDEOS 24H                                         */}
      {/* ==================================================================== */}
      {activeTab === 'stories' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-stone-900 text-base font-serif">Stories e Vídeos Curtos (24 Horas)</h3>
              <p className="text-xs text-stone-500">Mostre o dia a dia da fazenda, colheitas e novidades aos clientes.</p>
            </div>
            <button
              onClick={() => setIsPostStoryOpen(true)}
              className="px-4 py-2 bg-gradient-to-r from-pink-600 to-rose-500 hover:from-pink-700 hover:to-rose-600 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
            >
              <Upload className="w-4 h-4" />
              <span>Publicar Novo Vídeo</span>
            </button>
          </div>

          {producerStories.length === 0 ? (
            <div className="bg-white rounded-3xl p-10 text-center border border-stone-200 text-stone-400">
              <Film className="w-12 h-12 mx-auto text-pink-300 mb-3" />
              <p className="font-semibold text-stone-700 text-sm">Você não tem vídeos ativos no momento.</p>
              <p className="text-xs text-stone-400 mt-1">Publique um story de até 24 horas para engajar consumidores de Queimados.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
              {producerStories.map((story, idx) => (
                <div
                  key={story.id}
                  onClick={() => setSelectedStoryIndex(idx)}
                  className="relative aspect-9/16 rounded-2xl overflow-hidden cursor-pointer group shadow-sm hover:shadow-md transition-all border border-stone-200 bg-stone-900"
                >
                  <img
                    src={story.thumbnailUrl || currentProducer.coverImage}
                    alt={story.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 opacity-80"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-black/60" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-10 h-10 rounded-full bg-white/30 backdrop-blur-xs border border-white/50 flex items-center justify-center text-white group-hover:scale-110 group-hover:bg-pink-600 transition-all">
                      <Play className="w-4 h-4 fill-white ml-0.5" />
                    </div>
                  </div>
                  <div className="absolute bottom-2 inset-x-2 text-white">
                    <h5 className="font-bold text-[11px] line-clamp-1">{story.title}</h5>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 4: CONVERSAS COM CONSUMIDORES                                    */}
      {/* ==================================================================== */}
      {activeTab === 'conversas' && (
        <div className="bg-white rounded-3xl p-6 border border-stone-200 shadow-2xs space-y-4 max-w-3xl mx-auto">
          <div>
            <h3 className="font-bold text-stone-900 text-base font-serif">Canal Direto com Consumidores</h3>
            <p className="text-xs text-stone-500">Tire dúvidas sobre colheitas, lotes e entregas em Queimados.</p>
          </div>

          <div className="h-64 overflow-y-auto space-y-3 p-4 bg-stone-50 rounded-2xl border border-stone-200">
            {producerChats.map((c) => {
              const isMe = c.senderRole === 'producer';
              return (
                <div key={c.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-xs sm:max-w-md p-3 rounded-2xl text-xs ${
                    isMe
                      ? 'bg-[#D35400] text-white rounded-br-none'
                      : 'bg-white text-stone-800 border border-stone-200 rounded-bl-none shadow-2xs'
                  }`}>
                    <div className="font-bold text-[10px] opacity-80 mb-0.5">{c.senderName}</div>
                    <p>{c.text}</p>
                    <div className="text-[9px] opacity-60 text-right mt-1">{c.timestamp}</div>
                  </div>
                </div>
              );
            })}
          </div>

          <form onSubmit={handleSendChat} className="flex gap-2">
            <input
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Responder consumidor de Queimados..."
              className="flex-1 px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-800 focus:bg-white focus:outline-hidden focus:border-[#D35400]"
            />
            <button
              type="submit"
              className="px-4 py-2.5 bg-[#D35400] hover:bg-[#BA4A00] text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Enviar</span>
            </button>
          </form>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 5: ÁREA COMPLETA PARA EDITAR DADOS DA PROPRIEDADE, CONTATO E FOTOS*/}
      {/* ==================================================================== */}
      {activeTab === 'propriedade' && (
        <form onSubmit={handleSaveProperty} noValidate className="space-y-6 max-w-4xl mx-auto">
          
          {/* Header */}
          <div className="bg-white rounded-3xl p-6 border border-stone-200 shadow-2xs">
            <div className="flex items-center gap-2 text-xs font-bold text-[#D35400] uppercase tracking-wider mb-1">
              <Store className="w-4 h-4" />
              <span>Gestão do Perfil e Loja</span>
            </div>
            <h3 className="font-bold text-stone-900 text-xl font-serif">Editar Perfil</h3>
            <p className="text-xs text-stone-500 mt-0.5">
              Preencha ou atualize os dados da sua loja, endereço, contato, foto de perfil, capa e galeria e clique em Salvar Alterações ao final da página.
            </p>
          </div>

          {/* Success Notification Banner */}
          {saveSuccessMsg && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-between text-xs text-emerald-800 shadow-xs animate-in fade-in slide-in-from-top-2">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span className="font-semibold">{saveSuccessMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => setSaveSuccessMsg('')}
                className="text-emerald-700 hover:text-emerald-900 font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          {/* SEÇÃO 1: PERFIL DO EMPREENDEDOR & FOTO DE PERFIL */}
          <div className="bg-white rounded-3xl p-6 sm:p-7 border border-stone-200 shadow-2xs space-y-5">
            <div className="border-b border-stone-100 pb-3">
              <h4 className="font-bold text-stone-900 text-sm font-sans flex items-center gap-2">
                <User className="w-4 h-4 text-[#D35400]" />
                <span>1. Perfil do Vendedor / Empreendedor</span>
              </h4>
              <p className="text-xs text-stone-500">Dados do responsável pela loja ou propriedade.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              
              {/* Foto de Perfil / Avatar */}
              <div className="md:col-span-5 flex flex-col items-center sm:items-start space-y-3">
                <label className="block text-[10px] font-bold text-stone-600 uppercase tracking-wider">
                  Foto de Perfil
                </label>
                
                <div className="relative group">
                  <div className="w-24 h-24 rounded-2xl overflow-hidden border-2 border-stone-200 shadow-md bg-stone-100">
                    <AvatarDisplay
                      src={avatar}
                      bgColor={avatarBgColor}
                      name={producerName || farmName}
                      className="w-full h-full"
                      textClassName="text-2xl"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => avatarFileInputRef.current?.click()}
                    title="Carregar foto do dispositivo"
                    className="absolute -bottom-2 -right-2 bg-[#D35400] text-white p-2 rounded-xl shadow-md hover:bg-[#BA4A00] transition-colors cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Hidden File Input for Avatar */}
                <input
                  type="file"
                  ref={avatarFileInputRef}
                  accept="image/*"
                  onChange={(e) => handleFileUpload(e, 'avatar')}
                  className="hidden"
                />

                <div className="w-full space-y-2.5 pt-1">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => avatarFileInputRef.current?.click()}
                      className="flex-1 py-2 px-3 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-stone-500" />
                      <span>Carregar Foto do Aparelho</span>
                    </button>

                    {avatar && (
                      <button
                        type="button"
                        onClick={() => setAvatar('')}
                        className="py-2 px-3 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold rounded-xl flex items-center justify-center gap-1 transition-colors cursor-pointer"
                        title="Remover foto de perfil"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remover</span>
                      </button>
                    )}
                  </div>

                  {!avatar && (
                    <ColorPalettePicker
                      label="Cor de Fundo do Perfil (sem foto)"
                      selectedColor={avatarBgColor}
                      onChange={setAvatarBgColor}
                    />
                  )}
                </div>

              </div>

              {/* Nome do Produtor e Especialidade */}
              <div className="md:col-span-7 space-y-4">
                <div>
                  <label className="block text-[10px] font-bold text-stone-600 uppercase tracking-wider mb-1.5">
                    Nome Completo do Vendedor / Responsável *
                  </label>
                  <input
                    type="text"
                    required
                    value={producerName}
                    onChange={(e) => setProducerName(e.target.value)}
                    placeholder="Ex: Seu Nome Completo"
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-800 focus:bg-white focus:outline-hidden focus:border-[#D35400] focus:ring-1 focus:ring-[#D35400]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-bold text-stone-600 uppercase tracking-wider mb-1.5">
                      Especialidade Principal *
                    </label>
                    <input
                      type="text"
                      value={specialty}
                      onChange={(e) => setSpecialty(e.target.value)}
                      placeholder="Ex: Mandioca brava, hortaliças e ovos"
                      className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-800 focus:bg-white focus:outline-hidden focus:border-[#D35400] focus:ring-1 focus:ring-[#D35400]"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-stone-600 uppercase tracking-wider mb-1.5">
                      Categoria do Empreendimento
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as Category)}
                      className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-800 focus:bg-white focus:outline-hidden focus:border-[#D35400] focus:ring-1 focus:ring-[#D35400]"
                    >
                      <option value="produtos_agricolas">Produtos Agrícolas (Sítios & Hortas)</option>
                      <option value="gastronomia">Gastronomia & Quitutes Locais</option>
                      <option value="estetica_beleza">Estética & Beleza Natural</option>
                      <option value="artesanato">Artesanato & Feito à Mão</option>
                      <option value="vestuario">Vestuário & Moda Local</option>
                      <option value="outros">Outros</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-stone-600 uppercase tracking-wider mb-1.5">
                    Resumo / Bio Curta (Exibido nos cards)
                  </label>
                  <textarea
                    rows={2}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Breve resumo da sua produção ou loja em Queimados..."
                    className="w-full px-4 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-800 focus:bg-white focus:outline-hidden focus:border-[#D35400] focus:ring-1 focus:ring-[#D35400]"
                  />
                </div>
              </div>

            </div>
          </div>

          {/* SEÇÃO 2: DADOS DA PROPRIEDADE OU LOJA */}
          <div className="bg-white rounded-3xl p-6 sm:p-7 border border-stone-200 shadow-2xs space-y-4">
            <div className="border-b border-stone-100 pb-3">
              <h4 className="font-bold text-stone-900 text-sm font-sans flex items-center gap-2">
                <Leaf className="w-4 h-4 text-[#D35400]" />
                <span>2. Dados da Propriedade, Sítio ou Loja</span>
              </h4>
              <p className="text-xs text-stone-500">Identidade do seu espaço comercial ou área de plantio.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-stone-600 uppercase tracking-wider mb-1.5">
                  Nome da Fazenda / Sítio / Loja *
                </label>
                <input
                  type="text"
                  required
                  value={farmName}
                  onChange={(e) => setFarmName(e.target.value)}
                  placeholder="Ex: Nome da sua Loja, Sítio ou Comércio"
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-800 focus:bg-white focus:outline-hidden focus:border-[#D35400] focus:ring-1 focus:ring-[#D35400]"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-stone-600 uppercase tracking-wider mb-1.5">
                  Slogan ou Frase de Destaque
                </label>
                <input
                  type="text"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="Ex: Alimentos frescos colhidos na hora em Queimados"
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-800 focus:bg-white focus:outline-hidden focus:border-[#D35400] focus:ring-1 focus:ring-[#D35400]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-stone-600 uppercase tracking-wider mb-1.5">
                Ano de Início / Fundação
              </label>
              <input
                type="number"
                value={establishedYear}
                onChange={(e) => setEstablishedYear(Number(e.target.value))}
                placeholder="2018"
                className="w-full sm:max-w-xs px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-800 focus:bg-white focus:outline-hidden focus:border-[#D35400]"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-stone-600 uppercase tracking-wider mb-1.5">
                História da Propriedade e Tradição Familiar
              </label>
              <textarea
                rows={4}
                value={story}
                onChange={(e) => setStory(e.target.value)}
                placeholder="Conte como iniciou a propriedade, o trabalho familiar e a relação com o município de Queimados..."
                className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-800 focus:bg-white focus:outline-hidden focus:border-[#D35400] focus:ring-1 focus:ring-[#D35400] leading-relaxed"
              />
            </div>
          </div>

          {/* SEÇÃO 3: ENDEREÇO & LOCALIZAÇÃO EM QUEIMADOS */}
          <div className="bg-white rounded-3xl p-6 sm:p-7 border border-stone-200 shadow-2xs space-y-4">
            <div className="border-b border-stone-100 pb-3">
              <h4 className="font-bold text-stone-900 text-sm font-sans flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#D35400]" />
                <span>3. Endereço e Localização da Propriedade</span>
              </h4>
              <p className="text-xs text-stone-500">Local exato onde os clientes podem retirar pedidos ou saber a procedência.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-stone-600 uppercase tracking-wider mb-1.5">
                  Endereço Completo (Rua / Estrada, Nº) *
                </label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Ex: Estrada do Sol, 450"
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-800 focus:bg-white focus:outline-hidden focus:border-[#D35400] focus:ring-1 focus:ring-[#D35400]"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-stone-600 uppercase tracking-wider mb-1.5">
                  Bairro em Queimados *
                </label>
                <input
                  type="text"
                  required
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  placeholder="Digite o nome do bairro"
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-800 focus:bg-white focus:outline-hidden focus:border-[#D35400] focus:ring-1 focus:ring-[#D35400]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-stone-600 uppercase tracking-wider mb-1.5">
                  Cidade
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-800 focus:bg-white focus:outline-hidden focus:border-[#D35400]"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-stone-600 uppercase tracking-wider mb-1.5">
                  Estado
                </label>
                <input
                  type="text"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-800 focus:bg-white focus:outline-hidden focus:border-[#D35400]"
                />
              </div>
            </div>
          </div>

          {/* SEÇÃO 4: DADOS DE CONTATO */}
          <div className="bg-white rounded-3xl p-6 sm:p-7 border border-stone-200 shadow-2xs space-y-4">
            <div className="border-b border-stone-100 pb-3">
              <h4 className="font-bold text-stone-900 text-sm font-sans flex items-center gap-2">
                <Phone className="w-4 h-4 text-[#D35400]" />
                <span>4. Dados de Contato e Atendimento</span>
              </h4>
              <p className="text-xs text-stone-500">Canais para contato telefônico e pedidos via WhatsApp.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-stone-600 uppercase tracking-wider mb-1.5">
                  Telefone de Contato *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="(21) 98765-4321"
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-800 focus:bg-white focus:outline-hidden focus:border-[#D35400] focus:ring-1 focus:ring-[#D35400]"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-stone-600 uppercase tracking-wider mb-1.5">
                  WhatsApp para Pedidos e Suporte *
                </label>
                <div className="relative">
                  <input
                    type="tel"
                    required
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    onBlur={() => {
                      const formatted = formatWhatsappWith55(whatsapp || phone);
                      if (formatted) setWhatsapp(formatted);
                    }}
                    placeholder="5521987654321"
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-800 focus:bg-white focus:outline-hidden focus:border-[#D35400] focus:ring-1 focus:ring-[#D35400] pr-10"
                  />
                  <span className="absolute right-3 top-2.5 text-xs text-emerald-600 font-bold">WA</span>
                </div>
                <p className="text-[10px] text-stone-500 mt-1">
                  O código <strong>55</strong> é adicionado automaticamente no início do número para direcionar corretamente ao WhatsApp.
                </p>
              </div>
            </div>
          </div>

          {/* SEÇÃO 5: FOTO DE CAPA E FOTOS DA LOJA OU PROPRIEDADE (GALERIA) */}
          <div className="bg-white rounded-3xl p-6 sm:p-7 border border-stone-200 shadow-2xs space-y-6">
            <div className="border-b border-stone-100 pb-3">
              <h4 className="font-bold text-stone-900 text-sm font-sans flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-[#D35400]" />
                <span>5. Fotos da Loja ou Propriedade</span>
              </h4>
              <p className="text-xs text-stone-500">
                Adicione fotos do seu sítio, plantações, estufas, balcão de vendas ou produção artesanal.
              </p>
            </div>

            {/* Foto de Capa Principal */}
            <div className="space-y-3">
              <label className="block text-[10px] font-bold text-stone-600 uppercase tracking-wider">
                Foto de Capa Principal (Banner da Loja)
              </label>

              <div className="h-40 sm:h-48 rounded-2xl overflow-hidden border border-stone-200 relative group bg-stone-100">
                <CoverDisplay
                  src={coverImage}
                  bgColor={coverBgColor}
                  alt="Capa da propriedade"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => coverFileInputRef.current?.click()}
                    className="px-3.5 py-2 bg-white text-stone-900 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md hover:bg-stone-100 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Carregar Nova Capa</span>
                  </button>
                </div>
              </div>

              {/* Hidden file input for cover */}
              <input
                type="file"
                ref={coverFileInputRef}
                accept="image/*"
                onChange={(e) => handleFileUpload(e, 'cover')}
                className="hidden"
              />

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => coverFileInputRef.current?.click()}
                  className="py-2 px-4 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-stone-500" />
                  <span>Carregar Imagem de Capa do Aparelho</span>
                </button>

                {coverImage && (
                  <button
                    type="button"
                    onClick={() => setCoverImage('')}
                    className="py-2 px-4 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remover Foto de Capa</span>
                  </button>
                )}
              </div>

              {!coverImage && (
                <ColorPalettePicker
                  label="Cor de Fundo da Capa (sem foto)"
                  selectedColor={coverBgColor}
                  onChange={setCoverBgColor}
                />
              )}
            </div>

            {/* Galeria de Fotos da Loja / Propriedade */}
            <div className="space-y-4 pt-3 border-t border-stone-100">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-stone-700 uppercase tracking-wider">
                    Galeria de Fotos da Propriedade / Loja ({galleryImages.length} fotos)
                  </label>
                  <p className="text-[11px] text-stone-400">
                    Envie fotos do seu aparelho para exibir no seu perfil público aos moradores e clientes de Queimados.
                  </p>
                </div>

                {/* Upload Button for Gallery */}
                <button
                  type="button"
                  onClick={() => galleryFileInputRef.current?.click()}
                  className="px-4 py-2 bg-[#D35400] hover:bg-[#BA4A00] text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer self-start sm:self-auto"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>+ Adicionar Foto do Aparelho</span>
                </button>
              </div>

              {/* Hidden file input for gallery */}
              <input
                type="file"
                ref={galleryFileInputRef}
                accept="image/*"
                onChange={(e) => handleFileUpload(e, 'gallery')}
                className="hidden"
              />

              {/* Grade de Fotos da Galeria */}
              {galleryImages.length === 0 ? (
                <div className="p-8 text-center bg-stone-50 rounded-2xl border border-dashed border-stone-300 text-stone-400">
                  <ImageIcon className="w-8 h-8 mx-auto mb-2 text-stone-300" />
                  <p className="text-xs font-semibold text-stone-600">Nenhuma foto adicionada à galeria ainda.</p>
                  <p className="text-[11px] text-stone-400 mt-0.5">Clique acima para carregar fotos do sítio ou comércio.</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5 pt-1">
                  {galleryImages.map((imgUrl, idx) => {
                    const isCover = imgUrl === coverImage;
                    return (
                      <div
                        key={idx}
                        className={`group relative aspect-4/3 rounded-2xl overflow-hidden border transition-all ${
                          isCover ? 'ring-2 ring-[#D35400] border-transparent shadow-md' : 'border-stone-200 shadow-xs'
                        }`}
                      >
                        <img
                          src={imgUrl}
                          alt={`Foto ${idx + 1} da propriedade`}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />

                        {/* Top badge if cover */}
                        {isCover && (
                          <div className="absolute top-2 left-2 bg-[#D35400] text-white text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full shadow-xs">
                            Capa Principal
                          </div>
                        )}

                        {/* Hover Overlay Actions */}
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-2 text-white">
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() => setGalleryImages(prev => prev.filter((_, i) => i !== idx))}
                              title="Remover foto da galeria"
                              className="p-1.5 bg-red-600 hover:bg-red-700 rounded-lg text-white transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {!isCover && (
                            <button
                              type="button"
                              onClick={() => setCoverImage(imgUrl)}
                              className="w-full py-1.5 px-2 bg-white/90 hover:bg-white text-stone-900 font-bold text-[10px] rounded-lg transition-colors cursor-pointer text-center"
                            >
                              Definir como Capa
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* SEÇÃO 6: DIAS DE FUNCIONAMENTO & MÉTODOS DE ENTREGA */}
          <div className="bg-white rounded-3xl p-6 sm:p-7 border border-stone-200 shadow-2xs space-y-5">
            <div className="border-b border-stone-100 pb-3">
              <h4 className="font-bold text-stone-900 text-sm font-sans flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#D35400]" />
                <span>6. Dias de Atendimento e Métodos de Entrega</span>
              </h4>
              <p className="text-xs text-stone-500">Configure quando e como os clientes podem receber seus produtos.</p>
            </div>

            {/* Dias de Atendimento / Colheita */}
            <div>
              <label className="block text-[10px] font-bold text-stone-600 uppercase tracking-wider mb-2">
                Dias de Atendimento / Colheita em Queimados
              </label>
              <div className="flex flex-wrap gap-2">
                {weekDays.map((day) => {
                  const isChecked = harvestDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => {
                        if (isChecked) {
                          setHarvestDays(prev => prev.filter(d => d !== day));
                        } else {
                          setHarvestDays(prev => [...prev, day]);
                        }
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                        isChecked
                          ? 'bg-[#D35400] text-white border-[#D35400] shadow-2xs'
                          : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      {isChecked ? `✓ ${day}` : day}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Métodos de Entrega */}
            <div>
              <label className="block text-[10px] font-bold text-stone-600 uppercase tracking-wider mb-2">
                Métodos de Entrega Disponíveis
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  'Entrega Local em Queimados (Motoboy/Carro)',
                  'Retirada no Sítio / Loja',
                  'Ponto de Encontro no Centro de Queimados'
                ].map((method) => {
                  const isChecked = deliveryMethods.includes(method);
                  return (
                    <label
                      key={method}
                      className={`flex items-center gap-3 p-3 rounded-2xl border cursor-pointer transition-colors ${
                        isChecked ? 'bg-orange-50/60 border-[#D35400]' : 'bg-stone-50 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {
                          if (isChecked) {
                            setDeliveryMethods(prev => prev.filter(m => m !== method));
                          } else {
                            setDeliveryMethods(prev => [...prev, method]);
                          }
                        }}
                        className="rounded text-[#D35400] focus:ring-[#D35400]"
                      />
                      <span className="text-xs font-semibold text-stone-800">{method}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Certificações e Selos */}
            <div>
              <label className="block text-[10px] font-bold text-stone-600 uppercase tracking-wider mb-2">
                Certificações e Selos
              </label>
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'familiar', label: 'Comércio Familiar Local' },
                  { id: 'selo_verde', label: 'Selo Verde Queimados' },
                  { id: 'agroecologico', label: 'Agroecológico' },
                  { id: 'sem_agrotoxico', label: 'Sem Agrotóxicos' },
                  { id: 'artesanal', label: 'Produção Artesanal' },
                  { id: 'organico', label: 'Orgânico' }
                ].map((cert) => {
                  const isChecked = certifications.includes(cert.id as Certification);
                  return (
                    <button
                      key={cert.id}
                      type="button"
                      onClick={() => {
                        if (isChecked) {
                          setCertifications(prev => prev.filter(c => c !== cert.id));
                        } else {
                          setCertifications(prev => [...prev, cert.id as Certification]);
                        }
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                        isChecked
                          ? 'bg-emerald-700 text-white border-emerald-700 shadow-2xs'
                          : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      {isChecked ? `✓ ${cert.label}` : cert.label}
                    </button>
                  );
                })}
              </div>
            </div>

          </div>

          {saveErrorMsg && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-2xl flex items-center justify-between text-xs text-red-700 shadow-xs">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
                <span className="font-semibold">{saveErrorMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => setSaveErrorMsg('')}
                className="text-red-700 hover:text-red-900 font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          {/* Bottom Save Bar */}
          <div className="bg-white rounded-3xl p-5 border border-stone-200 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-xs text-stone-500 text-center sm:text-left">
              Ao salvar, as novas fotos e dados serão visíveis imediatamente na plataforma e no catálogo de Queimados.
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <button
                type="button"
                id="btn-view-producer-profile-bottom"
                onClick={() => setIsPreviewProfileOpen(true)}
                className="flex-1 sm:flex-none px-4 py-3 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-700 text-xs font-bold transition-colors cursor-pointer"
              >
                Ver Perfil
              </button>

              <button
                type="submit"
                id="btn-save-producer-property"
                disabled={isSaving}
                className="flex-1 sm:flex-none px-6 py-3 bg-[#D35400] hover:bg-[#BA4A00] disabled:opacity-50 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-md transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{isSaving ? 'Salvando...' : 'Salvar Alterações'}</span>
              </button>
            </div>
          </div>

        </form>
      )}

      {/* ==================================================================== */}
      {/* TAB 5: AVALIAR APLICATIVO (PRIVADO PARA ADMIN)                       */}
      {/* ==================================================================== */}
      {activeTab === 'feedback' && currentUser && (
        <AppFeedbackTab currentUser={currentUser} accentColor="terracotta" />
      )}

      {/* ==================================================================== */}
      {/* TAB 6: CONFIGURAÇÕES DA CONTA                                        */}
      {/* ==================================================================== */}
      {activeTab === 'conta' && currentUser && (
        <AccountSettingsTab
          currentUser={currentUser}
          accentColor="terracotta"
          onUserUpdated={(updated) => onUserUpdated?.(updated)}
          onAccountDeleted={() => onAccountDeleted?.()}
          onProfileSaved={() => {
            setProfileModalSuccessMsg('Perfil atualizado com sucesso!');
            setIsPreviewProfileOpen(true);
          }}
        />
      )}

      {/* Modal for Product Add/Edit */}
      <ProductFormModal
        isOpen={isProductModalOpen}
        onClose={() => {
          setIsProductModalOpen(false);
          setEditingProduct(null);
        }}
        onSave={handleCatalogProductSave}
        currentProducer={currentProducer}
        productToEdit={editingProduct}
      />

      {/* Modal for Posting Story / Video */}
      {isPostStoryOpen && (
        <StoryPostModal
          producer={currentProducer}
          currentUser={currentUser}
          onClose={() => setIsPostStoryOpen(false)}
          onStoryPosted={() => {
            loadStories();
            setIsPostStoryOpen(false);
          }}
        />
      )}

      {/* Modal for Viewing Stories */}
      {selectedStoryIndex !== null && (
        <StoryViewerModal
          stories={producerStories}
          initialStoryIndex={selectedStoryIndex}
          currentUser={currentUser}
          onClose={() => {
            setSelectedStoryIndex(null);
            loadStories();
          }}
        />
      )}

      {/* Preview / Updated Profile Modal for Entrepreneur Profile */}
      <EntrepreneurProfileModal
        isOpen={isPreviewProfileOpen}
        onClose={() => {
          setIsPreviewProfileOpen(false);
          setSavedProducerPreview(null);
          setProfileModalSuccessMsg('');
        }}
        producer={savedProducerPreview || currentProducer}
        products={products}
        currentUser={currentUser}
        onSaveProducer={onSaveProducer}
        successMessage={profileModalSuccessMsg}
        onClearSuccessMessage={() => setProfileModalSuccessMsg('')}
        onUserUpdated={onUserUpdated}
      />

    </div>
  );
};
