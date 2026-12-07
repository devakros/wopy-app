import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { ChatInputBar } from './components/ChatInputBar';
import { ChatThread } from './components/ChatThread';
import { ClientesView } from './components/ClientesView';
import { CustomerDetailModal } from './components/CustomerDetailModal';
import { CustomerDetailView } from './components/CustomerDetailView';
import { InventarioView } from './components/InventarioView';
import { LibretaView } from './components/LibretaView';
import { NotasView } from './components/NotasView';
import { NotificationsSheet } from './components/NotificationsSheet';
import { PushNavigator } from './components/PushNavigator';
import { SettingsView, type SettingsRoute } from './components/SettingsView';
import { SideDrawer } from './components/SideDrawer';
import { WopyHeader } from './components/WopyHeader';
import { WorkspaceViews } from './components/WorkspaceViews';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { supabase } from './lib/supabase';
import { sendWopyChatDirect } from './services/wopyGeminiClient';
import {
  addMoreToDebtInSupabase,
  applyBulkInventoryPriceUpdateInSupabase,
  archiveDebtInSupabase,
  clearCompletedNoteItemsInSupabase,
  createClientInSupabase,
  createNoteGroupInSupabase,
  createNoteItemInSupabase,
  createProductInSupabase,
  deleteClientInSupabase,
  deleteDebtInSupabase,
  deleteNoteGroupInSupabase,
  deleteNoteItemInSupabase,
  deleteProductInSupabase,
  ensureCategoryInSupabase,
  fetchWorkspaceSnapshot,
  registerDebtInSupabase,
  registerDebtPaymentInSupabase,
  renameNoteGroupInSupabase,
  restockProductInSupabase,
  restoreDebtInSupabase,
  toggleNoteItemInSupabase,
  updateClientInSupabase,
  updateDebtInSupabase,
  updateProductInSupabase,
} from './services/wopySupabase';
import type {
  AppNotification,
  ChatAttachment,
  ChatMessage,
  Customer,
  DebtItem,
  NoteGroup,
  NoteItem,
  NotificationPreferences,
  ProductItem,
  StoreSettings,
  ThemePreference,
  ToolId,
} from './types/wopy';
import {
  type CreateCustomerInput,
  type UpdateCustomerInput,
  buildCustomerNotifications,
} from './utils/customerLogic';
import {
  BCV_API_URL,
  type CreateDebtInput,
  normalizeSearchText,
  parseBcvApiResponse,
} from './utils/debtLogic';
import {
  DEFAULT_PINNED_IDS,
  getGreetingFirstName,
  toggleToolPin,
} from './utils/drawerLogic';
import { type CreateProductInput } from './utils/inventoryLogic';
import { countUnreadNotifications } from './utils/notificationLogic';
import {
  loadCachedBcvRate,
  loadNotes,
  loadNotificationPreferences,
  loadPinnedToolIds,
  loadStoreSettings,
  loadThemePreference,
  loadUserName,
  saveCachedBcvRate,
  saveNotes,
  saveNotificationPreferences,
  savePinnedToolIds,
  saveStoreSettings,
  saveThemePreference,
  saveUserName,
} from './utils/storage';
import {
  INITIAL_NAV_STACK,
  type AppRoute,
  type NavEntry,
  getActiveToolFromStack,
  markDrawersSilentAndPush,
  popStackEntry,
  preparePopToRoot,
  pushStackEntry,
  routeToActiveTool,
  stripSilentDrawersBelowTop,
  toolIdToRoute,
} from './utils/navigationStack';
import {
  type ChatLoadingStatus,
  INITIAL_CHAT_STATUS,
} from './utils/chatStatusLogic';
import { mapGeminiClientError } from './utils/geminiErrorLogic';
import { resolveIsDarkTheme } from './utils/themeLogic';

