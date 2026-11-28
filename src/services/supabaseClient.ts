import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Producer, Product, Order, ReviewItem, ProducerStory, StoryComment, ChatMessage, AppUser, SealItem, CategoryDef, AppFeedback, AppProblemReport } from '../types';
import { StorageService, buildProducerFromUser, reconcileProducersWithUsers } from './storage';
import { formatWhatsappWith55 } from '../utils/phone';

// Obtém as variáveis de ambiente Vite ou a configuração pública injetada em runtime pelo servidor publicado
const runtimePublicConfig =
  typeof window !== 'undefined'
    ? (window as { __CONEQTA_PUBLIC_CONFIG__?: { url?: string; anonKey?: string } }).__CONEQTA_PUBLIC_CONFIG__
    : undefined;
const rawSupabaseUrl = (import.meta.env.VITE_SUPABASE_URL || runtimePublicConfig?.url || '').trim();
const supabaseUrl = rawSupabaseUrl.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || runtimePublicConfig?.anonKey || '').trim();

export const isSupabaseConfigured = (): boolean => {
  const lowerUrl = supabaseUrl.toLowerCase();
  const lowerKey = supabaseAnonKey.toLowerCase();
  return Boolean(
    lowerUrl &&
    lowerKey &&
    lowerUrl.startsWith('https://') &&
    !lowerUrl.includes('seu-projeto') &&
    !lowerUrl.includes('seu-id-do-projeto') &&
    !lowerKey.includes('sua-chave')
  );
};

// Cliente Supabase instanciado caso as credenciais estejam disponíveis
export const supabase: SupabaseClient | null = isSupabaseConfigured()
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isValidUuid(value?: string | null): value is string {
  return Boolean(value && UUID_REGEX.test(value.trim()));
}

function mapSupabaseProfileToAppUser(prof: any, fallback: Partial<AppUser> = {}): AppUser {
  const role = (prof?.role || fallback.role || 'consumer') as AppUser['role'];
  const id = prof?.id || fallback.id || '';
  const producerId =
    prof?.producer_id ||
    fallback.producerId ||
    fallback.farmId ||
    (role === 'producer' && id ? `prod_${id}` : undefined);

  return {
    id,
    name: prof?.name || fallback.name || prof?.email?.split('@')[0] || 'Usuário',
    email: (prof?.email || fallback.email || '').toLowerCase(),
    cpf: prof?.cpf ?? fallback.cpf ?? undefined,
    phone: prof?.phone ?? fallback.phone ?? '',
    role,
    city: prof?.city || fallback.city || 'Queimados',
    neighborhood: prof?.neighborhood || fallback.neighborhood || 'Queimados',
    avatar: prof?.avatar !== undefined && prof?.avatar !== null ? prof.avatar : (fallback.avatar || ''),
    avatarBgColor: prof?.avatar_bg_color || fallback.avatarBgColor || '#4E553D',
    coverBgColor: prof?.cover_bg_color || fallback.coverBgColor || '#1F6B38',
    farmName: prof?.farm_name || fallback.farmName || (role === 'producer' ? `Loja de ${prof?.name || fallback.name || 'Vendedor'}` : undefined),
    producerId,
    farmId: producerId,
    status: prof?.status || fallback.status || 'ativo',
    verified: Boolean(prof?.verified ?? fallback.verified ?? true),
    createdAt: prof?.created_at
      ? new Date(prof.created_at).toLocaleDateString('pt-BR')
      : fallback.createdAt || '',
  };
}

// ==============================================================================
// 1. SERVIÇO DE AUTENTICAÇÃO E PERFIS
// ==============================================================================
function translateSupabaseAuthError(message?: string): string {
  const msg = String(message || '').toLowerCase();
  if (msg.includes('already registered') || msg.includes('already exists') || msg.includes('email_exists')) {
    return 'Este e-mail já está cadastrado no ConeQta. Faça login na aba "Fazer Login".';
  }
  if (msg.includes('is invalid') || msg.includes('invalid email') || msg.includes('unable to validate email')) {
    return 'Endereço de e-mail inválido para cadastro. Use um e-mail real válido (ex: seunome@gmail.com).';
  }
  if (msg.includes('email not confirmed')) {
    return 'Seu e-mail ainda aguarda confirmação no Supabase. Desative "Confirm email" em Authentication > Providers > Email no painel do Supabase ou confirme pelo link enviado.';
  }
  if (msg.includes('invalid login credentials')) {
    return 'E-mail ou senha incorretos, ou conta ainda não cadastrada no Supabase.';
  }
  if (msg.includes('database error saving new user')) {
    return 'Erro no banco de dados Supabase ao criar o perfil. Execute o script supabase/schema.sql completo no SQL Editor do Supabase.';
  }
  if (msg.includes('signups not allowed') || msg.includes('signup_disabled')) {
    return 'Novos cadastros estão desativados no painel Authentication do Supabase.';
  }
  if (msg.includes('rate limit') || msg.includes('only request this after') || msg.includes('too many requests')) {
    return 'Muitas tentativas seguidas. Aguarde alguns segundos e tente novamente.';
  }
  if (msg.includes('failed to fetch') || msg.includes('network')) {
    return 'Falha de conexão com o servidor de autenticação. Verifique sua internet ou as variáveis do Supabase.';
  }
  if (msg.includes('password')) {
    return 'A senha não atende aos requisitos mínimos (mínimo de 6 caracteres).';
  }
  return message || 'Erro ao comunicar com o serviço de autenticação.';
}

