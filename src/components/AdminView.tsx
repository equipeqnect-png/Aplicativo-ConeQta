import React, { useState } from 'react';
import {
  TrendingUp,
  Users,
  Store,
  Package,
  Tag,
  Award,
  Star,
  Map,
  Shield,
  Flag,
  Trash2,
  MapPin,
  Leaf,
  Database,
  ShieldAlert,
  CheckCircle2,
  Clock,
  MessageSquarePlus,
  Lock,
  UserCog,
  RefreshCw,
  AlertTriangle,
  X,
  Phone,
} from 'lucide-react';
import {
  AppUser,
  Producer,
  Product,
  SealItem,
  ReviewItem,
  CategoryDef,
  SellerReport,
  AppFeedback,
  AppProblemReport,
} from '../types';
import { AccountSettingsTab } from './AccountSettingsTab';
import { AvatarDisplay } from './ProfileMedia';

interface AdminViewProps {
  currentUser: AppUser;
  users: AppUser[];
  producers: Producer[];
  products: Product[];
  seals: SealItem[];
  reviews: ReviewItem[];
  reports: SellerReport[];
  appFeedbacks?: AppFeedback[];
  problemReports?: AppProblemReport[];
  categories: CategoryDef[];
  onSaveUser: (user: AppUser) => Promise<void> | void;
  onDeleteUser: (user: AppUser) => Promise<void> | void;
  onRefreshUsers?: () => Promise<void> | void;
  onDeleteProduct: (productId: string) => void;
  onUpdateReportStatus: (reportId: string, status: SellerReport['status']) => void;
  onUpdateAppFeedbackStatus?: (feedbackId: string, status: AppFeedback['status']) => void;
  onUpdateProblemReportStatus?: (reportId: string, status: AppProblemReport['status']) => void;
  onOpenDiagnostics?: () => void;
  onUserUpdated?: (user: AppUser) => void;
  onAccountDeleted?: () => void;
}

const REASON_LABELS: Record<SellerReport['reason'], string> = {
  golpe_fraude: 'Golpe ou Fraude Financeira',
  produto_enganoso: 'Produto ou Serviço Enganoso',
  perfil_falso: 'Perfil Falso / Identidade Suspeita',
  comportamento_suspeito: 'Comportamento Suspeito ou Ofensivo',
  outro: 'Outro Motivo',
};

const PROBLEM_CATEGORY_LABELS: Record<AppProblemReport['category'], string> = {
  erro_tecnico: 'Erro técnico ou travamento',
  cadastro_login: 'Cadastro ou acesso (Login)',
  catalogo_produtos: 'Catálogo, produtos ou serviços',
  perfil_fotos: 'Perfil ou envio de fotos',
  outro: 'Outro problema',
};

