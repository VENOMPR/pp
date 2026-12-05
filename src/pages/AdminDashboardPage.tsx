import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  App as AntdApp,
  Button,
  Card,
  Descriptions,
  Drawer,
  Empty,
  Form,
  Input,
  InputNumber,
  Layout,
  Menu,
  Modal,
  Select,
  Skeleton,
  Space,
  Statistic,
  Switch,
  Table,
  Tag,
  Timeline,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  AuditOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  DashboardOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  HistoryOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  MoonOutlined,
  ReloadOutlined,
  SearchOutlined,
  SettingOutlined,
  SlidersOutlined,
  StopOutlined,
  SunOutlined,
  SyncOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons';
import {
  apiRequest,
  type AdminSessionDetail,
  type AdminSessionListItem,
  type AdminStatsDTO,
  type AdminUserDTO,
} from '../lib/api';
import { STATUS_META, type AdminDecision, type SessionStatus } from '../lib/stateMachine';
import { useThemeMode } from '../components/ThemeProvider';
import { WidgetBuilderPanel } from '../components/WidgetBuilderPanel';

const { Header, Sider, Content } = Layout;

type NavKey =
  | 'overview'
  | 'sessions-all'
  | 'sessions-pending'
  | 'sessions-active'
  | 'sessions-completed'
  | 'sessions-rejected'
  | 'widget-builder'
  | 'audit'
  | 'settings';

interface AuditLogItem {
  id: string;
  actorType: string;
  action: string;
  resourceType: string;
  resourceId: string | null;
  detailsJson: string | null;
  ipAddress: string | null;
  createdAt: string;
  admin: AdminUserDTO | null;
}

interface AdminActionItem {
  id: string;
  action: AdminDecision;
  note: string | null;
  previousStatus: SessionStatus;
  newStatus: SessionStatus;
  createdAt: string;
  admin: AdminUserDTO;
  session: { id: string; maskedIdentifier: string };
}

interface SettingsDTO {
  id: string;
  sessionExpirationMinutes: number;
  verificationExpirationSeconds: number;
  maxVerificationAttempts: number;
  autoCleanupEnabled: boolean;
  rateLimitPerMinute: number;
}

const STATUS_TAG_COLOR: Record<SessionStatus, string> = {
  CREATED: 'default',
  STEP_1_PENDING: 'gold',
  STEP_1_APPROVED: 'blue',
  STEP_2_PENDING: 'gold',
  STEP_2_APPROVED: 'cyan',
  VERIFICATION_PENDING: 'processing',
  RETRY_REQUIRED: 'orange',
  REJECTED: 'error',
  SUCCESS: 'success',
  EXPIRED: 'default',
  CANCELLED: 'default',
};