export default function App() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [debts, setDebts] = useState<DebtItem[]>([]);
  const [archivedDebts, setArchivedDebts] = useState<DebtItem[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [noteGroups, setNoteGroups] = useState<NoteGroup[]>([]);
  const [userName, setUserName] = useState<string>(() => loadUserName());
  const [pinnedToolIds, setPinnedToolIds] = useState<ToolId[]>(() =>
    loadPinnedToolIds()
  );
  const [navStack, setNavStack] = useState<NavEntry[]>(INITIAL_NAV_STACK);
  const navKeyCounterRef = useRef(0);
  const drawerCleanupTimerRef = useRef<number | null>(null);
  const reopenNotificationsRef = useRef(false);
  const realtimeTimerRef = useRef<number | null>(null);

  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [isCreatingManual, setIsCreatingManual] = useState(false);

  const [readNotificationIds, setReadNotificationIds] = useState<string[]>([]);
  const [clearedNotificationIds, setClearedNotificationIds] = useState<string[]>([]);
  const [themePreference, setThemePreference] = useState<ThemePreference>(() =>
    loadThemePreference()
  );
  const [notificationPrefs, setNotificationPrefs] =
    useState<NotificationPreferences>(() => loadNotificationPreferences());

  const [notes, setNotes] = useState<NoteItem[]>(() => loadNotes());
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(() =>
    loadStoreSettings()
  );
  const [bcvRate, setBcvRate] = useState<number>(() => loadCachedBcvRate());

  const isOnline = useOnlineStatus();
  const activeTool = useMemo(() => getActiveToolFromStack(navStack), [navStack]);

  const applyWorkspaceSnapshot = useCallback(
    (snapshot: {
      categories: Array<{ name: string }>;
      products: ProductItem[];
      customers: Customer[];
      debts: DebtItem[];
      archivedDebts?: DebtItem[];
      noteGroups?: NoteGroup[];
    }) => {
      setCustomers(snapshot.customers);
      setDebts(snapshot.debts);
      setArchivedDebts(snapshot.archivedDebts ?? []);
      setProducts(snapshot.products);
      setCustomCategories(snapshot.categories.map((cat) => cat.name));
      if (snapshot.noteGroups) {
        setNoteGroups(snapshot.noteGroups);
      }
    },
    []
  );

  const refreshWorkspace = useCallback(async () => {
    try {
      const snapshot = await fetchWorkspaceSnapshot(supabase);
      applyWorkspaceSnapshot(snapshot);
    } catch (err) {
      console.error('[Wopy Supabase sync error]', err);
    }
  }, [applyWorkspaceSnapshot]);

  useEffect(() => {
    void refreshWorkspace();

    const scheduleRefresh = () => {
      if (realtimeTimerRef.current !== null) {
        window.clearTimeout(realtimeTimerRef.current);
      }
      realtimeTimerRef.current = window.setTimeout(() => {
        void refreshWorkspace();
      }, 250);
    };

    const channel = supabase
      .channel('wopy-realtime-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'clients' },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'client_activity_log' },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'categories' },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'inventory' },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'debts' },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'debt_items' },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'note_groups' },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'note_items' },
        scheduleRefresh
      )
      .subscribe();

    return () => {
      if (realtimeTimerRef.current !== null) {
        window.clearTimeout(realtimeTimerRef.current);
      }
      void supabase.removeChannel(channel);
    };
  }, [refreshWorkspace]);

  useEffect(() => {
    return () => {
      if (drawerCleanupTimerRef.current !== null) {
        window.clearTimeout(drawerCleanupTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const isDark = resolveIsDarkTheme(themePreference, mediaQuery.matches);
      document.documentElement.classList.toggle('dark', isDark);
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      if (themeMeta) {
        themeMeta.setAttribute('content', isDark ? '#111115' : '#F4F4F5');
      }
    };

    applyTheme();
    if (themePreference === 'system') {
      mediaQuery.addEventListener('change', applyTheme);
      return () => mediaQuery.removeEventListener('change', applyTheme);
    }
  }, [themePreference]);

  useEffect(() => {
    let active = true;
    fetch(BCV_API_URL)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json) return;
        const parsed = parseBcvApiResponse(json);
        if (parsed && parsed > 0) {
          setBcvRate(parsed);
          saveCachedBcvRate(parsed);
        }
      })
      .catch(() => {
        // Keep cached BCV rate when offline
      });
    return () => {
      active = false;
    };
  }, []);

  const greetingName = useMemo(() => getGreetingFirstName(userName), [userName]);

  const notifications = useMemo<AppNotification[]>(() => {
    const missingWa = buildCustomerNotifications(customers);
    const overdueDebts: AppNotification[] = debts
      .filter((d) => d.status === 'overdue')
      .map((d) => ({
        id: `overdue_${d.id}`,
        title: `Cobro vencido: ${d.customerName}`,
        description: `Saldo pendiente de $${d.amountUsd} USD (${d.dueDateLabel}).`,
        timeAgo: 'En mora',
        isRead: false,
        kind: 'payment',
        customerId: d.clientId,
        createdAt: d.createdAt,
      }));

    return [...overdueDebts, ...missingWa]
      .filter((n) => !clearedNotificationIds.includes(n.id))
      .map((n) => ({
        ...n,
        isRead: readNotificationIds.includes(n.id),
      }));
  }, [customers, debts, clearedNotificationIds, readNotificationIds]);

  const unreadNotificationCount = useMemo(
    () => countUnreadNotifications(notifications),
    [notifications]
  );

  const handleSaveProfile = useCallback(
    ({ userName: nextName, storeName }: { userName: string; storeName: string }) => {
      const savedName = saveUserName(nextName);
      setUserName(savedName);
      setStoreSettings((prev) => {
        const nextStore = { ...prev, storeName: storeName.trim() || prev.storeName };
        saveStoreSettings(nextStore);
        return nextStore;
      });
    },
    []
  );

  const handleChangeTheme = useCallback((nextTheme: ThemePreference) => {
    setThemePreference(nextTheme);
    saveThemePreference(nextTheme);
  }, []);

  const handleChangeNotificationPrefs = useCallback(
    (nextPrefs: NotificationPreferences) => {
      setNotificationPrefs(nextPrefs);
      saveNotificationPreferences(nextPrefs);
    },
    []
  );

  const handleTogglePin = (toolId: ToolId) => {
    setPinnedToolIds((prev) => {
      const next = toggleToolPin(prev, toolId);
      savePinnedToolIds(next);
      return next;
    });
  };

  const handleResetPins = () => {
    setPinnedToolIds([...DEFAULT_PINNED_IDS]);
    savePinnedToolIds([...DEFAULT_PINNED_IDS]);
  };

  const handleMarkNotificationRead = useCallback((notificationId: string) => {
    setReadNotificationIds((prev) =>
      prev.includes(notificationId) ? prev : [...prev, notificationId]
    );
  }, []);

  const handleClearNotifications = useCallback(() => {
    setClearedNotificationIds((prev) => [
      ...new Set([...prev, ...notifications.map((n) => n.id)]),
    ]);
  }, [notifications]);

  const handleResetNotifications = useCallback(() => {
    setClearedNotificationIds([]);
    setReadNotificationIds([]);
  }, []);

  const handleAddDebt = useCallback(
    async (input: CreateDebtInput) => {
      try {
        const targetNorm = normalizeSearchText(input.customerName);
        const matchedCustomer = customers.find(
          (c) => normalizeSearchText(c.name) === targetNorm
        );
        await registerDebtInSupabase(supabase, {
          ...input,
          clientId: matchedCustomer?.id,
        });
        await refreshWorkspace();
      } catch (err) {
        console.error('[Wopy register debt error]', err);
      }
    },
    [customers, refreshWorkspace]
  );

  const handleAddMoreToDebt = useCallback(
    async (
      debtId: string,
      clientId: string | undefined,
      input: CreateDebtInput
    ) => {
      try {
        await addMoreToDebtInSupabase(supabase, {
          debtId,
          clientId,
          amountUsd: input.amountUsd,
          dueDateInput: input.dueDateInput,
          items: input.items,
        });
        await refreshWorkspace();
      } catch (err) {
        console.error('[Wopy add more to debt error]', err);
      }
    },
    [refreshWorkspace]
  );

  const handleUpdateDebt = useCallback(
    async (
      debtId: string,
      clientId: string | undefined,
      input: CreateDebtInput
    ) => {
      try {
        await updateDebtInSupabase(supabase, {
          debtId,
          clientId,
          amountUsd: input.amountUsd,
          dueDateInput: input.dueDateInput,
          items: input.items,
        });
        await refreshWorkspace();
      } catch (err) {
        console.error('[Wopy update debt error]', err);
      }
    },
    [refreshWorkspace]
  );

  const handleRegisterDebtPayment = useCallback(
    async (debt: DebtItem, amountUsd: number) => {
      if (!debt.clientId) {
        throw new Error('No se encontró el cliente asociado a esta deuda.');
      }
      await registerDebtPaymentInSupabase(supabase, {
        clientId: debt.clientId,
        debtId: debt.id,
        amountUsd,
      });
      await refreshWorkspace();
    },
    [refreshWorkspace]
  );

  const handleArchiveDebt = useCallback(
    async (debtId: string) => {
      try {
        await archiveDebtInSupabase(supabase, debtId);
        await refreshWorkspace();
      } catch (err) {
        console.error('[Wopy archive debt error]', err);
      }
    },
    [refreshWorkspace]
  );

  const handleRestoreDebt = useCallback(
    async (debtId: string) => {
      try {
        await restoreDebtInSupabase(supabase, debtId);
        await refreshWorkspace();
      } catch (err) {
        console.error('[Wopy restore debt error]', err);
      }
    },
    [refreshWorkspace]
  );

  const handleDeleteDebt = useCallback(
    async (debtId: string) => {
      try {
        await deleteDebtInSupabase(supabase, debtId);
        await refreshWorkspace();
      } catch (err) {
        console.error('[Wopy delete debt error]', err);
      }
    },
    [refreshWorkspace]
  );

  const [activeCustomerId, setActiveCustomerId] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState<ChatLoadingStatus>(
    INITIAL_CHAT_STATUS
  );
  const inFlightRef = useRef(false);

  const nextNavKey = useCallback((route: AppRoute) => {
    navKeyCounterRef.current += 1;
    return `nav_${navKeyCounterRef.current}_${route}`;
  }, []);

  const pushRoute = useCallback(
    (route: AppRoute) => {
      setNavStack((prev) => pushStackEntry(prev, route, nextNavKey(route)));
    },
    [nextNavKey]
  );

  const popRoute = useCallback(() => {
    setNavStack((prev) => {
      const top = prev[prev.length - 1];
      if (top?.route === 'settings' && reopenNotificationsRef.current) {
        reopenNotificationsRef.current = false;
        window.setTimeout(() => setIsNotificationsOpen(true), 220);
      }
      return popStackEntry(prev);
    });
  }, []);

  const popToChat = useCallback(() => {
    reopenNotificationsRef.current = false;
    setNavStack((prev) => {
      if (prev.length <= 1) return prev;
      if (prev.length === 2) return [prev[0]];
      const prepared = preparePopToRoot(prev);
      window.requestAnimationFrame(() => {
        setNavStack((curr) => [curr[0]]);
      });
      return prepared;
    });
  }, []);

  const handleSelectToolFromDrawer = useCallback(
    (toolId: ToolId) => {
      if (toolId === 'chat') {
        popToChat();
        return;
      }

      const targetRoute = toolIdToRoute(toolId);
      setNavStack((prev) =>
        markDrawersSilentAndPush(prev, targetRoute, nextNavKey(targetRoute))
      );

      if (drawerCleanupTimerRef.current !== null) {
        window.clearTimeout(drawerCleanupTimerRef.current);
      }
      drawerCleanupTimerRef.current = window.setTimeout(() => {
        setNavStack((prev) => stripSilentDrawersBelowTop(prev));
      }, 340);
    },
    [nextNavKey, popToChat]
  );

  const handleNewConversation = () => {
    setMessages([]);
    setActiveCustomerId(null);
    popToChat();
  };

  const handleSendMessage = async (text: string, attachment?: ChatAttachment) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;

    const userMessage: ChatMessage = {
      id: `msg_u_${Date.now().toString(36)}`,
      role: 'user',
      text,
      attachment,
      createdAt: new Date().toISOString(),
    };

    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setLoadingStatus(INITIAL_CHAT_STATUS);
    setIsSending(true);

    try {
      const data = await sendWopyChatDirect({
        messages: nextMessages
          .filter((m) => !m.isError)
          .slice(-16)
          .map((m) => ({
            role: m.role,
            text: m.text,
            attachment: m.attachment
              ? { mimeType: m.attachment.mimeType, dataUrl: m.attachment.dataUrl }
              : undefined,
          })),
        activeCustomerId,
        userName: greetingName,
        storeName: storeSettings.storeName,
        bcvRate,
        onStatus: (nextStatus) => setLoadingStatus(nextStatus),
      });

      if (data.actions && data.actions.length > 0) {
        const actionCustomers = data.actions
          .map((a) => a.customer)
          .filter((c): c is Customer => Boolean(c));
        if (actionCustomers.length > 0) {
          setCustomers((prev) => {
            const byId = new Map(prev.map((c) => [c.id, c]));
            for (const c of actionCustomers) {
              const existing = byId.get(c.id);
              byId.set(c.id, existing ? { ...existing, ...c } : c);
            }
            return Array.from(byId.values());
          });
        }
      }

      if (data.mutated) {
        void refreshWorkspace();
      }

      if (data.activeCustomerId !== undefined) {
        setActiveCustomerId(data.activeCustomerId);
      }

      const assistantMessage: ChatMessage = {
        id: `msg_a_${Date.now().toString(36)}`,
        role: 'assistant',
        text: data.reply || 'Listo.',
        actions: data.actions,
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err: unknown) {
      const errorText =
        err instanceof Error && err.message.trim().length > 0
          ? err.message
          : mapGeminiClientError(err, { isOnline }).message;
      const errorMessage: ChatMessage = {
        id: `msg_e_${Date.now().toString(36)}`,
        role: 'assistant',
        text: errorText,
        isError: true,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      inFlightRef.current = false;
      setIsSending(false);
    }
  };

  const handleSaveCustomerModal = async (data: {
    id?: string;
    name: string;
    whatsapp: string;
    badgeLabel: string;
    preferredSize: string;
    notes: string;
  }) => {
    try {
      if (data.id) {
        await updateClientInSupabase(supabase, data.id, {
          name: data.name,
          whatsapp: data.whatsapp,
          notes: data.notes,
        });
        setSelectedCustomer(null);
      } else {
        await createClientInSupabase(supabase, {
          name: data.name,
          whatsapp: data.whatsapp,
          notes: data.notes,
        });
        setIsCreatingManual(false);
      }
      await refreshWorkspace();
    } catch (err) {
      console.error('[Wopy save customer modal error]', err);
    }
  };

  const handleDeleteCustomer = async (customerId: string) => {
    try {
      await deleteClientInSupabase(supabase, customerId);
      if (activeCustomerId === customerId) {
        setActiveCustomerId(null);
      }
      setSelectedCustomer(null);
      await refreshWorkspace();
    } catch (err) {
      console.error('[Wopy delete customer error]', err);
    }
  };

  const handleCreateCustomerFromView = useCallback(
    async (input: CreateCustomerInput) => {
      try {
        await createClientInSupabase(supabase, input);
        await refreshWorkspace();
      } catch (err) {
        console.error('[Wopy create customer error]', err);
      }
    },
    [refreshWorkspace]
  );

  const handleUpdateCustomerFromDetail = useCallback(
    async (customerId: string, updates: UpdateCustomerInput) => {
      try {
        await updateClientInSupabase(supabase, customerId, updates);
        await refreshWorkspace();
      } catch (err) {
        console.error('[Wopy update customer error]', err);
      }
    },
    [refreshWorkspace]
  );

  const handleCreateCategory = useCallback(
    async (categoryName: string) => {
      const cleaned = categoryName.trim();
      if (!cleaned) return;
      try {
        await ensureCategoryInSupabase(supabase, cleaned);
        await refreshWorkspace();
      } catch (err) {
        console.error('[Wopy create category error]', err);
      }
    },
    [refreshWorkspace]
  );

  const handleCreateProduct = useCallback(
    async (input: CreateProductInput) => {
      try {
        await createProductInSupabase(supabase, input);
        await refreshWorkspace();
      } catch (err) {
        console.error('[Wopy create product error]', err);
      }
    },
    [refreshWorkspace]
  );

  const handleUpdateProduct = useCallback(
    async (productId: string, updates: Partial<ProductItem>) => {
      try {
        await updateProductInSupabase(supabase, productId, updates);
        await refreshWorkspace();
      } catch (err) {
        console.error('[Wopy update product error]', err);
      }
    },
    [refreshWorkspace]
  );

  const handleDeleteProduct = useCallback(
    async (productId: string) => {
      try {
        await deleteProductInSupabase(supabase, productId);
        await refreshWorkspace();
      } catch (err) {
        console.error('[Wopy delete product error]', err);
      }
    },
    [refreshWorkspace]
  );

  const handleRestockProduct = useCallback(
    async (productId: string, quantity: number) => {
      try {
        await restockProductInSupabase(supabase, productId, quantity);
        await refreshWorkspace();
      } catch (err) {
        console.error('[Wopy restock product error]', err);
      }
    },
    [refreshWorkspace]
  );

  const handleMarkPreorderReceived = useCallback(
    async (productId: string, quantity: number) => {
      try {
        await restockProductInSupabase(supabase, productId, quantity);
        await refreshWorkspace();
      } catch (err) {
        console.error('[Wopy mark preorder received error]', err);
      }
    },
    [refreshWorkspace]
  );

  const handleApplyBulkPrice = useCallback(
    async (updates: Array<{ productId: string; newPriceUsd: number }>) => {
      if (!isOnline) {
        throw new Error(
          'Sin conexión a internet. Conéctate para aplicar los precios en Supabase.'
        );
      }
      try {
        await applyBulkInventoryPriceUpdateInSupabase(supabase, updates);
        await refreshWorkspace();
      } catch (err: unknown) {
        throw new Error(
          err instanceof Error && err.message.trim().length > 0
            ? err.message
            : 'No se pudieron aplicar los cambios de precio.'
        );
      }
    },
    [isOnline, refreshWorkspace]
  );

  const handleCreateNoteGroup = useCallback(
    async (title: string): Promise<NoteGroup> => {
      const created = await createNoteGroupInSupabase(supabase, { title });
      setNoteGroups((prev) => [...prev, created]);
      void refreshWorkspace();
      return created;
    },
    [refreshWorkspace]
  );

  const handleRenameNoteGroup = useCallback(
    async (groupId: string, nextTitle: string) => {
      setNoteGroups((prev) =>
        prev.map((g) => (g.id === groupId ? { ...g, title: nextTitle } : g))
      );
      await renameNoteGroupInSupabase(supabase, groupId, nextTitle);
      void refreshWorkspace();
    },
    [refreshWorkspace]
  );

  const handleDeleteNoteGroup = useCallback(
    async (groupId: string) => {
      setNoteGroups((prev) => prev.filter((g) => g.id !== groupId));
      await deleteNoteGroupInSupabase(supabase, groupId);
      void refreshWorkspace();
    },
    [refreshWorkspace]
  );

  const handleCreateNoteItem = useCallback(
    async (groupId: string, text: string) => {
      const created = await createNoteItemInSupabase(supabase, { groupId, text });
      setNoteGroups((prev) =>
        prev.map((g) =>
          g.id === groupId ? { ...g, items: [...g.items, created] } : g
        )
      );
      void refreshWorkspace();
    },
    [refreshWorkspace]
  );

  const handleToggleNoteItem = useCallback(
    async (itemId: string, nextCompleted: boolean) => {
      setNoteGroups((prev) =>
        prev.map((g) => ({
          ...g,
          items: g.items.map((it) =>
            it.id === itemId ? { ...it, isCompleted: nextCompleted } : it
          ),
        }))
      );
      await toggleNoteItemInSupabase(supabase, itemId, nextCompleted);
      void refreshWorkspace();
    },
    [refreshWorkspace]
  );

  const handleDeleteNoteItem = useCallback(
    async (itemId: string) => {
      setNoteGroups((prev) =>
        prev.map((g) => ({
          ...g,
          items: g.items.filter((it) => it.id !== itemId),
        }))
      );
      await deleteNoteItemInSupabase(supabase, itemId);
      void refreshWorkspace();
    },
    [refreshWorkspace]
  );

  const handleClearCompletedNoteItems = useCallback(
    async (groupId: string) => {
      setNoteGroups((prev) =>
        prev.map((g) =>
          g.id === groupId
            ? { ...g, items: g.items.filter((it) => !it.isCompleted) }
            : g
        )
      );
      await clearCompletedNoteItemsInSupabase(supabase, groupId);
      void refreshWorkspace();
    },
    [refreshWorkspace]
  );

  const handleSelectCustomerById = (customerId: string) => {
    const found = customers.find((c) => c.id === customerId);
    if (found) {
      setSelectedCustomer(found);
    }
  };

  const renderRoute = (entry: NavEntry, _index: number, isTop: boolean) => {
    const { route } = entry;

    if (route === 'chat') {
      return (
        <>
          <WopyHeader
            onOpenMenu={() => pushRoute('drawer')}
            onOpenNotifications={() => setIsNotificationsOpen(true)}
            unreadCount={unreadNotificationCount}
            isNotificationsOpen={isNotificationsOpen}
          />

          {!isOnline && (
            <div className="mx-auto mt-1 flex items-center gap-1.5 rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-medium text-[#92400E]">
              <WifiOff className="h-3.5 w-3.5" />
              <span>Sin conexión — Tus clientes locales siguen disponibles</span>
            </div>
          )}

          <ChatThread
            messages={messages}
            customers={customers}
            userName={greetingName}
            isSending={isSending}
            loadingStatus={loadingStatus}
            onSelectCustomer={(customer) => pushRoute(`customer:${customer.id}`)}
            onOpenCustomerById={(clientId) => {
              if (clientId && customers.some((c) => c.id === clientId)) {
                pushRoute(`customer:${clientId}`);
              } else {
                pushRoute('tool:clientes');
              }
            }}
            onOpenLibreta={() => pushRoute('tool:libreta')}
            onOpenInventory={() => pushRoute('tool:inventario')}
            onOpenNotas={() => pushRoute('tool:notas')}
            onApplyBulkPrice={handleApplyBulkPrice}
          />

          <ChatInputBar
            onSend={handleSendMessage}
            onOpenCustomers={() => pushRoute('tool:clientes')}
            disabled={isSending}
          />
        </>
      );
    }

    if (route === 'drawer') {
      return (
        <SideDrawer
          isTop={isTop}
          onClose={popRoute}
          activeTool={activeTool}
          pinnedToolIds={pinnedToolIds}
          userName={userName}
          onSelectTool={handleSelectToolFromDrawer}
          onTogglePin={handleTogglePin}
          onOpenSettings={() => {
            reopenNotificationsRef.current = false;
            pushRoute('settings');
          }}
        />
      );
    }

    if (route === 'tool:libreta') {
      return (
        <LibretaView
          debts={debts}
          archivedDebts={archivedDebts}
          customers={customers}
          products={products}
          onAddDebt={handleAddDebt}
          onAddMoreToDebt={handleAddMoreToDebt}
          onUpdateDebt={handleUpdateDebt}
          onRegisterPayment={handleRegisterDebtPayment}
          onArchiveDebt={handleArchiveDebt}
          onRestoreDebt={handleRestoreDebt}
          onDeleteDebt={handleDeleteDebt}
          onOpenMenu={() => pushRoute('drawer')}
        />
      );
    }

    if (route === 'tool:clientes') {
      return (
        <ClientesView
          customers={customers}
          onOpenMenu={() => pushRoute('drawer')}
          onSelectCustomer={(customer) => pushRoute(`customer:${customer.id}`)}
          onCreateCustomer={handleCreateCustomerFromView}
        />
      );
    }

    if (route === 'tool:inventario' || (route as string) === 'tool:productos') {
      return (
        <InventarioView
          products={products}
          customCategories={customCategories}
          onOpenMenu={() => pushRoute('drawer')}
          onCreateCategory={handleCreateCategory}
          onCreateProduct={handleCreateProduct}
          onUpdateProduct={handleUpdateProduct}
          onDeleteProduct={handleDeleteProduct}
          onRestockProduct={handleRestockProduct}
          onMarkPreorderReceived={handleMarkPreorderReceived}
        />
      );
    }

    if (route === 'tool:notas') {
      return (
        <NotasView
          noteGroups={noteGroups}
          onOpenMenu={() => pushRoute('drawer')}
          onCreateGroup={handleCreateNoteGroup}
          onRenameGroup={handleRenameNoteGroup}
          onDeleteGroup={handleDeleteNoteGroup}
          onCreateItem={handleCreateNoteItem}
          onToggleItem={handleToggleNoteItem}
          onDeleteItem={handleDeleteNoteItem}
          onClearCompleted={handleClearCompletedNoteItems}
        />
      );
    }

    if (route.startsWith('customer:')) {
      const targetId = route.slice('customer:'.length);
      const targetCustomer = customers.find((c) => c.id === targetId);
      if (!targetCustomer) {
        return (
          <ClientesView
            customers={customers}
            onOpenMenu={() => pushRoute('drawer')}
            onSelectCustomer={(customer) => pushRoute(`customer:${customer.id}`)}
            onCreateCustomer={handleCreateCustomerFromView}
          />
        );
      }
      return (
        <CustomerDetailView
          customer={targetCustomer}
          allCustomers={customers}
          debts={debts}
          products={products}
          onBack={popRoute}
          onUpdateCustomer={handleUpdateCustomerFromDetail}
          onDeleteCustomer={async (id) => {
            await handleDeleteCustomer(id);
            popRoute();
          }}
          onAddDebt={handleAddDebt}
        />
      );
    }

    if (route.startsWith('tool:')) {
      const tool = routeToActiveTool(route) as Exclude<ToolId, 'chat'>;
      return (
        <>
          <WopyHeader
            onOpenMenu={() => pushRoute('drawer')}
            onOpenNotifications={() => setIsNotificationsOpen(true)}
            unreadCount={unreadNotificationCount}
            isNotificationsOpen={isNotificationsOpen}
          />

          <WorkspaceViews
            activeTool={tool}
            onPopBack={popRoute}
            onBackToChat={(prefillPrompt) => {
              popToChat();
              if (prefillPrompt) {
                void handleSendMessage(prefillPrompt);
              }
            }}
            customers={customers}
            onSelectCustomer={(c) => setSelectedCustomer(c)}
            onCreateCustomerManual={() => setIsCreatingManual(true)}
            notes={notes}
            onAddNote={(text) => {
              const next = [
                {
                  id: `note_${Date.now().toString(36)}`,
                  text,
                  completed: false,
                  createdAt: new Date().toISOString(),
                },
                ...notes,
              ];
              setNotes(next);
              saveNotes(next);
            }}
            onToggleNote={(id) => {
              const next = notes.map((n) =>
                n.id === id ? { ...n, completed: !n.completed } : n
              );
              setNotes(next);
              saveNotes(next);
            }}
            onDeleteNote={(id) => {
              const next = notes.filter((n) => n.id !== id);
              setNotes(next);
              saveNotes(next);
            }}
            products={products}
            onAddProduct={(prod) => {
              void handleCreateProduct({
                name: prod.name,
                category: prod.category,
                price: prod.price,
                sizes: prod.sizes,
                stock: prod.stock,
              });
            }}
            onAdjustStock={(id, delta) => {
              const target = products.find((p) => p.id === id);
              if (!target) return;
              void handleUpdateProduct(id, {
                stock: Math.max(0, target.stock + delta),
              });
            }}
            storeSettings={storeSettings}
            onSaveStoreSettings={(next) => {
              setStoreSettings(next);
              saveStoreSettings(next);
            }}
          />
        </>
      );
    }

    return (
      <SettingsView
        route={route as SettingsRoute}
        isTop={isTop}
        onNavigateSubView={(subRoute) => pushRoute(subRoute)}
        onBack={popRoute}
        userName={userName}
        storeSettings={storeSettings}
        onSaveProfile={handleSaveProfile}
        themePreference={themePreference}
        onChangeTheme={handleChangeTheme}
        notificationPrefs={notificationPrefs}
        onChangeNotificationPrefs={handleChangeNotificationPrefs}
        onNewConversation={handleNewConversation}
        onResetPins={handleResetPins}
        onResetNotifications={handleResetNotifications}
      />
    );
  };

  return (
    <div className="relative flex h-dvh w-full flex-col overflow-x-hidden bg-[#F4F4F5] text-[#18181B] dark:bg-[#111115] dark:text-[#F4F4F5]">
      <PushNavigator stack={navStack} renderRoute={renderRoute} />

      <NotificationsSheet
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        onOpenMenu={() => pushRoute('drawer')}
        onOpenSettings={() => {
          reopenNotificationsRef.current = true;
          pushRoute('settings');
        }}
        notifications={notifications}
        onMarkAsRead={handleMarkNotificationRead}
        onClearAll={handleClearNotifications}
        onSelectCustomerById={handleSelectCustomerById}
      />

      <CustomerDetailModal
        customer={selectedCustomer}
        isCreating={isCreatingManual}
        onClose={() => {
          setSelectedCustomer(null);
          setIsCreatingManual(false);
        }}
        onSave={handleSaveCustomerModal}
        onDelete={handleDeleteCustomer}
      />
    </div>
  );
}