export const AdminView: React.FC<AdminViewProps> = ({
  currentUser,
  users,
  producers,
  products,
  seals,
  reviews,
  reports,
  appFeedbacks = [],
  problemReports = [],
  categories,
  onSaveUser,
  onDeleteUser,
  onRefreshUsers,
  onDeleteProduct,
  onUpdateReportStatus,
  onUpdateAppFeedbackStatus,
  onUpdateProblemReportStatus,
  onOpenDiagnostics,
  onUserUpdated,
  onAccountDeleted,
}) => {
  const [activeTab, setActiveTab] = useState<
    'relatorios' | 'app_feedbacks' | 'problemas_app' | 'denuncias' | 'usuarios' | 'vendedores' | 'produtos' | 'categorias' | 'selos' | 'avaliacoes' | 'mapa' | 'conta'
  >('relatorios');

  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | 'consumer' | 'producer' | 'admin'>('all');
  const [isRefreshingUsers, setIsRefreshingUsers] = useState(false);
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<AppUser | null>(null);
  const [isDeletingUser, setIsDeletingUser] = useState(false);
  const [userActionNotice, setUserActionNotice] = useState('');
  const [feedbackFilter, setFeedbackFilter] = useState<'todos' | 'novo' | 'lido' | 'analisado'>('todos');
  const [problemFilter, setProblemFilter] = useState<'todos' | 'novo' | 'em_analise' | 'resolvido'>('todos');

  const totalUsersCount = users.length;
  const totalSellersCount = producers.length;
  const totalCatalogCount = products.length;
  const pendingReportsCount = reports.filter((r) => r.status === 'pendente').length;
  const newAppFeedbacksCount = appFeedbacks.filter((f) => f.status === 'novo').length;
  const newProblemReportsCount = problemReports.filter((p) => p.status === 'novo').length;
  const averageAppRating =
    appFeedbacks.length > 0
      ? (appFeedbacks.reduce((sum, f) => sum + f.rating, 0) / appFeedbacks.length).toFixed(1)
      : '—';
  const filteredAppFeedbacks =
    feedbackFilter === 'todos'
      ? appFeedbacks
      : appFeedbacks.filter((f) => f.status === feedbackFilter);
  const filteredProblemReports =
    problemFilter === 'todos'
      ? problemReports
      : problemReports.filter((p) => p.status === problemFilter);

  const filteredUsers = users.filter((u) => {
    if (userRoleFilter !== 'all' && u.role !== userRoleFilter) return false;
    const q = (userSearch || '').trim().toLowerCase();
    if (!q) return true;
    const name = (u.name || '').toLowerCase();
    const email = (u.email || '').toLowerCase();
    const cpf = (u.cpf || '').toLowerCase();
    const phone = (u.phone || '').toLowerCase();
    const neighborhood = (u.neighborhood || '').toLowerCase();
    return name.includes(q) || email.includes(q) || cpf.includes(q) || phone.includes(q) || neighborhood.includes(q);
  });

  const handleRefreshUsersClick = async () => {
    if (!onRefreshUsers || isRefreshingUsers) return;
    setIsRefreshingUsers(true);
    try {
      await onRefreshUsers();
      setUserActionNotice('Lista de usuários atualizada com os registros mais recentes.');
    } finally {
      setIsRefreshingUsers(false);
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!confirmDeleteUser || isDeletingUser) return;
    setIsDeletingUser(true);
    const deletedName = confirmDeleteUser.name;
    try {
      await onDeleteUser(confirmDeleteUser);
      setConfirmDeleteUser(null);
      setUserActionNotice(`Usuário "${deletedName}" removido com sucesso.`);
    } finally {
      setIsDeletingUser(false);
    }
  };

  const topProducts = [...products].sort(
    (a, b) => (b.ordersCount || 0) + (b.clicksCount || 0) - ((a.ordersCount || 0) + (a.clicksCount || 0))
  );

  return (
    <div className="space-y-6">
      {/* 1. Hero Banner (#1B2820) */}
      <div className="bg-[#1B2820] text-white rounded-3xl p-6 sm:p-8 shadow-sm border border-stone-800 flex flex-col md:flex-row md:items-center justify-between gap-6 relative overflow-hidden">
        <div className="space-y-2 relative z-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/10 rounded-full text-[10px] font-extrabold tracking-widest uppercase text-emerald-300 border border-white/15">
            <Shield className="w-3 h-3 text-emerald-400" />
            <span>PAINEL DE MODERAÇÃO E GESTÃO</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold font-serif text-white tracking-tight">
            ConeQta Queimados
          </h2>
          <p className="text-xs text-stone-300">
            Gestão do catálogo local de produtos, serviços, avaliações e segurança dos vendedores.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 relative z-10">
          {onOpenDiagnostics && (
            <button
              onClick={onOpenDiagnostics}
              className="flex items-center gap-2.5 px-3.5 py-2.5 bg-white/10 hover:bg-white/20 active:scale-95 text-white rounded-2xl border border-white/20 transition-all text-xs font-bold shadow-xs cursor-pointer"
              title="Testar e auditar a conexão com o Supabase"
            >
              <Database className="w-4 h-4 text-emerald-400 shrink-0" />
              <div className="text-left">
                <div className="text-[9px] text-emerald-300 font-extrabold uppercase tracking-wider">Banco de Dados</div>
                <div className="text-xs font-bold text-white">Diagnóstico Supabase</div>
              </div>
            </button>
          )}

          <div className="bg-white/10 backdrop-blur-md p-3.5 rounded-2xl border border-white/15 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center font-bold text-base shadow-xs">
              A
            </div>
            <div>
              <div className="text-[9px] font-bold uppercase tracking-wider text-emerald-200">
                Administrador Ativo
              </div>
              <div className="text-xs font-bold text-white">{currentUser.name}</div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Admin Navigation Tabs */}
      <div className="bg-white rounded-2xl border border-stone-200 shadow-2xs overflow-x-auto">
        <div className="flex items-center min-w-max border-b border-stone-200/80">
          <button
            onClick={() => setActiveTab('relatorios')}
            className={`flex items-center gap-2 px-4 py-3.5 text-xs font-bold transition-all border-b-2 cursor-pointer ${
              activeTab === 'relatorios'
                ? 'border-emerald-700 text-emerald-800 bg-emerald-50/40'
                : 'border-transparent text-stone-600 hover:text-stone-900 hover:bg-stone-50'
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            <span>Visão Geral</span>
          </button>

          <button
            onClick={() => setActiveTab('denuncias')}
            className={`flex items-center gap-2 px-4 py-3.5 text-xs font-bold transition-all border-b-2 cursor-pointer ${
              activeTab === 'denuncias'
                ? 'border-red-600 text-red-700 bg-red-50/40'
                : 'border-transparent text-stone-600 hover:text-stone-900 hover:bg-stone-50'
            }`}
          >
            <Flag className="w-4 h-4 text-red-600" />
            <span>Denúncias ({reports.length})</span>
            {pendingReportsCount > 0 && (
              <span className="px-1.5 py-0.5 bg-red-600 text-white text-[10px] font-extrabold rounded-full">
                {pendingReportsCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('usuarios')}
            className={`flex items-center gap-2 px-4 py-3.5 text-xs font-bold transition-all border-b-2 cursor-pointer ${
              activeTab === 'usuarios'
                ? 'border-emerald-700 text-emerald-800 bg-emerald-50/40'
                : 'border-transparent text-stone-600 hover:text-stone-900 hover:bg-stone-50'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Usuários ({users.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('vendedores')}
            className={`flex items-center gap-2 px-4 py-3.5 text-xs font-bold transition-all border-b-2 cursor-pointer ${
              activeTab === 'vendedores'
                ? 'border-emerald-700 text-emerald-800 bg-emerald-50/40'
                : 'border-transparent text-stone-600 hover:text-stone-900 hover:bg-stone-50'
            }`}
          >
            <Store className="w-4 h-4" />
            <span>Vendedores</span>
          </button>

          <button
            onClick={() => setActiveTab('produtos')}
            className={`flex items-center gap-2 px-4 py-3.5 text-xs font-bold transition-all border-b-2 cursor-pointer ${
              activeTab === 'produtos'
                ? 'border-emerald-700 text-emerald-800 bg-emerald-50/40'
                : 'border-transparent text-stone-600 hover:text-stone-900 hover:bg-stone-50'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>Catálogo ({products.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('categorias')}
            className={`flex items-center gap-2 px-4 py-3.5 text-xs font-bold transition-all border-b-2 cursor-pointer ${
              activeTab === 'categorias'
                ? 'border-emerald-700 text-emerald-800 bg-emerald-50/40'
                : 'border-transparent text-stone-600 hover:text-stone-900 hover:bg-stone-50'
            }`}
          >
            <Tag className="w-4 h-4" />
            <span>Categorias</span>
          </button>

          <button
            onClick={() => setActiveTab('selos')}
            className={`flex items-center gap-2 px-4 py-3.5 text-xs font-bold transition-all border-b-2 cursor-pointer ${
              activeTab === 'selos'
                ? 'border-emerald-700 text-emerald-800 bg-emerald-50/40'
                : 'border-transparent text-stone-600 hover:text-stone-900 hover:bg-stone-50'
            }`}
          >
            <Award className="w-4 h-4" />
            <span>Selos</span>
          </button>

          <button
            onClick={() => setActiveTab('avaliacoes')}
            className={`flex items-center gap-2 px-4 py-3.5 text-xs font-bold transition-all border-b-2 cursor-pointer ${
              activeTab === 'avaliacoes'
                ? 'border-emerald-700 text-emerald-800 bg-emerald-50/40'
                : 'border-transparent text-stone-600 hover:text-stone-900 hover:bg-stone-50'
            }`}
          >
            <Star className="w-4 h-4" />
            <span>Avaliações de Lojas ({reviews.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('app_feedbacks')}
            className={`flex items-center gap-2 px-4 py-3.5 text-xs font-bold transition-all border-b-2 cursor-pointer ${
              activeTab === 'app_feedbacks'
                ? 'border-emerald-700 text-emerald-800 bg-emerald-50/40'
                : 'border-transparent text-stone-600 hover:text-stone-900 hover:bg-stone-50'
            }`}
          >
            <MessageSquarePlus className="w-4 h-4 text-emerald-700" />
            <span>Avaliações do App ({appFeedbacks.length})</span>
            {newAppFeedbacksCount > 0 && (
              <span className="px-1.5 py-0.5 bg-emerald-700 text-white text-[10px] font-extrabold rounded-full">
                {newAppFeedbacksCount}
              </span>
            )}
          </button>

          <button
            id="admin-tab-problem-reports"
            onClick={() => setActiveTab('problemas_app')}
            className={`flex items-center gap-2 px-4 py-3.5 text-xs font-bold transition-all border-b-2 cursor-pointer ${
              activeTab === 'problemas_app'
                ? 'border-amber-700 text-amber-900 bg-amber-50/50'
                : 'border-transparent text-stone-600 hover:text-stone-900 hover:bg-stone-50'
            }`}
          >
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <span>Problemas Relatados ({problemReports.length})</span>
            {newProblemReportsCount > 0 && (
              <span className="px-1.5 py-0.5 bg-amber-600 text-white text-[10px] font-extrabold rounded-full">
                {newProblemReportsCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('mapa')}
            className={`flex items-center gap-2 px-4 py-3.5 text-xs font-bold transition-all border-b-2 cursor-pointer ${
              activeTab === 'mapa'
                ? 'border-emerald-700 text-emerald-800 bg-emerald-50/40'
                : 'border-transparent text-stone-600 hover:text-stone-900 hover:bg-stone-50'
            }`}
          >
            <Map className="w-4 h-4" />
            <span>Mapa Geográfico</span>
          </button>

          <button
            onClick={() => setActiveTab('conta')}
            className={`flex items-center gap-2 px-4 py-3.5 text-xs font-bold transition-all border-b-2 cursor-pointer ${
              activeTab === 'conta'
                ? 'border-emerald-700 text-emerald-800 bg-emerald-50/40'
                : 'border-transparent text-stone-600 hover:text-stone-900 hover:bg-stone-50'
            }`}
          >
            <UserCog className="w-4 h-4" />
            <span>Minha Conta</span>
          </button>
        </div>
      </div>

      {/* TAB: VISÃO GERAL / RELATÓRIOS */}
      {activeTab === 'relatorios' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#F6F8FA] rounded-2xl p-4 sm:p-5 border border-stone-200 flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-blue-100/70 text-blue-700 flex items-center justify-center shrink-0">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[10px] text-stone-500 font-bold uppercase tracking-wider block">
                  Total de Usuários
                </span>
                <span className="text-2xl font-extrabold text-stone-900 leading-tight">{totalUsersCount}</span>
                <span className="text-[11px] text-stone-500 font-medium block mt-0.5">Cadastrados na plataforma</span>
              </div>
            </div>

            <div className="bg-[#F4F9F5] rounded-2xl p-4 sm:p-5 border border-stone-200 flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-emerald-100/70 text-emerald-700 flex items-center justify-center shrink-0">
                <Store className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[10px] text-stone-500 font-bold uppercase tracking-wider block">
                  Total de Vendedores
                </span>
                <span className="text-2xl font-extrabold text-stone-900 leading-tight">{totalSellersCount}</span>
                <span className="text-[11px] text-stone-500 font-medium block mt-0.5">Lojas e negócios locais</span>
              </div>
            </div>

            <div className="bg-[#FFFDF4] rounded-2xl p-4 sm:p-5 border border-stone-200 flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-amber-100/70 text-amber-700 flex items-center justify-center shrink-0">
                <Package className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[10px] text-stone-500 font-bold uppercase tracking-wider block">
                  Itens no Catálogo
                </span>
                <span className="text-2xl font-extrabold text-stone-900 leading-tight">{totalCatalogCount}</span>
                <span className="text-[11px] text-stone-500 font-medium block mt-0.5">Produtos e serviços ativos</span>
              </div>
            </div>

            <div className="bg-red-50/70 rounded-2xl p-4 sm:p-5 border border-red-200/80 flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-red-100 text-red-700 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[10px] text-stone-500 font-bold uppercase tracking-wider block">
                  Denúncias Pendentes
                </span>
                <span className="text-2xl font-extrabold text-red-700 leading-tight">{pendingReportsCount}</span>
                <span className="text-[11px] text-stone-500 font-medium block mt-0.5">
                  {reports.length} denúncia(s) no total
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Vendedores mais bem avaliados */}
            <div className="bg-white rounded-3xl p-6 border border-stone-200 shadow-2xs space-y-4">
              <h4 className="font-bold text-base font-serif text-stone-900">
                Vendedores Mais Acessados & Avaliados
              </h4>
              <div className="space-y-2.5 text-xs">
                {producers.map((prod) => (
                  <div key={prod.id} className="flex items-center justify-between p-3 bg-stone-50 rounded-xl border border-stone-100">
                    <div>
                      <div className="font-bold text-stone-900">{prod.farmName}</div>
                      <div className="text-[11px] text-stone-500">{prod.name}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold rounded-md">
                        ★ {prod.rating.toFixed(1)}
                      </span>
                      <span className="px-2 py-0.5 bg-stone-200 text-stone-700 text-[10px] font-bold rounded-md">
                        {prod.viewsCount || 0} visitas
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Itens em destaque no catálogo */}
            <div className="bg-white rounded-3xl p-6 border border-stone-200 shadow-2xs space-y-4">
              <h4 className="font-bold text-base font-serif text-stone-900">
                Destaques do Catálogo (Vendas & Cliques)
              </h4>

              {topProducts.length === 0 ? (
                <div className="p-8 bg-stone-50 rounded-2xl border border-stone-200 text-center text-xs text-stone-500">
                  Nenhum produto ou serviço cadastrado no catálogo ainda.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {topProducts.slice(0, 4).map((p, i) => (
                    <div
                      key={p.id}
                      className="p-3 bg-stone-50 rounded-2xl border border-stone-200 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-bold text-sm text-stone-400">#{i + 1}</span>
                        <img
                          src={p.images?.[0] || 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=400&q=80'}
                          alt={p.title}
                          className="w-10 h-10 object-cover rounded-lg shrink-0"
                        />
                        <div className="min-w-0">
                          <h6 className="font-bold text-xs text-stone-900 truncate">{p.title}</h6>
                          <p className="text-[10px] text-stone-500 truncate">{p.producerFarm}</p>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 bg-stone-200 text-stone-700 text-[10px] font-bold rounded-md shrink-0">
                        {p.ordersCount || 0} vendas • {p.clicksCount || 0} cliques
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB: DENÚNCIAS */}
      {activeTab === 'denuncias' && (
        <div className="bg-white rounded-3xl p-6 border border-stone-200 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-stone-100">
            <div>
              <h3 className="font-bold text-stone-900 text-base font-serif flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-red-600" />
                <span>Moderação de Denúncias de Golpe e Atividades Suspeitas</span>
              </h3>
              <p className="text-xs text-stone-500">
                Analise relatos enviados por consumidores através dos perfis dos vendedores.
              </p>
            </div>
            <span className="text-xs font-bold text-stone-600">{reports.length} registro(s)</span>
          </div>

          {reports.length === 0 ? (
            <div className="text-center py-12 bg-stone-50 rounded-2xl border border-stone-200 text-stone-500 space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <p className="text-sm font-bold text-stone-700">Nenhuma denúncia registrada até o momento</p>
              <p className="text-xs text-stone-500">
                Quando um consumidor denunciar um vendedor, o relato aparecerá aqui para verificação.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {reports.map((rep) => (
                <div key={rep.id} className="p-4 rounded-2xl border border-stone-200 bg-stone-50/70 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                          rep.status === 'resolvido'
                            ? 'bg-emerald-100 text-emerald-800'
                            : rep.status === 'analisado'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {rep.status}
                      </span>
                      <span className="text-xs font-bold text-stone-900">{rep.farmName}</span>
                      <span className="text-xs text-stone-500">({rep.producerName})</span>
                    </div>
                    <span className="text-[11px] text-stone-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(rep.createdAt).toLocaleString('pt-BR')}
                    </span>
                  </div>

                  <div className="text-xs space-y-1">
                    <div>
                      <strong className="text-red-700">Motivo:</strong>{' '}
                      <span className="font-semibold text-stone-800">{REASON_LABELS[rep.reason]}</span>
                    </div>
                    <p className="text-stone-700 bg-white p-3 rounded-xl border border-stone-200">
                      {rep.description}
                    </p>
                    <div className="text-[11px] text-stone-500 pt-1">
                      Denunciante: <strong>{rep.reporterName}</strong>
                      {rep.reporterEmail ? ` (${rep.reporterEmail})` : ''}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2 border-t border-stone-200">
                    <button
                      type="button"
                      onClick={() => onUpdateReportStatus(rep.id, 'analisado')}
                      className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold rounded-lg cursor-pointer"
                    >
                      Marcar em Análise
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateReportStatus(rep.id, 'resolvido')}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold rounded-lg cursor-pointer"
                    >
                      Marcar Resolvido
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: USUÁRIOS */}
      {activeTab === 'usuarios' && (
        <div className="bg-white rounded-3xl p-6 border border-stone-200 shadow-2xs space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-stone-100">
            <div>
              <h3 className="font-bold text-stone-900 text-base font-serif">
                Gestão de Usuários Cadastrados ({users.length})
              </h3>
              <p className="text-xs text-stone-500">
                Visualize todos os consumidores, vendedores e administradores cadastrados na plataforma.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Buscar por nome, email, CPF, telefone ou bairro..."
                className="px-3.5 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-800 sm:min-w-[260px]"
              />
              {onRefreshUsers && (
                <button
                  type="button"
                  onClick={handleRefreshUsersClick}
                  disabled={isRefreshingUsers}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingUsers ? 'animate-spin' : ''}`} />
                  <span>Atualizar</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `Todos (${users.length})` },
                  { id: 'consumer', label: `Consumidores (${users.filter((u) => u.role === 'consumer').length})` },
                  { id: 'producer', label: `Vendedores (${users.filter((u) => u.role === 'producer').length})` },
                  { id: 'admin', label: `Administradores (${users.filter((u) => u.role === 'admin').length})` },
                ] as const
              ).map((filterOpt) => (
                <button
                  key={filterOpt.id}
                  type="button"
                  onClick={() => setUserRoleFilter(filterOpt.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    userRoleFilter === filterOpt.id
                      ? 'bg-stone-900 text-white'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {filterOpt.label}
                </button>
              ))}
            </div>

            {userActionNotice && (
              <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold">
                <span>{userActionNotice}</span>
                <button
                  type="button"
                  onClick={() => setUserActionNotice('')}
                  className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
                  aria-label="Fechar aviso"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {filteredUsers.length === 0 ? (
            <div className="text-center py-10 bg-stone-50 rounded-2xl border border-stone-200 text-xs text-stone-500">
              Nenhum usuário encontrado com os filtros atuais.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-200 text-stone-400 uppercase text-[10px] tracking-wider">
                    <th className="py-2.5 px-3">Nome / Usuário</th>
                    <th className="py-2.5 px-3">Telefone / CPF</th>
                    <th className="py-2.5 px-3">Papel</th>
                    <th className="py-2.5 px-3">Bairro</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-stone-50/80">
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          <AvatarDisplay
                            src={u.avatar}
                            bgColor={u.avatarBgColor}
                            name={u.name}
                            className="w-8 h-8 rounded-full shrink-0"
                            textClassName="text-xs"
                          />
                          <div>
                            <div className="font-bold text-stone-900 flex items-center gap-1.5">
                              <span>{u.name}</span>
                              {u.id === currentUser.id && (
                                <span className="px-1.5 py-0.5 bg-stone-200 text-stone-700 text-[9px] font-bold rounded-md">
                                  Você
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-stone-500">{u.email || '—'}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-stone-600 text-[11px] space-y-0.5">
                        <div className="flex items-center gap-1 text-stone-700">
                          <Phone className="w-3 h-3 text-stone-400" />
                          <span>{u.phone || '—'}</span>
                        </div>
                        {u.cpf && <div className="font-mono text-[10px] text-stone-400">CPF: {u.cpf}</div>}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            u.role === 'admin'
                              ? 'bg-purple-100 text-purple-800'
                              : u.role === 'producer'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          {u.role === 'admin' ? 'Administrador' : u.role === 'producer' ? 'Vendedor' : 'Consumidor'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-stone-600">{u.neighborhood || 'Queimados'}</td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold rounded-md ${
                            u.status === 'bloqueado'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {u.status || 'ativo'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right">
                        {u.id === currentUser.id ? (
                          <span className="text-[11px] text-stone-400 italic">Conta atual</span>
                        ) : (
                          <div className="inline-flex items-center justify-end gap-3 flex-wrap">
                            <button
                              type="button"
                              onClick={() => {
                                const nextRole: AppUser['role'] = u.role === 'admin' ? 'consumer' : 'admin';
                                onSaveUser({
                                  ...u,
                                  role: nextRole,
                                });
                              }}
                              className={`text-[11px] font-bold underline cursor-pointer ${
                                u.role === 'admin'
                                  ? 'text-amber-700 hover:text-amber-900'
                                  : 'text-purple-700 hover:text-purple-900'
                              }`}
                            >
                              {u.role === 'admin' ? 'Remover Admin' : 'Tornar Admin'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const updated: AppUser = {
                                  ...u,
                                  status: u.status === 'bloqueado' ? 'ativo' : 'bloqueado',
                                };
                                onSaveUser(updated);
                              }}
                              className="text-[11px] font-bold text-stone-600 hover:text-stone-900 underline cursor-pointer"
                            >
                              {u.status === 'bloqueado' ? 'Ativar' : 'Bloquear'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteUser(u)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg text-[11px] font-bold transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Deletar</span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Modal de confirmação de exclusão de usuário */}
          {confirmDeleteUser && (
            <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-stone-200 shadow-xl space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-red-700">
                    <div className="w-10 h-10 rounded-2xl bg-red-100 flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-stone-900 text-base">Confirmar exclusão de usuário</h4>
                      <p className="text-xs text-stone-500">Esta ação é permanente e não pode ser desfeita.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteUser(null)}
                    className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer"
                    aria-label="Fechar modal"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-3.5 bg-stone-50 rounded-2xl border border-stone-200 text-xs space-y-1">
                  <p className="font-bold text-stone-900">{confirmDeleteUser.name}</p>
                  <p className="text-stone-600">{confirmDeleteUser.email}</p>
                  <p className="text-stone-500">
                    Tipo:{' '}
                    <strong>
                      {confirmDeleteUser.role === 'admin'
                        ? 'Administrador'
                        : confirmDeleteUser.role === 'producer'
                        ? 'Vendedor'
                        : 'Consumidor'}
                    </strong>
                  </p>
                </div>

                {confirmDeleteUser.role === 'producer' && (
                  <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
                    Atenção: como este usuário é vendedor, a loja, os produtos e os stories vinculados também serão removidos.
                  </p>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteUser(null)}
                    disabled={isDeletingUser}
                    className="px-4 py-2 rounded-xl border border-stone-200 text-stone-700 hover:bg-stone-100 text-xs font-bold cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDeleteUser}
                    disabled={isDeletingUser}
                    className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {isDeletingUser ? 'Excluindo...' : 'Excluir Usuário'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: VENDEDORES */}
      {activeTab === 'vendedores' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {producers.map((prod) => (
            <div key={prod.id} className="bg-white rounded-3xl p-6 border border-stone-200 shadow-2xs space-y-3">
              <div className="flex items-center gap-3">
                <AvatarDisplay
                  src={prod.avatar}
                  bgColor={prod.avatarBgColor}
                  name={prod.name || prod.farmName}
                  className="w-14 h-14 rounded-2xl shrink-0"
                  textClassName="text-lg"
                />
                <div>
                  <h4 className="font-bold text-sm text-stone-900">{prod.farmName}</h4>
                  <p className="text-xs text-stone-500">{prod.name}</p>
                  <p className="text-[11px] text-emerald-700 font-bold mt-0.5">
                    {prod.location.address} • {prod.location.neighborhood}
                  </p>
                </div>
              </div>
              <p className="text-xs text-stone-600 line-clamp-2">{prod.bio}</p>
              <div className="pt-2 flex justify-between items-center text-xs text-stone-500 border-t border-stone-100">
                <span>Avaliação: ★ {prod.rating.toFixed(1)}</span>
                <span>WhatsApp: {prod.phone}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB: PRODUTOS / CATÁLOGO */}
      {activeTab === 'produtos' && (
        <div className="bg-white rounded-3xl p-6 border border-stone-200 shadow-2xs space-y-4">
          <h3 className="font-bold text-stone-900 text-base font-serif">Moderação do Catálogo Local</h3>
          {products.length === 0 ? (
            <div className="p-8 text-center text-xs text-stone-500 bg-stone-50 rounded-2xl border border-stone-200">
              Nenhum produto ou serviço cadastrado no catálogo ainda.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {products.map((p) => (
                <div key={p.id} className="p-4 bg-stone-50 rounded-2xl border border-stone-200 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img src={p.images?.[0]} alt={p.title} className="w-12 h-12 object-cover rounded-xl shrink-0" />
                    <div className="min-w-0">
                      <h5 className="font-bold text-xs text-stone-900 truncate">{p.title}</h5>
                      <p className="text-[10px] text-stone-500 truncate">{p.producerFarm}</p>
                      <p className="text-xs font-bold text-emerald-800">
                        R$ {p.price.toFixed(2).replace('.', ',')} /{p.unit}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => onDeleteProduct(p.id)}
                    className="p-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg cursor-pointer shrink-0"
                    title="Remover item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: CATEGORIAS */}
      {activeTab === 'categorias' && (
        <div className="bg-white rounded-3xl p-6 border border-stone-200 shadow-2xs space-y-4">
          <h3 className="font-bold text-stone-900 text-base font-serif">Categorias do Catálogo</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {categories.map((c) => (
              <div key={c.id} className="p-4 bg-stone-50 rounded-2xl border border-stone-200 flex items-center justify-between">
                <div>
                  <h5 className="font-bold text-xs text-stone-900">{c.name}</h5>
                  <p className="text-[10px] text-stone-500">ID: {c.id}</p>
                </div>
                <span className="px-2.5 py-1 bg-stone-200 text-stone-800 text-xs font-bold rounded-lg">
                  {products.filter((p) => c.id === 'todos' || p.category === c.id).length} itens
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: SELOS */}
      {activeTab === 'selos' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {seals.map((s) => (
            <div key={s.id} className="bg-white rounded-3xl p-6 border border-stone-200 shadow-2xs space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center">
                  <Award className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-bold text-xs text-stone-900">{s.title}</h4>
                  <span className="px-2 py-0.5 bg-stone-100 text-stone-700 text-[9px] font-bold uppercase rounded-md">
                    {s.badge}
                  </span>
                </div>
              </div>
              <p className="text-xs text-stone-600 leading-relaxed">{s.description}</p>
              <div className="text-[10px] text-emerald-800 font-bold pt-2 border-t border-stone-100">
                Atribuído a {s.activeCount} lojas em Queimados
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB: AVALIAÇÕES */}
      {activeTab === 'avaliacoes' && (
        <div className="space-y-3">
          {reviews.map((r) => (
            <div key={r.id} className="bg-white rounded-2xl p-5 border border-stone-200 shadow-2xs space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <span className="font-bold text-xs text-stone-900">{r.authorName}</span>
                  <span className="text-[11px] text-stone-500 ml-2">
                    avaliou <strong>{r.productTitle ? `${r.productTitle} (${r.producerName})` : r.producerName}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-1 text-amber-500 font-bold text-xs">
                  <Star className="w-3.5 h-3.5 fill-amber-400" />
                  <span>{r.rating}.0</span>
                </div>
              </div>
              <p className="text-xs text-stone-700 italic">"{r.comment}"</p>
              {r.photos && r.photos.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {r.photos.map((photo, idx) => (
                    <img
                      key={idx}
                      src={photo}
                      alt="Foto da avaliação"
                      className="w-16 h-16 rounded-xl object-cover border border-stone-200"
                    />
                  ))}
                </div>
              )}
              <div className="text-[10px] text-stone-400">{r.date}</div>
            </div>
          ))}
        </div>
      )}

      {/* TAB: AVALIAÇÕES DO APP (CONFIDENCIAL - APENAS ADMIN) */}
      {activeTab === 'app_feedbacks' && (
        <div className="bg-white rounded-3xl p-6 border border-stone-200 shadow-2xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-stone-100">
            <div className="space-y-1">
              <h3 className="font-bold text-stone-900 text-base font-serif flex items-center gap-2">
                <Lock className="w-4 h-4 text-emerald-700" />
                <span>Avaliações, Experiências e Sugestões do Aplicativo</span>
              </h3>
              <p className="text-xs text-stone-500">
                Respostas enviadas por usuários logados. Conteúdo privado, visível exclusivamente ao administrador.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 bg-stone-100 p-1 rounded-xl">
              {(['todos', 'novo', 'lido', 'analisado'] as const).map((statusKey) => (
                <button
                  key={statusKey}
                  type="button"
                  onClick={() => setFeedbackFilter(statusKey)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-colors cursor-pointer ${
                    feedbackFilter === statusKey
                      ? 'bg-white text-stone-900 shadow-2xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {statusKey === 'todos' ? `Todos (${appFeedbacks.length})` : statusKey}
                </button>
              ))}
            </div>
          </div>

          {/* Summary Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200">
              <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                Total de Respostas
              </div>
              <div className="text-2xl font-extrabold text-stone-900 mt-0.5">{appFeedbacks.length}</div>
            </div>
            <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200/80">
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                Nota Média do Aplicativo
              </div>
              <div className="text-2xl font-extrabold text-stone-900 mt-0.5 flex items-center gap-1.5">
                <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
                <span>{averageAppRating}</span>
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200/80">
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                Novas / Não Lidas
              </div>
              <div className="text-2xl font-extrabold text-emerald-800 mt-0.5">{newAppFeedbacksCount}</div>
            </div>
          </div>

          {filteredAppFeedbacks.length === 0 ? (
            <div className="text-center py-12 bg-stone-50 rounded-2xl border border-stone-200 text-stone-500 space-y-2">
              <MessageSquarePlus className="w-9 h-9 text-stone-400 mx-auto" />
              <p className="text-sm font-bold text-stone-700">
                Nenhuma avaliação do aplicativo encontrada
              </p>
              <p className="text-xs text-stone-500">
                Quando usuários logados avaliarem o aplicativo na aba "Avaliar Aplicativo", as respostas aparecerão aqui.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredAppFeedbacks.map((fb) => (
                <div
                  key={fb.id}
                  className="p-5 rounded-2xl border border-stone-200 bg-stone-50/60 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-stone-200/70">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <strong className="text-stone-900 text-sm">{fb.userName}</strong>
                        <span className="text-stone-400">·</span>
                        <span className="text-stone-600">{fb.userEmail}</span>
                        <span className="text-stone-400">·</span>
                        <span className="font-semibold text-stone-700">
                          {fb.userRole === 'producer' ? 'Vendedor' : fb.userRole === 'admin' ? 'Administrador' : 'Consumidor'}
                        </span>
                        {fb.userNeighborhood && (
                          <>
                            <span className="text-stone-400">·</span>
                            <span className="text-stone-500">{fb.userNeighborhood}</span>
                          </>
                        )}
                      </div>
                      <div className="text-[11px] text-stone-500 mt-1">
                        Enviado em {new Date(fb.createdAt).toLocaleString('pt-BR')} · Status:{' '}
                        <strong
                          className={
                            fb.status === 'novo'
                              ? 'text-emerald-700'
                              : fb.status === 'lido'
                              ? 'text-amber-700'
                              : 'text-stone-700'
                          }
                        >
                          {fb.status}
                        </strong>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 self-start sm:self-center">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`w-4 h-4 ${
                            star <= fb.rating ? 'text-amber-400 fill-amber-400' : 'text-stone-300'
                          }`}
                        />
                      ))}
                      <span className="text-xs font-bold text-stone-800 ml-1">{fb.rating}.0</span>
                    </div>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500 mb-1">
                        Relato de Experiência
                      </div>
                      <p className="text-stone-800 bg-white p-3 rounded-xl border border-stone-200 leading-relaxed">
                        {fb.experience}
                      </p>
                    </div>

                    {fb.comment && (
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500 mb-1">
                          Comentários
                        </div>
                        <p className="text-stone-700 bg-white p-3 rounded-xl border border-stone-200 leading-relaxed">
                          {fb.comment}
                        </p>
                      </div>
                    )}

                    {fb.suggestion && (
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 mb-1">
                          Sugestões de Melhoria
                        </div>
                        <p className="text-stone-800 bg-emerald-50/40 p-3 rounded-xl border border-emerald-200/80 leading-relaxed">
                          {fb.suggestion}
                        </p>
                      </div>
                    )}
                  </div>

                  {onUpdateAppFeedbackStatus && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-stone-200/80">
                      {fb.status !== 'lido' && (
                        <button
                          type="button"
                          onClick={() => onUpdateAppFeedbackStatus(fb.id, 'lido')}
                          className="px-3 py-1.5 bg-stone-700 hover:bg-stone-800 text-white text-[11px] font-bold rounded-lg cursor-pointer transition-colors"
                        >
                          Marcar como Lido
                        </button>
                      )}
                      {fb.status !== 'analisado' && (
                        <button
                          type="button"
                          onClick={() => onUpdateAppFeedbackStatus(fb.id, 'analisado')}
                          className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold rounded-lg cursor-pointer transition-colors"
                        >
                          Marcar como Analisado
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: PROBLEMAS RELATADOS DO APLICATIVO (EXCLUSIVO DO ADMIN) */}
      {activeTab === 'problemas_app' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200 shadow-2xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-100">
            <div>
              <h3 className="font-bold text-stone-900 text-base font-serif flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
                <span>Problemas Relatados no Aplicativo</span>
              </h3>
              <p className="text-xs text-stone-500 mt-1 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-stone-400" />
                <span>Mensagens enviadas pelo botão "Relatar Problema". Visíveis exclusivamente no painel do administrador.</span>
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(['todos', 'novo', 'em_analise', 'resolvido'] as const).map((statusKey) => (
                <button
                  key={statusKey}
                  type="button"
                  onClick={() => setProblemFilter(statusKey)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors cursor-pointer ${
                    problemFilter === statusKey
                      ? 'bg-[#1B2820] text-white'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {statusKey === 'todos'
                    ? `Todos (${problemReports.length})`
                    : statusKey === 'novo'
                    ? 'Novos'
                    : statusKey === 'em_analise'
                    ? 'Em Análise'
                    : 'Resolvidos'}
                </button>
              ))}
            </div>
          </div>

          {filteredProblemReports.length === 0 ? (
            <div className="text-center py-12 space-y-2">
              <AlertTriangle className="w-10 h-10 text-stone-300 mx-auto" />
              <p className="text-sm font-bold text-stone-700">
                Nenhum relato de problema encontrado
              </p>
              <p className="text-xs text-stone-500">
                Quando os usuários clicarem em "Relatar Problema" no rodapé do aplicativo, as mensagens aparecerão aqui.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredProblemReports.map((pr) => (
                <div
                  key={pr.id}
                  className="p-5 rounded-2xl border border-stone-200 bg-stone-50/70 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-stone-200/70">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <strong className="text-stone-900 text-sm">{pr.reporterName}</strong>
                        {pr.reporterEmail && (
                          <>
                            <span className="text-stone-400">·</span>
                            <span className="text-stone-600">{pr.reporterEmail}</span>
                          </>
                        )}
                        <span className="text-stone-400">·</span>
                        <span className="font-semibold text-stone-700">
                          {pr.reporterRole === 'producer'
                            ? 'Vendedor'
                            : pr.reporterRole === 'consumer'
                            ? 'Consumidor'
                            : pr.reporterRole === 'admin'
                            ? 'Administrador'
                            : 'Visitante'}
                        </span>
                      </div>
                      <div className="text-[11px] text-stone-500 mt-1 flex flex-wrap items-center gap-2">
                        <span>Enviado em {new Date(pr.createdAt).toLocaleString('pt-BR')}</span>
                        {pr.pageContext && (
                          <>
                            <span>·</span>
                            <span>Tela: <strong className="text-stone-700">{pr.pageContext}</strong></span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                      <span className="px-2.5 py-1 bg-amber-50 text-amber-900 border border-amber-200 rounded-lg text-[10px] font-bold">
                        {PROBLEM_CATEGORY_LABELS[pr.category] || 'Outro problema'}
                      </span>
                      <span
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase ${
                          pr.status === 'novo'
                            ? 'bg-red-100 text-red-800'
                            : pr.status === 'em_analise'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {pr.status === 'novo'
                          ? 'Novo'
                          : pr.status === 'em_analise'
                          ? 'Em Análise'
                          : 'Resolvido'}
                      </span>
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500 mb-1">
                      Descrição do Problema
                    </div>
                    <p className="text-xs sm:text-sm text-stone-800 bg-white p-3.5 rounded-xl border border-stone-200 leading-relaxed whitespace-pre-line">
                      {pr.description}
                    </p>
                  </div>

                  {onUpdateProblemReportStatus && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-stone-200/80">
                      {pr.status !== 'em_analise' && (
                        <button
                          type="button"
                          onClick={() => onUpdateProblemReportStatus(pr.id, 'em_analise')}
                          className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold rounded-lg cursor-pointer transition-colors"
                        >
                          Marcar Em Análise
                        </button>
                      )}
                      {pr.status !== 'resolvido' && (
                        <button
                          type="button"
                          onClick={() => onUpdateProblemReportStatus(pr.id, 'resolvido')}
                          className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold rounded-lg cursor-pointer transition-colors"
                        >
                          Marcar como Resolvido
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: MAPA GEOGRÁFICO */}
      {activeTab === 'mapa' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-stone-900 text-base font-serif">Mapeamento de Vendedores em Queimados, RJ</h3>
              <p className="text-xs text-stone-500">Distribuição local das lojas e empreendimentos cadastrados.</p>
            </div>
            <span className="px-3 py-1 bg-emerald-100 text-emerald-800 font-bold text-xs rounded-full">
              Queimados • RJ
            </span>
          </div>

          <div className="bg-stone-100 rounded-2xl p-8 border border-stone-200 min-h-[280px] flex flex-col items-center justify-center relative overflow-hidden text-center space-y-4">
            <div className="flex flex-wrap items-center justify-center gap-4 relative z-10">
              {producers.map((p) => (
                <div key={p.id} className="p-4 bg-white rounded-2xl border border-stone-300 shadow-xs text-left max-w-xs">
                  <div className="flex items-center gap-2 text-[#D35400] font-bold text-xs">
                    <MapPin className="w-4 h-4" />
                    <span>{p.farmName}</span>
                  </div>
                  <p className="text-[11px] text-stone-500 mt-1">
                    {p.location.address} • {p.location.neighborhood}
                  </p>
                  <p className="text-[10px] text-emerald-700 font-bold mt-1">{p.specialty}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: MINHA CONTA */}
      {activeTab === 'conta' && (
        <AccountSettingsTab
          currentUser={currentUser}
          accentColor="dark"
          onUserUpdated={(updated) => onUserUpdated?.(updated)}
          onAccountDeleted={() => onAccountDeleted?.()}
        />
      )}
    </div>
  );
};