export const authService = {
  async signUp(email: string, password: string, userData: Partial<AppUser>) {
    if (!supabase) {
      const newUser: AppUser = {
        id: userData.id || `usr_${Date.now()}`,
        email,
        name: userData.name || email.split('@')[0],
        cpf: userData.cpf,
        role: userData.role || 'consumer',
        city: userData.city || 'Queimados',
        neighborhood: userData.neighborhood || 'Centro',
        phone: userData.phone || '',
        verified: true,
        createdAt: new Date().toISOString(),
        producerId: userData.producerId,
        farmId: userData.farmId,
        farmName: userData.farmName,
        avatar: userData.avatar || '',
        avatarBgColor: userData.avatarBgColor || '#4E553D',
        coverBgColor: userData.coverBgColor || '#1F6B38',
      };
      StorageService.saveUser(newUser);
      StorageService.setCurrentUser(newUser);
      return { user: newUser, error: null, emailSent: false, needsEmailConfirmation: false };
    }

    try {
      const role = userData.role === 'producer' ? 'producer' : 'consumer';
      const canonicalProducerIdHint =
        role === 'producer' ? (userData.producerId || userData.farmId || null) : null;

      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          data: {
            name: userData.name,
            cpf: userData.cpf || null,
            role,
            phone: userData.phone || '',
            city: userData.city || 'Queimados',
            neighborhood: userData.neighborhood || 'Queimados',
            avatar: userData.avatar || '',
            avatar_bg_color: userData.avatarBgColor || '#4E553D',
            cover_bg_color: userData.coverBgColor || '#1F6B38',
            farm_name: userData.farmName || null,
            producer_id: canonicalProducerIdHint,
          }
        }
      });

      if (error) {
        return {
          user: null,
          error: translateSupabaseAuthError(error.message),
          emailSent: false,
          needsEmailConfirmation: false,
        };
      }

      if (data.user) {
        // Supabase Auth returns identities: [] when an email is already registered and confirmation is enabled
        if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          return {
            user: null,
            error: 'Este e-mail já está cadastrado no ConeQta. Faça login para acessar sua conta.',
            emailSent: false,
            needsEmailConfirmation: false,
          };
        }

        const canonicalProducerId =
          role === 'producer' ? `prod_${data.user.id}` : userData.producerId;

        // If session is immediately active, persist full profile fields cleanly
        if (data.session) {
          await supabase.from('profiles').upsert({
            id: data.user.id,
            email: email.trim().toLowerCase(),
            name: userData.name || email.split('@')[0],
            cpf: userData.cpf || null,
            phone: userData.phone || '',
            role,
            city: userData.city || 'Queimados',
            neighborhood: userData.neighborhood || 'Queimados',
            avatar: userData.avatar || '',
            avatar_bg_color: userData.avatarBgColor || '#4E553D',
            cover_bg_color: userData.coverBgColor || '#1F6B38',
            farm_name: userData.farmName || null,
            producer_id: canonicalProducerId || null,
            verified: true,
            status: 'ativo',
          });
        }

        const { data: profile } = data.session
          ? await supabase.from('profiles').select('*').eq('id', data.user.id).single()
          : { data: null };

        const mappedUser = mapSupabaseProfileToAppUser(
          profile || { id: data.user.id, email: data.user.email },
          {
            ...userData,
            id: data.user.id,
            email: email.trim().toLowerCase(),
            producerId: canonicalProducerId,
            farmId: canonicalProducerId,
          }
        );

        return {
          user: mappedUser,
          error: null,
          emailSent: false,
          needsEmailConfirmation: !data.session,
        };
      }
      return { user: null, error: 'Erro inesperado no cadastro.', emailSent: false, needsEmailConfirmation: false };
    } catch (err: any) {
      return {
        user: null,
        error: translateSupabaseAuthError(err?.message),
        emailSent: false,
        needsEmailConfirmation: false,
      };
    }
  },

  async signIn(email: string, password: string) {
    if (!supabase) {
      const users = StorageService.getUsers();
      const user = users.find(u => u.email.toLowerCase() === email.toLowerCase());
      if (user) {
        StorageService.setCurrentUser(user);
        return { user, error: null };
      }
      return { user: null, error: 'Credenciais inválidas ou usuário não encontrado' };
    }

    try {
      const cleanEmail = email.trim().toLowerCase();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password
      });

      if (error) return { user: null, error: translateSupabaseAuthError(error.message) };

      if (data.user) {
        let { data: profile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', data.user.id)
          .single();

        // Auto-heal missing public.profiles row (e.g., if user registered before schema.sql ran)
        if (!profile) {
          const meta = data.user.user_metadata || {};
          const safeRole = meta.role === 'producer' ? 'producer' : 'consumer';
          const canonicalProdId = safeRole === 'producer' ? (meta.producer_id || `prod_${data.user.id}`) : null;
          const { data: healed } = await supabase
            .from('profiles')
            .upsert({
              id: data.user.id,
              email: (data.user.email || cleanEmail).toLowerCase(),
              name: meta.name || cleanEmail.split('@')[0],
              cpf: meta.cpf || null,
              phone: meta.phone || '',
              role: safeRole,
              city: meta.city || 'Queimados',
              neighborhood: meta.neighborhood || 'Queimados',
              avatar: meta.avatar || '',
              avatar_bg_color: meta.avatar_bg_color || '#4E553D',
              cover_bg_color: meta.cover_bg_color || '#1F6B38',
              farm_name: meta.farm_name || null,
              producer_id: canonicalProdId,
              verified: true,
              status: 'ativo',
            })
            .select('*')
            .single();
          if (healed) {
            profile = healed;
          }
        }

        const mapped = mapSupabaseProfileToAppUser(
          profile || { id: data.user.id, email: data.user.email, ...data.user.user_metadata }
        );

        if (mapped.status === 'bloqueado') {
          await supabase.auth.signOut();
          return { user: null, error: 'Esta conta está temporariamente bloqueada pelo administrador.' };
        }

        const synced = StorageService.mergeSyncedUsers([mapped]);
        const mergedUser = synced.find((u) => u.id === mapped.id) || mapped;
        StorageService.setCurrentUser(mergedUser);
        return { user: mergedUser, error: null };
      }
      return { user: null, error: 'Credenciais inválidas.' };
    } catch (err: any) {
      return { user: null, error: translateSupabaseAuthError(err?.message) };
    }
  },

  async signOut() {
    if (supabase) {
      await supabase.auth.signOut();
    }
    StorageService.logout();
  },

  async getCurrentSessionUser(): Promise<AppUser | null> {
    if (!supabase) {
      return StorageService.getCurrentUser();
    }

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        return StorageService.getCurrentUser();
      }
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .maybeSingle();

      if (profileError) {
        return StorageService.getCurrentUser();
      }

      // If Supabase Auth session exists but profile was permanently deleted, sign out immediately
      if (!profile) {
        await supabase.auth.signOut().catch(() => {});
        StorageService.logout();
        return null;
      }

      const mapped = mapSupabaseProfileToAppUser(profile);
      if (mapped.status === 'bloqueado') {
        await supabase.auth.signOut();
        StorageService.logout();
        return null;
      }

      const synced = StorageService.mergeSyncedUsers([mapped]);
      const mergedUser = synced.find((u) => u.id === mapped.id) || mapped;
      StorageService.setCurrentUser(mergedUser);
      return mergedUser;
    } catch {
      return StorageService.getCurrentUser();
    }
  },

  async updateUserProfile(user: AppUser): Promise<boolean> {
    StorageService.saveUser(user);
    const currentSessionUser = StorageService.getCurrentUser();
    if (currentSessionUser && currentSessionUser.id === user.id) {
      StorageService.setCurrentUser(user);
    }

    const { password: _pw, ...safeUserPayload } = user;
    try {
      await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(safeUserPayload),
      });
    } catch {
      // Best-effort API sync
    }

    if (!supabase) {
      return true;
    }

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const targetId = session?.user?.id || user.id;

      // Local-only legacy IDs cannot match UUID column in Supabase profiles
      if (!isValidUuid(targetId)) {
        return true;
      }

      const basePayload = {
        name: user.name,
        cpf: user.cpf || null,
        phone: user.phone || '',
        city: user.city || 'Queimados',
        neighborhood: user.neighborhood || 'Queimados',
        avatar: user.avatar || '',
        farm_name: user.farmName || null,
        producer_id: user.producerId || user.farmId || null,
      };

      const fullPayload = {
        ...basePayload,
        avatar_bg_color: user.avatarBgColor || '#4E553D',
        cover_bg_color: user.coverBgColor || '#1F6B38',
      };

      let { data: updatedRows, error: updateErr } = await supabase
        .from('profiles')
        .update(fullPayload)
        .eq('id', targetId)
        .select('id');

      if (updateErr) {
        const msg = (updateErr.message || '').toLowerCase();
        if (msg.includes('avatar_bg_color') || msg.includes('cover_bg_color') || updateErr.code === '42703' || updateErr.code === 'PGRST204') {
          const retry = await supabase
            .from('profiles')
            .update(basePayload)
            .eq('id', targetId)
            .select('id');
          updatedRows = retry.data;
          updateErr = retry.error;
        }
      }

      // If no row matched (e.g., user existed before schema.sql ran), insert/upsert profile row
      if (!updateErr && (!updatedRows || updatedRows.length === 0) && session?.user) {
        const safeRole = user.role === 'producer' ? 'producer' : 'consumer';
        const insertPayload = {
          id: targetId,
          email: (user.email || session.user.email || '').toLowerCase(),
          role: safeRole,
          status: 'ativo',
          verified: true,
          ...fullPayload,
        };
        const { error: upsertErr } = await supabase
          .from('profiles')
          .upsert(insertPayload, { onConflict: 'id' });
        if (upsertErr) {
          console.warn('Supabase profile upsert fallback warning:', upsertErr);
        }
      } else if (updateErr) {
        console.warn('Supabase updateUserProfile warning:', updateErr);
      }

      if (session?.user) {
        await supabase.auth.updateUser({
          data: {
            name: user.name,
            phone: user.phone || '',
            city: user.city || 'Queimados',
            neighborhood: user.neighborhood || 'Queimados',
            avatar_bg_color: user.avatarBgColor || '#4E553D',
            cover_bg_color: user.coverBgColor || '#1F6B38',
            farm_name: user.farmName || null,
          }
        }).catch(() => {});
      }
      return !updateErr;
    } catch (err) {
      console.warn('Supabase updateUserProfile exception:', err);
      return false;
    }
  },

  async updateUserCredentials(
    user: AppUser,
    updates: { email?: string; phone?: string; password?: string; currentPassword?: string }
  ): Promise<{ success: boolean; user: AppUser; error?: string; emailConfirmationPending?: boolean }> {
    const nextEmail = updates.email !== undefined ? updates.email.trim().toLowerCase() : user.email;
    const nextPhone = updates.phone !== undefined ? updates.phone.trim() : user.phone;
    const nextPassword = updates.password ? updates.password : user.password;

    const { password: _oldPw, ...safeSnapshot } = user;
    try {
      const apiResp = await fetch('/api/auth/update-credentials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          currentPassword: updates.currentPassword || user.password,
          email: updates.email !== undefined ? nextEmail : undefined,
          phone: updates.phone !== undefined ? nextPhone : undefined,
          password: updates.password,
          userSnapshot: safeSnapshot,
        }),
      });
      if (!apiResp.ok) {
        const errData = await apiResp.json().catch(() => ({}));
        if (errData?.error) {
          return { success: false, user, error: errData.error };
        }
      }
    } catch {
      // Fallback gracefully when backend API is unreachable
    }

    const updatedUser: AppUser = {
      ...user,
      email: nextEmail,
      phone: nextPhone,
      password: nextPassword,
    };

    let emailConfirmationPending = false;

    if (supabase) {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
          const authPayload: { email?: string; password?: string; data?: Record<string, any> } = {};
          if (updates.email && nextEmail !== (user.email || '').toLowerCase()) {
            authPayload.email = nextEmail;
            emailConfirmationPending = true;
          }
          if (updates.password) {
            authPayload.password = updates.password;
          }
          if (updates.phone !== undefined) {
            authPayload.data = { phone: nextPhone };
          }

          if (authPayload.email || authPayload.password || authPayload.data) {
            const { error: authError } = await supabase.auth.updateUser(authPayload);
            if (authError) {
              return { success: false, user, error: authError.message };
            }
          }

          await supabase
            .from('profiles')
            .update({
              email: nextEmail,
              phone: nextPhone,
            })
            .eq('id', session.user.id);
        }
      } catch (err: any) {
        return { success: false, user, error: err?.message || 'Erro ao atualizar dados da conta' };
      }
    }

    // Persist locally and sync Express backend
    StorageService.saveUser(updatedUser);
    StorageService.setCurrentUser(updatedUser);

    // Sync phone/whatsapp to Producer record if user is a seller
    if (updatedUser.role === 'producer' && updates.phone !== undefined) {
      const targetProducerId = updatedUser.producerId || updatedUser.farmId || `prod_${updatedUser.id}`;
      const existingProducer = StorageService.getProducers().find(
        (p) => p.id === targetProducerId || p.id === updatedUser.id
      );
      if (existingProducer) {
        const whatsapp = formatWhatsappWith55(nextPhone);
        await producersService.update(existingProducer.id, {
          phone: nextPhone,
          whatsapp,
        });
      }
    }

    return { success: true, user: updatedUser, emailConfirmationPending };
  },

  async deleteUserAccount(user: AppUser): Promise<{ success: boolean }> {
    await StorageService.deleteUserAsync(user.id, user);

    if (supabase) {
      try {
        // Call SECURITY DEFINER RPC that deletes products, producers, profiles AND auth.users
        const { error: rpcErr } = await supabase.rpc('delete_own_account');

        if (rpcErr) {
          console.warn('Supabase delete_own_account RPC fallback:', rpcErr.message);
          if (user.role === 'producer') {
            const targetProducerId = user.producerId || user.farmId || `prod_${user.id}`;
            await supabase.from('products').delete().eq('producer_id', targetProducerId);
            await supabase.from('producers').delete().eq('id', targetProducerId);
            if (isValidUuid(user.id)) {
              await supabase.from('producers').delete().eq('user_id', user.id);
            }
          }
          if (isValidUuid(user.id)) {
            await supabase.from('profiles').delete().eq('id', user.id);
          }
        }
        await supabase.auth.signOut().catch(() => {});
      } catch (err) {
        console.warn('Supabase account cleanup warning:', err);
      }
    }

    return { success: true };
  }
};