function ReviewDetails({ session }: { session: AdminSessionDetail }) {
  const steps = new Map<number, Array<{ id?: string; label: string; value: string }>>();
  for (const event of session.events) {
    if (!/^(STEP_\d+_(RE)?SUBMITTED|CODE_SUBMITTED|INTERNAL_CODE_CHECKED)$/.test(event.type)) continue;
    steps.delete(event.step);
    if (!event.metadataJson) continue;
    try {
      const { reviewDetails } = JSON.parse(event.metadataJson);
      if (Array.isArray(reviewDetails)) {
        const rows = reviewDetails.filter(row => typeof row?.label === 'string' && typeof row.value === 'string');
        if (rows.length) steps.set(event.step, rows);
      }
    } catch { /* Older events can lack a structured summary. */ }
  }
  return (
    <Card title={`Review details · Step ${session.currentStep}`} className="rounded-xl">
      <div className="space-y-4">
        <p className="font-mono text-lg font-semibold">{session.maskedIdentifier}</p>
        {Array.from(steps).sort(([a], [b]) => b - a).map(([step, rows]) => (
          <section key={step}>
            <h3 className="mb-2 text-sm font-semibold">Step {step}</h3>
            <dl className="grid grid-cols-2 gap-3">
              {rows.map(row => (
                <div key={row.id ?? row.label} className="rounded-lg bg-slate-50 p-3 dark:bg-neutral-800">
                  <dt className="text-sm text-slate-500 dark:text-neutral-300">{row.label}</dt>
                  <dd className="m-0 text-xl font-semibold tabular-nums">{row.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
        {!steps.has(session.currentStep) && <p className="text-sm">No review summary was recorded for this step.</p>}
      </div>
    </Card>
  );
}

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const { notification, modal } = AntdApp.useApp();
  const { mode, toggleTheme } = useThemeMode();

  const [collapsed, setCollapsed] = useState(false);
  const [activeNav, setActiveNav] = useState<NavKey>('overview');
  const [admin, setAdmin] = useState<AdminUserDTO | null>(null);
  const isReviewer = admin?.role === 'REVIEWER';
  const canViewAdministration = admin?.role === 'SUPER_ADMIN' || admin?.role === 'AUDITOR';
  const [authChecking, setAuthChecking] = useState(true);
  const [sseConnected, setSseConnected] = useState(false);

  // Stats & Sessions Table State
  const [stats, setStats] = useState<AdminStatsDTO | null>(null);
  const [sessions, setSessions] = useState<AdminSessionListItem[]>([]);
  const [totalSessions, setTotalSessions] = useState(0);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [clearingTestData, setClearingTestData] = useState(false);
  const dataRevision = useRef(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');

  // Drawer Session Inspector
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState<AdminSessionDetail | null>(null);
  const detailRequest = useRef(0);
  const [decisionModal, setDecisionModal] = useState<{
    open: boolean;
    sessionId: string;
    decision: AdminDecision;
  } | null>(null);
  const [decisionNote, setDecisionNote] = useState('');
  const [submittingDecision, setSubmittingDecision] = useState(false);

  // Audit & Settings State
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [adminActions, setAdminActions] = useState<AdminActionItem[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [settings, setSettings] = useState<SettingsDTO | null>(null);
  const [adminUsers, setAdminUsers] = useState<Array<AdminUserDTO & { isActive: boolean; lastLoginAt: string | null }>>([]);
  const [savingSettings, setSavingSettings] = useState(false);
  const [newAdminModalOpen, setNewAdminModalOpen] = useState(false);
  const [settingsForm] = Form.useForm();
  const [newAdminForm] = Form.useForm();

  // Set noindex on admin page
  useEffect(() => {
    document.title = 'Admin dashboard — Kraven';
    let robots = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    if (!robots) {
      robots = document.createElement('meta');
      robots.name = 'robots';
      document.head.appendChild(robots);
    }
    robots.content = 'noindex, nofollow';
  }, []);

  // Verify admin auth on mount
  useEffect(() => {
    apiRequest<{ authenticated: boolean; admin: AdminUserDTO | null }>('/api/admin/auth/status')
      .then((res) => {
        if (!res.authenticated || !res.admin) {
          navigate('/admin/login', { replace: true });
          return;
        }
        if (res.admin.role === 'REVIEWER') setActiveNav('sessions-all');
        setAdmin(res.admin);
      })
      .catch(() => {
        navigate('/admin/login', { replace: true });
      })
      .finally(() => {
        setAuthChecking(false);
      });
  }, [navigate]);

  const bucketForNav = useMemo(() => {
    switch (activeNav) {
      case 'sessions-pending':
        return 'pending';
      case 'sessions-active':
        return 'active';
      case 'sessions-completed':
        return 'completed';
      case 'sessions-rejected':
        return 'rejected';
      default:
        return 'all';
    }
  }, [activeNav]);

  const loadStats = useCallback(async () => {
    if (!canViewAdministration) return;
    const revision = dataRevision.current;
    try {
      const data = await apiRequest<AdminStatsDTO>('/api/admin/stats');
      if (revision === dataRevision.current) setStats(data);
    } catch {
      // Ignore transient refresh errors
    }
  }, [canViewAdministration]);

  const loadSessions = useCallback(async () => {
    const revision = dataRevision.current;
    setLoadingSessions(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
        bucket: bucketForNav,
      });
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      if (statusFilter) params.set('status', statusFilter);

      const res = await apiRequest<{
        total: number;
        items: AdminSessionListItem[];
      }>(`/api/admin/sessions?${params.toString()}`);

      if (revision !== dataRevision.current) return;
      setSessions(res.items);
      setTotalSessions(res.total);
    } catch (err) {
      if (revision !== dataRevision.current) return;
      notification.error({
        title: 'Could not load sessions',
        description: err instanceof Error ? err.message : 'Network error.',
      });
    } finally {
      if (revision === dataRevision.current) setLoadingSessions(false);
    }
  }, [page, pageSize, bucketForNav, searchQuery, statusFilter, notification]);

  const loadAudit = useCallback(async () => {
    if (!canViewAdministration) return;
    const revision = dataRevision.current;
    setLoadingAudit(true);
    try {
      const res = await apiRequest<{
        logs: AuditLogItem[];
        adminActions: AdminActionItem[];
      }>('/api/admin/audit-logs?page=1&pageSize=30');
      if (revision !== dataRevision.current) return;
      setAuditLogs(res.logs);
      setAdminActions(res.adminActions);
    } finally {
      if (revision === dataRevision.current) setLoadingAudit(false);
    }
  }, [canViewAdministration]);

  const resetSessionData = useCallback(() => {
    dataRevision.current++;
    detailRequest.current++;
    setSessions([]);
    setTotalSessions(0);
    setStats(null);
    setAuditLogs([]);
    setAdminActions([]);
    setPage(1);
    setDrawerOpen(false);
    setSelectedDetail(null);
    setDetailLoading(false);
    setLoadingSessions(false);
    setLoadingAudit(false);
    setDecisionModal(null);
    setDecisionNote('');
  }, []);

  const loadSettings = useCallback(async () => {
    if (!canViewAdministration) return;
    const res = await apiRequest<{
      settings: SettingsDTO;
      admins: Array<AdminUserDTO & { isActive: boolean; lastLoginAt: string | null }>;
    }>('/api/admin/settings');
    setSettings(res.settings);
    setAdminUsers(res.admins);
    settingsForm.setFieldsValue(res.settings);
  }, [canViewAdministration, settingsForm]);

  const openSessionDetail = useCallback(
    async (sessionId: string) => {
      const request = ++detailRequest.current;
      setSelectedDetail(current => current?.id === sessionId ? current : null);
      setDrawerOpen(true);
      setDetailLoading(true);
      try {
        const res = await apiRequest<{ session: AdminSessionDetail }>(
          `/api/admin/sessions/${sessionId}`
        );
        if (request === detailRequest.current) setSelectedDetail(res.session);
      } catch (err) {
        if (request !== detailRequest.current) return;
        notification.error({
          title: 'Could not load the session details',
          description: err instanceof Error ? err.message : 'Unknown error.',
        });
      } finally {
        if (request === detailRequest.current) setDetailLoading(false);
      }
    },
    [notification]
  );

  // Initial load once authenticated
  useEffect(() => {
    if (!admin) return;
    loadStats();
    loadSessions();
  }, [admin, loadStats, loadSessions]);

  useEffect(() => {
    if (!admin) return;
    if (activeNav === 'audit') loadAudit();
    if (activeNav === 'settings') loadSettings();
  }, [admin, activeNav, loadAudit, loadSettings]);

  // Real-time SSE notifications & live updates
  useEffect(() => {
    if (!admin) return;
    const es = new EventSource('/api/sse/admin', { withCredentials: true });

    es.onopen = () => setSseConnected(true);
    es.onerror = () => setSseConnected(false);

    es.addEventListener('admin_notification', (ev) => {
      setSseConnected(true);
      try {
        const payload = JSON.parse((ev as MessageEvent).data) as {
          message: string;
          sessionId: string;
          type: string;
        };
        notification.info({
          title: 'Live update',
          description: payload.message,
          placement: 'topRight',
        });
      } catch {
        // Ignore parse failures
      }
      loadStats();
      loadSessions();
    });

    es.addEventListener('admin_session_update', (ev) => {
      loadStats();
      loadSessions();
      try {
        const payload = JSON.parse((ev as MessageEvent).data) as { sessionId: string };
        if (drawerOpen && selectedDetail?.id === payload.sessionId) {
          openSessionDetail(payload.sessionId);
        }
      } catch {
        // Ignore
      }
    });

    es.addEventListener('test_data_cleared', () => {
      resetSessionData();
      void loadStats();
      void loadSessions();
      void loadAudit().catch(() => {});
    });

    return () => {
      es.close();
    };
  }, [admin, loadStats, loadSessions, loadAudit, resetSessionData, notification, drawerOpen, selectedDetail?.id, openSessionDetail]);

  const canDecide = admin?.role === 'SUPER_ADMIN';
  const isSuperAdmin = admin?.role === 'SUPER_ADMIN';

  const confirmClearTestData = () => {
    modal.confirm({
      title: 'Delete all sessions and form data?',
      content: 'This permanently deletes every session, submitted input, validation result, session decision and related audit entry, across all pages and filters. Administrator accounts and widget settings are kept. This cannot be undone.',
      okText: 'Delete all sessions',
      okButtonProps: { danger: true },
      cancelText: 'Cancel',
      autoFocusButton: 'cancel',
      onOk: async () => {
        setClearingTestData(true);
        try {
          const result = await apiRequest<{ deletedSessions: number }>('/api/admin/test-data', {
            method: 'DELETE', body: JSON.stringify({ confirmation: 'DELETE_ALL_SESSIONS' }),
          });
          resetSessionData();
          notification.success({
            title: 'Test data deleted',
            description: `${result.deletedSessions} sessions and their submitted data were deleted.`,
          });
          void loadStats();
          void loadSessions();
          void loadAudit().catch(() => {});
        } catch (error) {
          notification.error({ title: 'Could not delete test data', description: error instanceof Error ? error.message : 'Unknown error.' });
          throw error;
        } finally {
          setClearingTestData(false);
        }
      },
    });
  };

  const executeDecision = async (
    sessionId: string,
    decision: AdminDecision,
    note?: string
  ) => {
    setSubmittingDecision(true);
    try {
      await apiRequest(`/api/admin/sessions/${sessionId}/decision`, {
        method: 'POST',
        body: JSON.stringify({ action: decision, note }),
      });
      notification.success({
        title: 'Decision recorded',
        description: `The ${decision} decision was applied to the session.`,
      });
      setDecisionModal(null);
      setDecisionNote('');
      await Promise.all([loadStats(), loadSessions()]);
      if (drawerOpen && selectedDetail?.id === sessionId) {
        await openSessionDetail(sessionId);
      }
    } catch (err) {
      notification.error({
        title: 'Could not complete the action',
        description: err instanceof Error ? err.message : 'Unknown error.',
      });
    } finally {
      setSubmittingDecision(false);
    }
  };

  const triggerDecisionFlow = (sessionId: string, decision: AdminDecision) => {
    if (decision === 'APPROVE') {
      executeDecision(sessionId, 'APPROVE');
      return;
    }
    setDecisionNote('');
    setDecisionModal({ open: true, sessionId, decision });
  };

  const handleLogout = async () => {
    await apiRequest('/api/admin/auth/logout', { method: 'POST' });
    navigate('/admin/login', { replace: true });
  };

  const handleSaveSettings = async (values: Omit<SettingsDTO, 'id'>) => {
    setSavingSettings(true);
    try {
      const res = await apiRequest<{ settings: SettingsDTO }>('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(values),
      });
      setSettings(res.settings);
      notification.success({ title: 'Settings saved.' });
    } catch (err) {
      notification.error({
        title: 'Could not save changes',
        description: err instanceof Error ? err.message : 'Unknown error.',
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCreateAdminUser = async (values: {
    name: string;
    email: string;
    password: string;
    role: 'SUPER_ADMIN' | 'REVIEWER' | 'AUDITOR';
  }) => {
    try {
      await apiRequest('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      notification.success({ title: 'Administrator account created.' });
      setNewAdminModalOpen(false);
      newAdminForm.resetFields();
      loadSettings();
    } catch (err) {
      notification.error({
        title: 'Could not create the administrator account',
        description: err instanceof Error ? err.message : 'Unknown error.',
      });
    }
  };

  const columns: ColumnsType<AdminSessionListItem> = [
    {
      title: 'Session ID',
      dataIndex: 'id',
      key: 'id',
      width: 86,
      render: (val: string) => (
        <span className="font-mono text-xs text-slate-600 dark:text-neutral-400">
          {val.slice(0, 7)}…
        </span>
      ),
    },
    {
      title: 'Masked identifier',
      dataIndex: 'maskedIdentifier',
      key: 'maskedIdentifier',
      width: 215,
      render: (val: string) => (
        <span className="font-mono text-xs font-semibold tabular-nums whitespace-nowrap">{val}</span>
      ),
    },
    {
      title: 'Step',
      dataIndex: 'currentStep',
      key: 'currentStep',
      width: 82,
      render: (step: number, record) => (
        <span className="tabular-nums text-xs font-medium whitespace-nowrap">
          {step === 0 ? 'Closed' : `Step ${step} of ${record.totalSteps ?? 2}`}
        </span>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 136,
      render: (status: SessionStatus) => (
        <Tag color={STATUS_TAG_COLOR[status]}>{STATUS_META[status]?.label ?? status}</Tag>
      ),
    },
    {
      title: 'Attempts',
      key: 'attempts',
      width: 64,
      render: (_, record) => (
        <span className="font-mono text-xs tabular-nums">
          {record.verificationAttempts}/{record.maxVerificationAttempts}
        </span>
      ),
    },
    {
      title: 'Validation checks',
      key: 'validations',
      width: 84,
      render: (_, record) => {
        const passed = record.validationResults.filter((v) => v.passed).length;
        const total = record.validationResults.length;
        if (total === 0) return <span className="text-xs text-slate-400">—</span>;
        return (
          <span className="text-xs tabular-nums text-slate-600 dark:text-neutral-300 whitespace-nowrap">
            {passed}/{total} reguli
          </span>
        );
      },
    },
    {
      title: 'Updated',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      width: 134,
      render: (val: string) => (
        <span className="font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
          {new Date(val).toLocaleString('en-US')}
        </span>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 152,
      render: (_, record) => {
        const canReviewPending =
          canDecide &&
          (record.status === 'STEP_1_PENDING' ||
            record.status === 'STEP_2_PENDING' ||
            record.status === 'VERIFICATION_PENDING');
        return (
          <Space size="small">
            <Button
              size="small"
              type={canReviewPending ? 'primary' : 'default'}
              icon={<EyeOutlined />}
              onClick={() => openSessionDetail(record.id)}
            >
              {canReviewPending ? 'Review' : 'Details'}
            </Button>
          </Space>
        );
      },
    },
  ];

  if (authChecking) {
    return (
      <div className="min-h-screen p-8 bg-slate-50 dark:bg-neutral-950">
        <Skeleton active paragraph={{ rows: 8 }} />
      </div>
    );
  }

  return (
    <Layout className="min-h-screen">
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        breakpoint="lg"
        width={256}
        theme={mode === 'dark' ? 'dark' : 'light'}
        className="border-r border-slate-200 dark:border-neutral-800"
      >
        <div className="flex h-16 items-center justify-between px-5 border-b border-slate-200/80 dark:border-neutral-800">
          <span className="font-display text-base font-bold tracking-tight truncate text-slate-900 dark:text-neutral-50">
            {collapsed ? 'K' : 'Kraven'}
          </span>
        </div>

        <Menu
          mode="inline"
          theme={mode === 'dark' ? 'dark' : 'light'}
          selectedKeys={[activeNav]}
          onClick={({ key }) => {
            setActiveNav(key as NavKey);
            setPage(1);
            setStatusFilter('');
          }}
          items={[
            {
              key: 'overview',
              icon: <DashboardOutlined />,
              label: 'Dashboard',
            },
            {
              key: 'sessions-all',
              icon: <UnorderedListOutlined />,
              label: 'All sessions',
            },
            {
              key: 'sessions-pending',
              icon: <SyncOutlined />,
              label: 'Pending review',
            },
            {
              key: 'sessions-active',
              icon: <CheckCircleOutlined />,
              label: 'Active sessions',
            },
            {
              key: 'sessions-completed',
              icon: <CheckCircleOutlined />,
              label: 'Completed',
            },
            {
              key: 'sessions-rejected',
              icon: <StopOutlined />,
              label: 'Declined or cancelled',
            },
            {
              key: 'widget-builder',
              icon: <SlidersOutlined />,
              label: 'Widget builder',
            },
            {
              key: 'audit',
              icon: <AuditOutlined />,
              label: 'History and audit log',
            },
            {
              key: 'settings',
              icon: <SettingOutlined />,
              label: 'Settings and access',
            },
          ].filter(item => canViewAdministration || (isReviewer && item.key === 'sessions-all'))}
        />
      </Sider>

      <Layout className="bg-slate-50 dark:bg-neutral-950">
        <Header
          style={{
            background: mode === 'dark' ? '#141414' : '#ffffff',
            paddingInline: 24,
            height: 64,
            lineHeight: 'normal',
          }}
          className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-neutral-800"
        >
          <div className="flex items-center gap-3 min-w-0">
            <Button
              type="text"
              aria-label="Toggle sidebar"
              icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => setCollapsed((c) => !c)}
            />
            <span className="font-display font-semibold text-sm sm:text-base truncate text-slate-900 dark:text-neutral-100">
              Admin dashboard
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 dark:text-neutral-400">
              <span
                className={`h-2 w-2 rounded-full ${
                  sseConnected ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
              />
              <span>{sseConnected ? 'Live updates connected' : 'Reconnecting'}</span>
            </div>

            <Button
              size="small"
              icon={mode === 'dark' ? <SunOutlined /> : <MoonOutlined />}
              onClick={toggleTheme}
              aria-label="Switch theme"
            />

            {admin && (
              <span className="hidden md:inline text-xs text-slate-600 dark:text-neutral-300">
                {admin.name} · <span className="font-mono">{admin.role}</span>
              </span>
            )}

            <Button
              size="small"
              icon={<LogoutOutlined />}
              onClick={() => {
                modal.confirm({
                  title: 'Sign out of the admin dashboard',
                  content: 'Sign out of this administrator session?',
                  okText: 'Sign out',
                  cancelText: 'Cancel',
                  onOk: handleLogout,
                });
              }}
            >
              Sign out
            </Button>
          </div>
        </Header>

        <Content className="p-4 sm:p-6 space-y-6 max-w-7xl w-full mx-auto">
          {(activeNav === 'overview' || activeNav.startsWith('sessions-')) && (
            <>
              {canViewAdministration && activeNav === 'overview' && (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                  <Card size="small" className="rounded-xl">
                    <Statistic title="Total sessions" value={stats?.total ?? 0} />
                  </Card>
                  <Card size="small" className="rounded-xl">
                    <Statistic title="Active now" value={stats?.activeCount ?? 0} />
                  </Card>
                  <Card size="small" className="rounded-xl">
                    <Statistic
                      title="Pending review"
                      value={stats?.pendingCount ?? 0}
                      styles={{ content: { color: '#d97706' } }}
                    />
                  </Card>
                  <Card size="small" className="rounded-xl">
                    <Statistic
                      title="Completed"
                      value={stats?.successCount ?? 0}
                      styles={{ content: { color: '#16a34a' } }}
                    />
                  </Card>
                  <Card size="small" className="rounded-xl">
                    <Statistic
                      title="Declined"
                      value={stats?.rejectedCount ?? 0}
                      styles={{ content: { color: '#dc2626' } }}
                    />
                  </Card>
                  <Card size="small" className="rounded-xl">
                    <Statistic title="Success rate" value={stats?.successRate ?? 0} suffix="%" />
                  </Card>
                </div>
              )}

              <Card
                className="rounded-xl"
                title={
                  <span className="font-display font-semibold">
                    {activeNav === 'sessions-pending'
                      ? 'Sessions awaiting approval'
                      : activeNav === 'sessions-active'
                        ? 'Active sessions'
                        : activeNav === 'sessions-completed'
                          ? 'Completed sessions'
                          : activeNav === 'sessions-rejected'
                            ? 'Declined, expired or cancelled sessions'
                            : 'Session management'}
                  </span>
                }
                extra={
                  <Button
                    icon={<ReloadOutlined />}
                    size="small"
                    onClick={() => {
                      loadStats();
                      loadSessions();
                    }}
                  >
                    Refresh
                  </Button>
                }
              >
                <div className="flex flex-wrap items-center gap-3 mb-4">
                  <Input
                    allowClear
                    prefix={<SearchOutlined />}
                    placeholder="Search by session ID or reference…"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setPage(1);
                    }}
                    className="max-w-xs"
                  />

                  <Select
                    allowClear
                    placeholder="Filter by status"
                    value={statusFilter || undefined}
                    onChange={(val) => {
                      setStatusFilter(val ?? '');
                      setPage(1);
                    }}
                    className="w-56"
                    options={Object.entries(STATUS_META).map(([key, meta]) => ({
                      value: key,
                      label: meta.label,
                    }))}
                  />
                  {isSuperAdmin && (
                    <Button danger icon={<DeleteOutlined />} loading={clearingTestData}
                      onClick={confirmClearTestData} className="sm:ml-auto">
                      Delete test data
                    </Button>
                  )}
                </div>

                <Table
                  rowKey="id"
                  size="small"
                  columns={columns}
                  dataSource={sessions}
                  loading={loadingSessions}
                  scroll={{ x: 'max-content' }}
                  locale={{
                    emptyText: (
                      <Empty description="No sessions match these filters." />
                    ),
                  }}
                  pagination={{
                    current: page,
                    pageSize,
                    total: totalSessions,
                    showSizeChanger: true,
                    onChange: (nextPage, nextSize) => {
                      setPage(nextPage);
                      setPageSize(nextSize);
                    },
                  }}
                />
              </Card>
            </>
          )}

          {canViewAdministration && activeNav === 'widget-builder' && (
            <WidgetBuilderPanel isSuperAdmin={isSuperAdmin} />
          )}

          {canViewAdministration && activeNav === 'audit' && (
            <div className="space-y-6">
              <Card title="Admin decision history" className="rounded-xl">
                <Table
                  rowKey="id"
                  loading={loadingAudit}
                  dataSource={adminActions}
                  pagination={{ pageSize: 8 }}
                  scroll={{ x: 800 }}
                  columns={[
                    {
                      title: 'Date',
                      dataIndex: 'createdAt',
                      render: (v: string) => (
                        <span className="font-mono text-xs tabular-nums">
                          {new Date(v).toLocaleString('en-US')}
                        </span>
                      ),
                    },
                    {
                      title: 'Administrator',
                      render: (_, r) => `${r.admin.name} (${r.admin.role})`,
                    },
                    {
                      title: 'Session',
                      render: (_, r) => (
                        <span className="font-mono text-xs">{r.session.maskedIdentifier}</span>
                      ),
                    },
                    {
                      title: 'Decision',
                      dataIndex: 'action',
                      render: (a: AdminDecision) => <Tag>{a}</Tag>,
                    },
                    {
                      title: 'Transition',
                      render: (_, r) => (
                        <span className="font-mono text-xs">
                          {r.previousStatus} → {r.newStatus}
                        </span>
                      ),
                    },
                    {
                      title: 'Note',
                      dataIndex: 'note',
                      render: (n: string | null) => n || '—',
                    },
                  ]}
                />
              </Card>

              <Card title="Audit log" className="rounded-xl">
                <Table
                  rowKey="id"
                  loading={loadingAudit}
                  dataSource={auditLogs}
                  pagination={{ pageSize: 10 }}
                  scroll={{ x: 800 }}
                  columns={[
                    {
                      title: 'Timestamp',
                      dataIndex: 'createdAt',
                      render: (v: string) => (
                        <span className="font-mono text-xs tabular-nums">
                          {new Date(v).toLocaleString('en-US')}
                        </span>
                      ),
                    },
                    { title: 'Actor', dataIndex: 'actorType' },
                    { title: 'Action', dataIndex: 'action', render: (v: string) => <Tag>{v}</Tag> },
                    { title: 'Resource', dataIndex: 'resourceType' },
                    {
                      title: 'IP',
                      dataIndex: 'ipAddress',
                      render: (v: string | null) => <span className="font-mono text-xs">{v || '—'}</span>,
                    },
                  ]}
                />
              </Card>
            </div>
          )}

          {canViewAdministration && activeNav === 'settings' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card title="Session and security settings" className="rounded-xl">
                <Form
                  form={settingsForm}
                  layout="vertical"
                  onFinish={handleSaveSettings}
                  disabled={!isSuperAdmin}
                >
                  <Form.Item
                    label="Session lifetime (minutes)"
                    name="sessionExpirationMinutes"
                    rules={[{ required: true }]}
                  >
                    <InputNumber min={5} max={1440} className="w-full" />
                  </Form.Item>
                  <Form.Item
                    label="Confirmation expiry (seconds)"
                    name="verificationExpirationSeconds"
                    rules={[{ required: true }]}
                  >
                    <InputNumber min={30} max={1800} className="w-full" />
                  </Form.Item>
                  <Form.Item
                    label="Maximum confirmation attempts"
                    name="maxVerificationAttempts"
                    rules={[{ required: true }]}
                  >
                    <InputNumber min={1} max={10} className="w-full" />
                  </Form.Item>
                  <Form.Item
                    label="Request limit per minute"
                    name="rateLimitPerMinute"
                    rules={[{ required: true }]}
                  >
                    <InputNumber min={10} max={1000} className="w-full" />
                  </Form.Item>
                  <Form.Item
                    label="Automatically delete expired sessions"
                    name="autoCleanupEnabled"
                    valuePropName="checked"
                  >
                    <Switch />
                  </Form.Item>

                  {isSuperAdmin ? (
                    <Button type="primary" htmlType="submit" loading={savingSettings}>
                      Save settings
                    </Button>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Only super administrators can change global settings.
                    </p>
                  )}
                </Form>
              </Card>

              <Card
                title="Administrators and access"
                className="rounded-xl"
                extra={
                  isSuperAdmin && (
                    <Button
                      size="small"
                      type="primary"
                      onClick={() => setNewAdminModalOpen(true)}
                    >
                      Add administrator
                    </Button>
                  )
                }
              >
                <Table
                  rowKey="id"
                  dataSource={adminUsers}
                  pagination={false}
                  size="small"
                  columns={[
                    { title: 'Name', dataIndex: 'name' },
                    { title: 'Email', dataIndex: 'email' },
                    {
                      title: 'Role',
                      dataIndex: 'role',
                      render: (r: string) => <Tag color="blue">{r}</Tag>,
                    },
                  ]}
                />
              </Card>
            </div>
          )}
        </Content>
      </Layout>

      {/* Session Inspector Drawer */}
      <Drawer
        title={
          selectedDetail
            ? `Session ${selectedDetail.maskedIdentifier}`
            : 'Session details'
        }
        size={620}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      >
        {detailLoading || !selectedDetail ? (
          <Skeleton active paragraph={{ rows: 8 }} />
        ) : (
          <div className="space-y-6">
            {/* Admin Actions */}
            <ReviewDetails session={selectedDetail} />
            {canDecide &&
              !['SUCCESS', 'REJECTED', 'EXPIRED', 'CANCELLED'].includes(selectedDetail.status) && (
                <Card size="small" title="Admin actions" className="rounded-xl">
                  <Space wrap>
                    {(selectedDetail.status === 'STEP_1_PENDING' ||
                      selectedDetail.status === 'STEP_2_PENDING' ||
                      selectedDetail.status === 'VERIFICATION_PENDING') && (
                      <>
                        <Button
                          type="primary"
                          icon={<CheckCircleOutlined />}
                          onClick={() => triggerDecisionFlow(selectedDetail.id, 'APPROVE')}
                        >
                          Approve
                        </Button>
                        <Button
                          icon={<EditOutlined />}
                          onClick={() =>
                            triggerDecisionFlow(selectedDetail.id, 'REQUEST_CORRECTION')
                          }
                        >
                          Request Correction
                        </Button>
                      </>
                    )}
                    <Button
                      danger
                      icon={<CloseCircleOutlined />}
                      onClick={() => triggerDecisionFlow(selectedDetail.id, 'REJECT')}
                    >
                      Reject
                    </Button>
                    <Button
                      icon={<StopOutlined />}
                      onClick={() => triggerDecisionFlow(selectedDetail.id, 'CANCEL_SESSION')}
                    >
                      Cancel Session
                    </Button>
                  </Space>
                  {selectedDetail.status === 'VERIFICATION_PENDING' && (
                    <p className="mt-3 text-xs text-slate-500">
                      The user submitted a confirmation reference. Approve the request, ask for a correction or decline it.
                    </p>
                  )}
                </Card>
              )}

            <Descriptions bordered column={1} size="small">
              <Descriptions.Item label="Unique ID">
                <span className="font-mono text-xs">{selectedDetail.id}</span>
              </Descriptions.Item>
              <Descriptions.Item label="Session reference">
                <span className="font-mono font-semibold tabular-nums">
                  {selectedDetail.maskedIdentifier}
                </span>
              </Descriptions.Item>
              <Descriptions.Item label="Current step">
                Step {selectedDetail.currentStep}
              </Descriptions.Item>
              <Descriptions.Item label="Status">
                <Tag color={STATUS_TAG_COLOR[selectedDetail.status]}>
                  {STATUS_META[selectedDetail.status]?.label ?? selectedDetail.status}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Confirmation attempts">
                <span className="font-mono tabular-nums">
                  {selectedDetail.verificationAttempts} / {selectedDetail.maxVerificationAttempts}
                </span>
              </Descriptions.Item>
              <Descriptions.Item label="Created">
                <span className="font-mono tabular-nums">
                  {new Date(selectedDetail.createdAt).toLocaleString('en-US')}
                </span>
              </Descriptions.Item>
              <Descriptions.Item label="Last updated">
                <span className="font-mono tabular-nums">
                  {new Date(selectedDetail.updatedAt).toLocaleString('en-US')}
                </span>
              </Descriptions.Item>
            </Descriptions>

            {/* Dynamic submitted fields from widget */}
            {(() => {
              const latestFieldsByStep = new Map<
                number,
                Array<{ id: string; label: string; value: string }>
              >();
              for (const ev of selectedDetail.events) {
                if (!ev.metadataJson) continue;
                try {
                  const parsed = JSON.parse(ev.metadataJson) as {
                    fields?: Array<{ id: string; label: string; value: string }>;
                  };
                  if (Array.isArray(parsed.fields) && parsed.fields.length > 0) {
                    latestFieldsByStep.set(ev.step, parsed.fields);
                  }
                } catch {
                  // Ignore malformed event metadata
                }
              }
              if (latestFieldsByStep.size === 0) return null;
              return (
                <Card size="small" title="Submitted fields" className="rounded-xl">
                  <div className="space-y-3">
                    {Array.from(latestFieldsByStep.entries()).map(([stepNum, fields]) => (
                      <div key={stepNum} className="space-y-1.5">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Step {stepNum}
                        </div>
                        <Descriptions bordered column={1} size="small">
                          {fields.map((f) => (
                            <Descriptions.Item key={f.id} label={f.label}>
                              <span className="font-mono text-xs font-medium">
                                {f.value || '—'}
                              </span>
                            </Descriptions.Item>
                          ))}
                        </Descriptions>
                      </div>
                    ))}
                  </div>
                </Card>
              );
            })()}

            {/* Non-sensitive validation results */}
            <Card size="small" title="Validation results" className="rounded-xl">
              {selectedDetail.validationResults.length === 0 ? (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No validation results" />
              ) : (
                <ul className="space-y-2">
                  {selectedDetail.validationResults.map((v) => (
                    <li key={v.id} className="flex items-start justify-between gap-2 text-xs">
                      <div>
                        <span className="font-mono font-semibold">{v.ruleName}</span>
                        <p className="text-slate-500">{v.summary}</p>
                      </div>
                      <Tag color={v.passed ? 'success' : 'error'}>
                        {v.passed ? 'VALID' : 'INVALID'}
                      </Tag>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            {/* Timeline */}
            <Card
              size="small"
              title={
                <span>
                  <HistoryOutlined className="mr-2" />
                  Session timeline
                </span>
              }
              className="rounded-xl"
            >
              <Timeline
                items={selectedDetail.events.map((ev) => ({
                  color:
                    ev.toStatus === 'SUCCESS'
                      ? 'green'
                      : ev.toStatus === 'REJECTED' || ev.toStatus === 'CANCELLED'
                        ? 'red'
                        : 'blue',
                  children: (
                    <div className="text-xs space-y-0.5">
                      <div className="font-semibold">{ev.toStatus}</div>
                      <div className="text-slate-600 dark:text-neutral-300">{ev.message}</div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {new Date(ev.createdAt).toLocaleString('en-US')}
                      </div>
                    </div>
                  ),
                }))}
              />
            </Card>
          </div>
        )}
      </Drawer>

      {/* Reason / Note Modal for Reject, Request Correction, Cancel */}
      <Modal
        open={Boolean(decisionModal?.open)}
        title={`Confirm ${decisionModal?.decision ?? ''}`}
        okText="Confirm"
        cancelText="Cancel"
        confirmLoading={submittingDecision}
        onCancel={() => setDecisionModal(null)}
        onOk={() => {
          if (decisionModal) {
            executeDecision(decisionModal.sessionId, decisionModal.decision, decisionNote);
          }
        }}
      >
        <div className="space-y-3 py-2">
          <p className="text-sm text-slate-600 dark:text-neutral-400">
            Optionally add a note for the audit log. The user will see it if you request a correction.
          </p>
          <Input.TextArea
            rows={3}
            placeholder="Note for the user or audit log…"
            value={decisionNote}
            onChange={(e) => setDecisionNote(e.target.value)}
            maxLength={300}
          />
        </div>
      </Modal>

      {/* New Admin Modal */}
      <Modal
        open={newAdminModalOpen}
        title="Add administrator account"
        footer={null}
        onCancel={() => setNewAdminModalOpen(false)}
      >
        <Form form={newAdminForm} layout="vertical" onFinish={handleCreateAdminUser}>
          <Form.Item name="name" label="Name" rules={[{ required: true, min: 2 }]}>
            <Input />
          </Form.Item>
          <Form.Item name="email" label="Email" rules={[{ required: true, type: 'email' }]}>
            <Input />
          </Form.Item>
          <Form.Item
            name="password"
            label="Password (at least 10 characters)"
            rules={[{ required: true, min: 10 }]}
          >
            <Input.Password />
          </Form.Item>
          <Form.Item name="role" label="Access role" initialValue="REVIEWER" rules={[{ required: true }]}>
            <Select
              options={[
                { value: 'SUPER_ADMIN', label: 'SUPER_ADMIN' },
                { value: 'REVIEWER', label: 'REVIEWER' },
                { value: 'AUDITOR', label: 'AUDITOR' },
              ]}
            />
          </Form.Item>
          <Button type="primary" htmlType="submit" block>
            Create administrator
          </Button>
        </Form>
      </Modal>
    </Layout>
  );
}