// ==============================================================================
// 1B. SERVIÇO DE USUÁRIOS CADASTRADOS (ADMINISTRAÇÃO GLOBAL)
// ==============================================================================
export const usersService = {
  async getAll(): Promise<AppUser[]> {
    const remoteUsers: AppUser[] = [];

    // 1. Fetch shared users from Express backend (/api/users -> db.json)
    try {
      const resp = await fetch('/api/users').catch(() => null);
      if (resp && resp.ok) {
        const apiUsers = await resp.json();
        if (Array.isArray(apiUsers)) {
          for (const u of apiUsers) {
            if (u?.id) {
              remoteUsers.push(u as AppUser);
            }
          }
        }
      }
    } catch {
      // ignore if backend unavailable
    }

    // 2. Fetch registered profiles from Supabase if configured
    if (supabase) {
      try {
        const { data: profiles, error } = await supabase
          .from('profiles')
          .select('*')
          .order('created_at', { ascending: false });

        if (!error && Array.isArray(profiles)) {
          for (const prof of profiles) {
            if (!prof?.id) continue;
            remoteUsers.push(mapSupabaseProfileToAppUser(prof));
          }
        }
      } catch {
        // ignore Supabase read fallback
      }
    }

    return StorageService.mergeSyncedUsers(remoteUsers);
  },

  async updateByAdmin(user: AppUser): Promise<boolean> {
    StorageService.saveUser(user);

    if (!supabase) {
      return true;
    }

    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          role: user.role,
          status: user.status || 'ativo',
          name: user.name,
          phone: user.phone || null,
          neighborhood: user.neighborhood || null,
        })
        .eq('id', user.id);
      return !error;
    } catch {
      return true;
    }
  },

  async deleteByAdmin(user: AppUser): Promise<boolean> {
    await StorageService.deleteUserAsync(user.id, user);

    if (!supabase) {
      return true;
    }

    try {
      if (isValidUuid(user.id)) {
        const { error: rpcErr } = await supabase.rpc('admin_delete_user', {
          target_user_id: user.id,
        });
        if (!rpcErr) {
          return true;
        }
        console.warn('Supabase admin_delete_user RPC fallback:', rpcErr.message);
      }

      if (user.role === 'producer') {
        const targetProducerId = user.producerId || user.farmId || `prod_${user.id}`;
        await supabase.from('products').delete().eq('producer_id', targetProducerId);
        await supabase.from('producers').delete().eq('id', targetProducerId);
        if (isValidUuid(user.id)) {
          await supabase.from('producers').delete().eq('user_id', user.id);
        }
      }
      if (isValidUuid(user.id)) {
        await supabase.from('profiles').delete().eq('id', user.id);
      }
    } catch (err) {
      console.warn('Supabase admin user delete warning:', err);
    }

    return true;
  },
};

// ==============================================================================
// 2. SERVIÇO DE PRODUTORES (EMPREENDEDORES)
// ==============================================================================
export const producersService = {
  async getAll(): Promise<Producer[]> {
    const fakeIds = new Set(['prod_vivian', 'prod_leo']);
    const localProducers = StorageService.getProducers();
    const localUsers = StorageService.getUsers();
    let merged: Producer[] = [...localProducers];
    let remoteUsers: AppUser[] = [...localUsers];

    // Always try Express backend API as shared fallback
    try {
      const [prodResp, userResp] = await Promise.all([
        fetch('/api/producers').catch(() => null),
        fetch('/api/users').catch(() => null),
      ]);
      if (prodResp && prodResp.ok) {
        const apiProducers = await prodResp.json();
        if (Array.isArray(apiProducers)) {
          const map = new Map<string, Producer>();
          for (const p of merged) map.set(p.id, p);
          for (const p of apiProducers) {
            if (p?.id && !fakeIds.has(p.id)) map.set(p.id, p);
          }
          merged = Array.from(map.values());
        }
      }
      if (userResp && userResp.ok) {
        const apiUsers = await userResp.json();
        if (Array.isArray(apiUsers)) {
          const uMap = new Map<string, AppUser>();
          for (const u of remoteUsers) uMap.set(u.id, u);
          for (const u of apiUsers) {
            if (u?.id) uMap.set(u.id, u);
          }
          remoteUsers = Array.from(uMap.values());
        }
      }
    } catch {
      // ignore if backend API unavailable (e.g., static deploy)
    }

    if (supabase) {
      try {
        const [{ data: supaProducers }, { data: supaProfiles }] = await Promise.all([
          supabase.from('producers').select('*').order('name'),
          supabase.from('profiles').select('*').eq('role', 'producer'),
        ]);

        const map = new Map<string, Producer>();
        for (const p of merged) {
          if (p?.id && !fakeIds.has(p.id)) map.set(p.id, p);
        }

        if (Array.isArray(supaProducers)) {
          for (const item of supaProducers) {
            if (!item?.id || fakeIds.has(item.id)) continue;
            map.set(item.id, {
              id: item.id,
              name: item.name,
              farmName: item.farm_name,
              tagline: item.tagline || '',
              bio: item.bio || '',
              story: item.story || '',
              avatar: item.avatar || '',
              avatarBgColor: item.avatar_bg_color || '#4E553D',
              coverImage: item.cover_image || '',
              coverBgColor: item.cover_bg_color || '#1F6B38',
              galleryImages: item.gallery_images || [],
              location: {
                city: item.city || 'Queimados',
                state: item.state || 'RJ',
                neighborhood: item.neighborhood || '',
                address: item.address || '',
                distanceKm: Number(item.distance_km || 0),
                lat: item.lat,
                lng: item.lng,
              },
              rating: Number(item.rating || 0),
              reviewCount: Number(item.review_count || 0),
              certifications: item.certifications || [],
              phone: item.phone || '',
              whatsapp: formatWhatsappWith55(item.whatsapp || item.phone),
              establishedYear: item.established_year || new Date().getFullYear(),
              harvestDays: item.harvest_days || [],
              deliveryMethods: item.delivery_methods || [],
              hectares: item.hectares ? Number(item.hectares) : undefined,
              specialty: item.specialty || '',
              viewsCount: item.views_count || 0,
              category: item.category,
            });
          }
        }

        if (Array.isArray(supaProfiles)) {
          for (const prof of supaProfiles) {
            if (!prof?.id) continue;
            const existsForProfile = Array.from(map.values()).some(
              (p) =>
                p.id === prof.id ||
                p.id === `prod_${prof.id}` ||
                (p.name === prof.name && prof.phone && p.phone === prof.phone)
            );
            if (!existsForProfile) {
              const synthesized = buildProducerFromUser({
                id: prof.id,
                name: prof.name || prof.email?.split('@')[0] || 'Vendedor',
                email: prof.email || '',
                role: 'producer',
                phone: prof.phone || '',
                city: prof.city || 'Queimados',
                neighborhood: prof.neighborhood || 'Queimados',
                avatar: prof.avatar || '',
                avatarBgColor: prof.avatar_bg_color || '#4E553D',
                createdAt: prof.created_at || new Date().toISOString(),
              });
              map.set(synthesized.id, synthesized);
            }
          }
        }

        merged = Array.from(map.values());
      } catch {
        // fallback to merged local/API list
      }
    }

    const finalProducers = reconcileProducersWithUsers(merged, remoteUsers);
    StorageService.setProducers(finalProducers);
    return finalProducers;
  },

  async upsert(producer: Producer, authUserId?: string): Promise<boolean> {
    StorageService.saveProducer(producer);

    if (!supabase) {
      return true;
    }

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const effectiveOwnerId = isValidUuid(session?.user?.id)
        ? session!.user.id
        : isValidUuid(authUserId)
        ? authUserId
        : undefined;

      const row: any = {
        id: producer.id,
        name: producer.name,
        farm_name: producer.farmName,
        tagline: producer.tagline || '',
        bio: producer.bio || '',
        story: producer.story || '',
        avatar: producer.avatar || '',
        avatar_bg_color: producer.avatarBgColor || '#4E553D',
        cover_image: producer.coverImage || '',
        cover_bg_color: producer.coverBgColor || '#1F6B38',
        gallery_images: producer.galleryImages || [],
        city: producer.location?.city || 'Queimados',
        state: producer.location?.state || 'RJ',
        neighborhood: producer.location?.neighborhood || 'Queimados',
        address: producer.location?.address || '',
        distance_km: producer.location?.distanceKm ?? 1.0,
        rating: producer.rating ?? 0,
        review_count: producer.reviewCount ?? 0,
        certifications: producer.certifications || [],
        phone: producer.phone || '',
        whatsapp: formatWhatsappWith55(producer.whatsapp || producer.phone),
        established_year: producer.establishedYear || new Date().getFullYear(),
        harvest_days: producer.harvestDays || [],
        delivery_methods: producer.deliveryMethods || [],
        hectares: producer.hectares ?? null,
        specialty: producer.specialty || '',
        views_count: producer.viewsCount || 0,
        category: producer.category || 'outros',
      };
      if (effectiveOwnerId) {
        row.user_id = effectiveOwnerId;
      }

      let { error } = await supabase.from('producers').upsert(row, { onConflict: 'id' });
      if (error && (error.code === '42703' || error.code === 'PGRST204' || error.message?.includes('bg_color'))) {
        const { avatar_bg_color: _a, cover_bg_color: _c, ...legacyRow } = row;
        const retry = await supabase.from('producers').upsert(legacyRow, { onConflict: 'id' });
        error = retry.error;
      }
      // If user_id FK failed because profiles row didn't exist yet, retry without user_id
      if (error && error.code === '23503') {
        const { user_id: _u, ...rowWithoutOwner } = row;
        const retryNoFk = await supabase.from('producers').upsert(rowWithoutOwner, { onConflict: 'id' });
        error = retryNoFk.error;
      }
      if (error) {
        console.warn('Supabase producers upsert warning:', error);
      }
      return !error;
    } catch (err) {
      console.warn('Supabase producers upsert exception:', err);
      return false;
    }
  },

  async update(id: string, updates: Partial<Producer>): Promise<boolean> {
    const all = StorageService.getProducers();
    const existing = all.find(p => p.id === id);
    if (existing) {
      StorageService.saveProducer({ ...existing, ...updates });
    }

    if (!supabase) {
      return true;
    }

    try {
      const updateData: any = {};
      if (updates.name !== undefined) updateData.name = updates.name;
      if (updates.farmName !== undefined) updateData.farm_name = updates.farmName;
      if (updates.tagline !== undefined) updateData.tagline = updates.tagline;
      if (updates.bio !== undefined) updateData.bio = updates.bio;
      if (updates.story !== undefined) updateData.story = updates.story;
      if (updates.specialty !== undefined) updateData.specialty = updates.specialty;
      if (updates.category !== undefined) updateData.category = updates.category;
      if (updates.phone !== undefined) updateData.phone = updates.phone;
      if (updates.whatsapp !== undefined) updateData.whatsapp = formatWhatsappWith55(updates.whatsapp);
      if (updates.avatar !== undefined) updateData.avatar = updates.avatar;
      if (updates.avatarBgColor !== undefined) updateData.avatar_bg_color = updates.avatarBgColor;
      if (updates.coverImage !== undefined) updateData.cover_image = updates.coverImage;
      if (updates.coverBgColor !== undefined) updateData.cover_bg_color = updates.coverBgColor;
      if (updates.galleryImages !== undefined) updateData.gallery_images = updates.galleryImages;
      if (updates.location?.address !== undefined) updateData.address = updates.location.address;
      if (updates.location?.neighborhood !== undefined) updateData.neighborhood = updates.location.neighborhood;
      if (updates.location?.city !== undefined) updateData.city = updates.location.city;
      if (updates.location?.state !== undefined) updateData.state = updates.location.state;

      const { error } = await supabase
        .from('producers')
        .update(updateData)
        .eq('id', id);

      if (error && (error.code === '42703' || error.code === 'PGRST204' || error.message?.includes('bg_color'))) {
        const { avatar_bg_color: _a, cover_bg_color: _c, ...legacyUpdate } = updateData;
        if (Object.keys(legacyUpdate).length === 0) return true;
        const { error: retryErr } = await supabase
          .from('producers')
          .update(legacyUpdate)
          .eq('id', id);
        return !retryErr;
      }

      return !error;
    } catch {
      return false;
    }
  }
};

// ==============================================================================
// 3. SERVIÇO DE PRODUTOS
// ==============================================================================
export const productsService = {
  async getAll(): Promise<Product[]> {
    const localProducts = StorageService.getProducts();
    if (!supabase) {
      try {
        const resp = await fetch('/api/products');
        if (resp.ok) {
          const apiProds = await resp.json();
          if (Array.isArray(apiProds) && apiProds.length > 0) {
            const map = new Map<string, Product>();
            for (const p of localProducts) map.set(p.id, p);
            for (const p of apiProds) if (p?.id) map.set(p.id, p);
            const merged = Array.from(map.values());
            StorageService.setProducts(merged);
            return merged;
          }
        }
      } catch {
        // ignore
      }
      return localProducts;
    }

    try {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .order('created_at', { ascending: false });

      if (error || !data) {
        return localProducts;
      }

      const localById = new Map<string, Product>(localProducts.map((p) => [p.id, p]));
      const mapped: Product[] = data.map((item: any) => {
        const localMatch = localById.get(item.id);
        return {
          id: item.id,
          producerId: item.producer_id,
          producerName: item.producer_name,
          producerFarm: item.producer_farm,
          producerDistanceKm: Number(item.producer_distance_km || 0),
          itemType: localMatch?.itemType || 'produto',
          title: item.title,
          description: item.description || '',
          price: Number(item.price || 0),
          unit: item.unit || 'un',
          category: item.category,
          customCategory: localMatch?.customCategory,
          images: item.images || [],
          stock: Number(item.stock || 0),
          harvestDate: item.harvest_date || '',
          organic: Boolean(item.organic),
          certifications: item.certifications || [],
          nutritionHighlights: item.nutrition_highlights || [],
          freshnessScore: Number(item.freshness_score || 10),
          isSeasonal: Boolean(item.is_seasonal),
          featured: Boolean(item.featured),
          storageTips: item.storage_tips || '',
          clicksCount: Number(item.clicks_count || 0),
          ordersCount: Number(item.orders_count || 0),
          rating: localMatch?.rating,
          reviewCount: localMatch?.reviewCount,
          createdAt: item.created_at || localMatch?.createdAt,
        };
      });

      // Preserve any locally created products that haven't been synced to Supabase yet
      const remoteIds = new Set(mapped.map((p) => p.id));
      const localOnly = localProducts.filter((p) => !remoteIds.has(p.id));
      const merged = [...localOnly, ...mapped];

      if (merged.length > 0) {
        StorageService.setProducts(merged);
      }
      return merged.length > 0 ? merged : localProducts;
    } catch {
      return localProducts;
    }
  },

  async create(product: Product): Promise<Product> {
    StorageService.saveProduct(product);
    if (!supabase) {
      return product;
    }

    const row = {
      id: product.id,
      producer_id: product.producerId,
      producer_name: product.producerName,
      producer_farm: product.producerFarm,
      producer_distance_km: product.producerDistanceKm || 0,
      title: product.title,
      description: product.description,
      price: product.price,
      unit: product.unit,
      category: product.category,
      images: product.images,
      stock: product.stock,
      harvest_date: product.harvestDate,
      organic: product.organic,
      certifications: product.certifications,
      nutrition_highlights: product.nutritionHighlights,
      freshness_score: product.freshnessScore,
      is_seasonal: product.isSeasonal,
      featured: product.featured,
      storage_tips: product.storageTips
    };

    try {
      const { error } = await supabase
        .from('products')
        .upsert(row, { onConflict: 'id' });

      if (error) {
        // Ensure producer record exists remotely with authenticated user_id, then retry product save
        const { data: { session } } = await supabase.auth.getSession();
        const existingProducer = StorageService.getProducers().find((p) => p.id === product.producerId);
        const currentUser = StorageService.getCurrentUser();
        const producerToSync: Producer = existingProducer || {
          ...(currentUser ? buildProducerFromUser(currentUser) : {
            id: product.producerId,
            name: product.producerName || 'Vendedor ConeQta',
            farmName: product.producerFarm || 'Loja Local',
            tagline: 'Produtos e serviços locais em Queimados',
            bio: '',
            story: '',
            avatar: '',
            coverImage: '',
            galleryImages: [],
            location: { city: 'Queimados', state: 'RJ', neighborhood: 'Queimados', distanceKm: 1.0 },
            rating: 0,
            reviewCount: 0,
            certifications: [],
            phone: '',
            whatsapp: '',
            establishedYear: new Date().getFullYear(),
            harvestDays: ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'],
            deliveryMethods: ['Retirada no Local'],
            specialty: 'Comércio Local',
            viewsCount: 0,
            category: 'outros',
          }),
          id: product.producerId,
        };
        await producersService.upsert(producerToSync, session?.user?.id);

        const { error: retryError } = await supabase
          .from('products')
          .upsert(row, { onConflict: 'id' });

        if (retryError) {
          console.warn('Supabase products create warning:', retryError);
        }
      }

      return product;
    } catch (err) {
      console.warn('Supabase products create exception:', err);
      return product;
    }
  },

  async update(id: string, product: Partial<Product>): Promise<boolean> {
    const all = StorageService.getProducts();
    const existing = all.find(p => p.id === id);
    const mergedProduct = existing ? { ...existing, ...product } : undefined;
    if (mergedProduct) {
      StorageService.saveProduct(mergedProduct);
    }

    if (!supabase) {
      return true;
    }

    try {
      const updateData: any = {};
      if (product.title) updateData.title = product.title;
      if (product.price !== undefined) updateData.price = product.price;
      if (product.stock !== undefined) updateData.stock = product.stock;
      if (product.description !== undefined) updateData.description = product.description;
      if (product.images) updateData.images = product.images;
      if (product.unit) updateData.unit = product.unit;
      if (product.category) updateData.category = product.category;
      if (product.harvestDate !== undefined) updateData.harvest_date = product.harvestDate;

      const { data: updatedRows, error } = await supabase
        .from('products')
        .update(updateData)
        .eq('id', id)
        .select('id');

      if ((error || !updatedRows || updatedRows.length === 0) && mergedProduct) {
        await this.create(mergedProduct);
        return true;
      }

      return !error;
    } catch {
      return false;
    }
  },

  async delete(id: string): Promise<boolean> {
    if (!supabase) {
      StorageService.deleteProduct(id);
      return true;
    }

    try {
      const { error } = await supabase
        .from('products')
        .delete()
        .eq('id', id);

      StorageService.deleteProduct(id);
      return !error;
    } catch {
      StorageService.deleteProduct(id);
      return true;
    }
  }
};

// ==============================================================================
// 4. SERVIÇO DE PEDIDOS (ORDERS)
// ==============================================================================
export const ordersService = {
  async getAll(): Promise<Order[]> {
    if (!supabase) {
      return StorageService.getOrders();
    }

    try {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false });

      if (error || !data) {
        return StorageService.getOrders();
      }

      return data.map((item: any) => ({
        id: item.id,
        createdAt: item.created_at,
        customerName: item.customer_name,
        customerPhone: item.customer_phone,
        customerEmail: item.customer_email,
        customerAddress: item.customer_address,
        items: item.items || [],
        totalAmount: Number(item.total_amount || 0),
        deliveryFee: Number(item.delivery_fee || 0),
        deliveryType: item.delivery_type,
        pickupLocation: item.pickup_location,
        paymentMethod: item.payment_method,
        paymentStatus: item.payment_status,
        status: item.status,
        trackingCode: item.tracking_code || '',
        harvestBatchNote: item.harvest_batch_note || '',
        producerIds: item.producer_ids || []
      }));
    } catch {
      return StorageService.getOrders();
    }
  },

  async create(order: Order): Promise<boolean> {
    StorageService.saveOrder(order);

    if (!supabase) {
      return true;
    }

    try {
      const row = {
        id: order.id,
        customer_name: order.customerName,
        customer_phone: order.customerPhone,
        customer_email: order.customerEmail,
        customer_address: order.customerAddress,
        items: order.items,
        total_amount: order.totalAmount,
        delivery_fee: order.deliveryFee,
        delivery_type: order.deliveryType,
        pickup_location: order.pickupLocation,
        payment_method: order.paymentMethod,
        payment_status: order.paymentStatus,
        status: order.status,
        tracking_code: order.trackingCode,
        harvest_batch_note: order.harvestBatchNote,
        producer_ids: order.producerIds,
        created_at: order.createdAt
      };

      const { error } = await supabase.from('orders').insert(row);
      return !error;
    } catch {
      return true;
    }
  },

  async updateStatus(orderId: string, status: Order['status']): Promise<boolean> {
    StorageService.updateOrderStatus(orderId, status);

    if (!supabase) {
      return true;
    }

    try {
      const { error } = await supabase
        .from('orders')
        .update({ status })
        .eq('id', orderId);

      return !error;
    } catch {
      return true;
    }
  }
};

// ==============================================================================
// 5. SERVIÇO DE STORIES E VÍDEOS CURTOS
// ==============================================================================
export const storiesService = {
  async getActive(): Promise<ProducerStory[]> {
    if (!supabase) {
      return StorageService.getStories();
    }

    try {
      const { data, error } = await supabase
        .from('stories')
        .select(`
          *,
          comments:story_comments(*)
        `)
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false });

      if (error || !data) {
        return StorageService.getStories();
      }

      return data.map((item: any) => ({
        id: item.id,
        producerId: item.producer_id,
        producerName: item.producer_name,
        producerFarm: item.producer_farm,
        producerAvatar: item.producer_avatar,
        videoUrl: item.video_url,
        thumbnailUrl: item.thumbnail_url,
        title: item.title,
        caption: item.caption,
        createdAt: item.created_at,
        expiresAt: item.expires_at,
        likesCount: item.likes_count || 0,
        likedByUsers: item.liked_by_users || [],
        viewsCount: item.views_count || 0,
        tag: item.tag,
        comments: (item.comments || []).map((c: any) => ({
          id: c.id,
          userName: c.user_name,
          userAvatar: c.user_avatar,
          text: c.text,
          createdAt: c.created_at
        }))
      }));
    } catch {
      return StorageService.getStories();
    }
  },

  async create(story: ProducerStory): Promise<boolean> {
    StorageService.saveStory(story);

    if (!supabase) {
      return true;
    }

    try {
      const row = {
        id: story.id,
        producer_id: story.producerId,
        producer_name: story.producerName,
        producer_farm: story.producerFarm,
        producer_avatar: story.producerAvatar,
        video_url: story.videoUrl,
        thumbnail_url: story.thumbnailUrl,
        title: story.title,
        caption: story.caption,
        created_at: story.createdAt,
        expires_at: story.expiresAt,
        likes_count: story.likesCount,
        liked_by_users: story.likedByUsers || [],
        views_count: story.viewsCount || 0,
        tag: story.tag
      };

      const { error } = await supabase.from('stories').insert(row);
      return !error;
    } catch {
      return true;
    }
  },

  async like(storyId: string, userId: string): Promise<{ liked: boolean; count: number }> {
    const localResult = StorageService.likeStory(storyId, userId);

    if (supabase) {
      try {
        const { data: story } = await supabase
          .from('stories')
          .select('liked_by_users, likes_count')
          .eq('id', storyId)
          .single();

        if (story) {
          const list: string[] = story.liked_by_users || [];
          const idx = list.indexOf(userId);
          let newCount = story.likes_count || 0;

          if (idx >= 0) {
            list.splice(idx, 1);
            newCount = Math.max(0, newCount - 1);
          } else {
            list.push(userId);
            newCount += 1;
          }

          await supabase
            .from('stories')
            .update({ liked_by_users: list, likes_count: newCount })
            .eq('id', storyId);
        }
      } catch (err) {
        console.warn('Supabase story like error:', err);
      }
    }

    return localResult;
  },

  async addComment(storyId: string, comment: StoryComment): Promise<boolean> {
    StorageService.addStoryComment(storyId, comment);

    if (!supabase) {
      return true;
    }

    try {
      const { error } = await supabase.from('story_comments').insert({
        id: comment.id,
        story_id: storyId,
        user_name: comment.userName,
        user_avatar: comment.userAvatar,
        text: comment.text,
        created_at: comment.createdAt
      });
      return !error;
    } catch {
      return true;
    }
  }
};

// ==============================================================================
// 6. SERVIÇO DE AVALIAÇÕES (REVIEWS)
// ==============================================================================
export const reviewsService = {
  async getByProducer(producerId: string): Promise<ReviewItem[]> {
    if (!supabase) {
      return StorageService.getReviewsForProducer(producerId);
    }

    try {
      const { data, error } = await supabase
        .from('reviews')
        .select('*')
        .eq('producer_id', producerId)
        .order('date', { ascending: false });

      if (error || !data) {
        return StorageService.getReviewsForProducer(producerId);
      }

      return data.map((item: any) => ({
        id: item.id,
        producerId: item.producer_id,
        producerName: item.producer_name,
        productId: item.product_id || undefined,
        productTitle: item.product_title || undefined,
        targetType: item.target_type || (item.product_id ? 'product' : 'store'),
        authorName: item.author_name,
        authorAvatar: item.author_avatar,
        rating: item.rating,
        comment: item.comment,
        photos: Array.isArray(item.photos) ? item.photos : [],
        date: item.date,
        verifiedPurchase: Boolean(item.verified_purchase),
        helpfulCount: item.helpful_count || 0
      }));
    } catch {
      return StorageService.getReviewsForProducer(producerId);
    }
  },

  async addReview(review: ReviewItem): Promise<boolean> {
    StorageService.addReview(review);

    if (!supabase) {
      return true;
    }

    try {
      const row = {
        id: review.id,
        producer_id: review.producerId,
        producer_name: review.producerName,
        product_id: review.productId || null,
        product_title: review.productTitle || null,
        target_type: review.targetType || (review.productId ? 'product' : 'store'),
        author_name: review.authorName,
        author_avatar: review.authorAvatar,
        rating: review.rating,
        comment: review.comment,
        photos: review.photos || [],
        date: review.date,
        verified_purchase: review.verifiedPurchase,
        helpful_count: review.helpfulCount || 0
      };

      const { error } = await supabase.from('reviews').insert(row);
      return !error;
    } catch {
      return true;
    }
  }
};

// ==============================================================================
// 7. SERVIÇO DE CHAT
// ==============================================================================
export const chatService = {
  async getMessages(recipientId?: string): Promise<ChatMessage[]> {
    if (!supabase) {
      return StorageService.getChats();
    }

    try {
      let query = supabase.from('chat_messages').select('*').order('timestamp');
      if (recipientId) {
        query = query.or(`recipient_id.eq.${recipientId},sender_id.eq.${recipientId}`);
      }
      const { data, error } = await query;
      if (error || !data) {
        return StorageService.getChats();
      }
      return data.map((m: any) => ({
        id: m.id,
        senderId: m.sender_id,
        senderName: m.sender_name,
        senderRole: m.sender_role,
        recipientId: m.recipient_id,
        text: m.text,
        productRef: m.product_ref,
        timestamp: m.timestamp
      }));
    } catch {
      return StorageService.getChats();
    }
  },

  async sendMessage(msg: ChatMessage): Promise<boolean> {
    StorageService.sendChatMessage(msg);

    if (!supabase) {
      return true;
    }

    try {
      const { error } = await supabase.from('chat_messages').insert({
        id: msg.id,
        sender_id: msg.senderId,
        sender_name: msg.senderName,
        sender_role: msg.senderRole,
        recipient_id: msg.recipientId,
        text: msg.text,
        product_ref: msg.productRef,
        timestamp: msg.timestamp
      });
      return !error;
    } catch {
      return true;
    }
  }
};

// ==============================================================================
// 8. SERVIÇO DE SELOS E CATEGORIAS
// ==============================================================================
export const sealsService = {
  async getAll(): Promise<SealItem[]> {
    if (!supabase) return StorageService.getSeals();
    try {
      const { data, error } = await supabase.from('seals').select('*');
      if (error || !data || data.length === 0) return StorageService.getSeals();
      return data.map((s: any) => ({
        id: s.id,
        title: s.title,
        badge: s.badge,
        description: s.description,
        icon: s.icon,
        color: s.color,
        activeCount: s.active_count || 0
      }));
    } catch {
      return StorageService.getSeals();
    }
  }
};

export const categoriesService = {
  async getAll(): Promise<CategoryDef[]> {
    if (!supabase) return StorageService.getCategories();
    try {
      const { data, error } = await supabase.from('categories').select('*');
      if (error || !data || data.length === 0) return StorageService.getCategories();
      return data.map((c: any) => ({
        id: c.id,
        name: c.name,
        icon: c.icon,
        count: c.count || 0,
        color: c.color
      }));
    } catch {
      return StorageService.getCategories();
    }
  }
};

// ==============================================================================
// 8B. SERVIÇO DE AVALIAÇÕES PRIVADAS DO APLICATIVO (VISÍVEL APENAS AO ADMIN)
// ==============================================================================
export const appFeedbacksService = {
  async add(feedback: AppFeedback): Promise<boolean> {
    StorageService.addAppFeedback(feedback);

    if (!supabase) {
      return true;
    }

    try {
      const { error } = await supabase.from('app_feedbacks').insert({
        id: feedback.id,
        user_id: feedback.userId,
        user_name: feedback.userName,
        user_email: feedback.userEmail,
        user_role: feedback.userRole,
        user_neighborhood: feedback.userNeighborhood || null,
        rating: feedback.rating,
        experience: feedback.experience,
        comment: feedback.comment || null,
        suggestion: feedback.suggestion || null,
        created_at: feedback.createdAt,
        status: feedback.status
      });
      return !error;
    } catch {
      return true;
    }
  },

  async getAllForAdmin(): Promise<AppFeedback[]> {
    if (!supabase) {
      return StorageService.getAppFeedbacks();
    }

    try {
      const { data, error } = await supabase
        .from('app_feedbacks')
        .select('*')
        .order('created_at', { ascending: false });

      if (error || !data) {
        return StorageService.getAppFeedbacks();
      }

      return data.map((f: any) => ({
        id: f.id,
        userId: f.user_id,
        userName: f.user_name,
        userEmail: f.user_email,
        userRole: f.user_role,
        userNeighborhood: f.user_neighborhood || undefined,
        rating: Number(f.rating),
        experience: f.experience,
        comment: f.comment || undefined,
        suggestion: f.suggestion || undefined,
        createdAt: f.created_at,
        status: f.status || 'novo'
      }));
    } catch {
      return StorageService.getAppFeedbacks();
    }
  },

  async updateStatus(feedbackId: string, status: AppFeedback['status']): Promise<boolean> {
    StorageService.updateAppFeedbackStatus(feedbackId, status);

    if (!supabase) {
      return true;
    }

    try {
      const { error } = await supabase
        .from('app_feedbacks')
        .update({ status })
        .eq('id', feedbackId);
      return !error;
    } catch {
      return true;
    }
  }
};

// ==============================================================================
// 8B. RELATOS DE PROBLEMAS DO APLICATIVO (VISÍVEL SOMENTE PARA ADMINISTRADOR)
// ==============================================================================
export const problemReportsService = {
  async add(report: AppProblemReport): Promise<boolean> {
    StorageService.addAppProblemReport(report);

    try {
      await fetch('/api/problem-reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(report),
      });
    } catch {
      // ignore if API unavailable
    }

    if (!supabase) {
      return true;
    }

    try {
      const { error } = await supabase.from('app_problem_reports').insert({
        id: report.id,
        reporter_id: report.reporterId || null,
        reporter_name: report.reporterName,
        reporter_email: report.reporterEmail || null,
        reporter_role: report.reporterRole || 'visitante',
        category: report.category,
        page_context: report.pageContext || null,
        description: report.description,
        created_at: report.createdAt,
        status: report.status,
      });
      return !error;
    } catch {
      return true;
    }
  },

  async getAllForAdmin(adminUser?: AppUser | null): Promise<AppProblemReport[]> {
    if (!adminUser || adminUser.role !== 'admin') {
      return [];
    }

    const byId = new Map<string, AppProblemReport>();
    for (const local of StorageService.getAppProblemReports()) {
      if (local?.id) byId.set(local.id, local);
    }

    let accessToken = '';
    if (supabase) {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        accessToken = session?.access_token || '';
      } catch {
        // ignore
      }
    }

    try {
      const headers: Record<string, string> = {
        'x-admin-user-id': adminUser.id,
        'x-admin-email': adminUser.email || '',
      };
      if (accessToken) {
        headers.Authorization = `Bearer ${accessToken}`;
      }
      const resp = await fetch('/api/problem-reports', { headers });
      if (resp.ok) {
        const apiRows = await resp.json();
        if (Array.isArray(apiRows)) {
          for (const item of apiRows) {
            if (item?.id) byId.set(item.id, item);
          }
        }
      }
    } catch {
      // ignore if backend unavailable
    }

    if (supabase) {
      try {
        const { data, error } = await supabase
          .from('app_problem_reports')
          .select('*')
          .order('created_at', { ascending: false });

        if (!error && Array.isArray(data)) {
          for (const row of data) {
            byId.set(row.id, {
              id: row.id,
              reporterId: row.reporter_id || undefined,
              reporterName: row.reporter_name || 'Usuário ConeQta',
              reporterEmail: row.reporter_email || undefined,
              reporterRole: row.reporter_role || 'visitante',
              category: row.category || 'outro',
              pageContext: row.page_context || undefined,
              description: row.description,
              createdAt: row.created_at,
              status: row.status || 'novo',
            });
          }
        }
      } catch {
        // ignore if table not yet created in Supabase
      }
    }

    return Array.from(byId.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  async updateStatus(
    reportId: string,
    status: AppProblemReport['status'],
    adminUser?: AppUser | null
  ): Promise<boolean> {
    if (!adminUser || adminUser.role !== 'admin') {
      return false;
    }

    StorageService.updateAppProblemReportStatus(reportId, status);

    let accessToken = '';
    if (supabase) {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        accessToken = session?.access_token || '';
      } catch {
        // ignore
      }
    }

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'x-admin-user-id': adminUser.id,
        'x-admin-email': adminUser.email || '',
      };
      if (accessToken) {
        headers.Authorization = `Bearer ${accessToken}`;
      }
      await fetch(`/api/problem-reports/${encodeURIComponent(reportId)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status }),
      });
    } catch {
      // ignore
    }

    if (!supabase) {
      return true;
    }

    try {
      const { error } = await supabase
        .from('app_problem_reports')
        .update({ status })
        .eq('id', reportId);
      return !error;
    } catch {
      return true;
    }
  },
};

// ==============================================================================
// 9. DIAGNÓSTICO E VALIDAÇÃO DE CONEXÃO
// ==============================================================================
export interface SupabaseDiagnosticResult {
  isConfigured: boolean;
  supabaseUrl: string;
  hasAnonKey: boolean;
  connected: boolean;
  latencyMs?: number;
  tables: {
    name: string;
    accessible: boolean;
    count?: number;
    error?: string;
  }[];
  message: string;
}

export const checkSupabaseConnection = async (isAdmin = false): Promise<SupabaseDiagnosticResult> => {
  if (!isAdmin) {
    return {
      isConfigured: false,
      supabaseUrl: 'Restrito',
      hasAnonKey: false,
      connected: false,
      tables: [],
      message: 'Acesso ao banco de dados Supabase restrito exclusivamente ao administrador.'
    };
  }

  const configured = isSupabaseConfigured();
  const maskedUrl = supabaseUrl ? supabaseUrl.replace(/^(https:\/\/[^.]+).*/, '$1.supabase.co') : 'Não configurado';

  if (!configured || !supabase) {
    return {
      isConfigured: false,
      supabaseUrl: maskedUrl,
      hasAnonKey: Boolean(supabaseAnonKey),
      connected: false,
      tables: [],
      message: 'As variáveis VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY ainda não foram configuradas com as credenciais do seu projeto. O app está operando em Modo Local (resiliente).'
    };
  }

  const startTime = performance.now();
  const tablesToCheck = ['products', 'producers', 'orders', 'categories', 'seals', 'profiles'];
  const tableResults: SupabaseDiagnosticResult['tables'] = [];

  let anySuccess = false;

  for (const tableName of tablesToCheck) {
    try {
      const { count, error } = await supabase
        .from(tableName)
        .select('*', { count: 'exact', head: true });

      if (error) {
        tableResults.push({
          name: tableName,
          accessible: false,
          error: error.message
        });
      } else {
        anySuccess = true;
        tableResults.push({
          name: tableName,
          accessible: true,
          count: count ?? 0
        });
      }
    } catch (err: any) {
      tableResults.push({
        name: tableName,
        accessible: false,
        error: err?.message || 'Falha na requisição'
      });
    }
  }

  const latencyMs = Math.round(performance.now() - startTime);

  return {
    isConfigured: true,
    supabaseUrl: maskedUrl,
    hasAnonKey: Boolean(supabaseAnonKey),
    connected: anySuccess,
    latencyMs,
    tables: tableResults,
    message: anySuccess
      ? `Conexão ativa e operando com sucesso! Tempo de resposta: ${latencyMs}ms.`
      : 'As credenciais foram detectadas, mas as tabelas ainda não responderam. Verifique se executou o script supabase/schema.sql no SQL Editor do Supabase.'
  };
};
