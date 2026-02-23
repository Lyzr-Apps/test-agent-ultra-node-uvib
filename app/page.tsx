'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '@/components/ui/accordion'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Switch } from '@/components/ui/switch'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Progress } from '@/components/ui/progress'
import {
  VscBeaker,
  VscGitCommit,
  VscHistory,
  VscSettingsGear,
  VscDashboard,
  VscChevronLeft,
  VscChevronRight,
  VscAdd,
  VscCheck,
  VscError,
  VscCopy,
  VscLinkExternal,
  VscFile,
  VscWarning,
  VscLightbulb,
  VscRefresh,
  VscLoading,
  VscPlay,
  VscClose,
  VscShield,
  VscListFlat,
  VscTerminal,
  VscNotebook,
  VscRocket,
  VscCode,
  VscGraph,
  VscInfo,
  VscArrowLeft,
} from 'react-icons/vsc'

// --- Agent IDs ---
const MANAGER_AGENT_ID = '699bd14ccdfd71b8f1835eaa'
const GITHUB_COMMIT_AGENT_ID = '699bd15d336f11cbaf47f14d'

// --- Types ---
interface TestCase {
  id: string
  title: string
  category: string
  priority: string
  steps: string[]
  expected_result: string
  preconditions?: string
  requirement_ref?: string
}

interface Script {
  filename: string
  language: string
  content: string
  test_count: number
  framework?: string
}

interface QAReport {
  total_test_cases: number
  happy_path_count: number
  edge_case_count: number
  negative_case_count: number
  integration_case_count: number
  coverage_percentage: number
  risk_areas: string[]
  recommendations: string[]
}

interface RequirementsSummary {
  page_title: string
  total_requirements: number
  features_list: string[]
}

interface CoordinatorResult {
  requirements_summary?: RequirementsSummary
  test_cases?: TestCase[]
  scripts?: Script[]
  qa_report?: QAReport
  framework_used?: string
  generation_status?: string
}

interface CommitResult {
  commit_status?: string
  commit_sha?: string
  commit_url?: string
  commit_message?: string
  files_committed?: Array<{ path: string; type: string }>
  repository?: string
  branch?: string
  total_files?: number
}

interface HistoryEntry {
  id: string
  date: string
  pageTitle: string
  repo: string
  branch: string
  framework: string
  status: 'pending' | 'generating' | 'complete' | 'committed' | 'error'
  commitUrl?: string
  generationData?: CoordinatorResult
  commitData?: CommitResult
}

type Screen = 'dashboard' | 'configure' | 'review' | 'commit-confirmation'

// --- Sample Data ---
const SAMPLE_GENERATION: CoordinatorResult = {
  requirements_summary: {
    page_title: 'User Authentication Module',
    total_requirements: 8,
    features_list: [
      'User login with email/password',
      'Social OAuth login (Google, GitHub)',
      'Password reset flow',
      'Session management & token refresh',
      'Two-factor authentication',
      'Account lockout after failed attempts',
      'Remember me functionality',
      'Logout and session invalidation',
    ],
  },
  test_cases: [
    {
      id: 'TC-001',
      title: 'Valid user login with correct credentials',
      category: 'happy_path',
      priority: 'high',
      steps: [
        'Navigate to /login',
        'Enter valid email "user@test.com"',
        'Enter valid password "SecurePass123!"',
        'Click "Sign In" button',
        'Verify redirect to /dashboard',
      ],
      expected_result: 'User is authenticated and redirected to dashboard with valid session token',
    },
    {
      id: 'TC-002',
      title: 'Login with invalid password',
      category: 'negative',
      priority: 'high',
      steps: [
        'Navigate to /login',
        'Enter valid email "user@test.com"',
        'Enter wrong password "WrongPass"',
        'Click "Sign In" button',
      ],
      expected_result: 'Error message "Invalid credentials" displayed, user remains on login page',
    },
    {
      id: 'TC-003',
      title: 'Login with empty email field',
      category: 'edge_case',
      priority: 'medium',
      steps: [
        'Navigate to /login',
        'Leave email field empty',
        'Enter a password',
        'Click "Sign In" button',
      ],
      expected_result: 'Form validation error "Email is required" shown, form not submitted',
    },
    {
      id: 'TC-004',
      title: 'OAuth login redirects to Google correctly',
      category: 'integration',
      priority: 'high',
      steps: [
        'Navigate to /login',
        'Click "Sign in with Google" button',
        'Verify redirect to Google OAuth consent screen',
        'Complete Google auth flow',
        'Verify redirect back to /dashboard',
      ],
      expected_result: 'User is authenticated via Google OAuth and redirected to dashboard',
    },
    {
      id: 'TC-005',
      title: 'Account lockout after 5 failed attempts',
      category: 'edge_case',
      priority: 'medium',
      steps: [
        'Navigate to /login',
        'Enter valid email',
        'Enter wrong password 5 times consecutively',
        'Attempt login with correct password',
      ],
      expected_result: 'Account is locked for 15 minutes. Message: "Account locked. Try again later."',
    },
    {
      id: 'TC-006',
      title: 'Password reset email delivery',
      category: 'happy_path',
      priority: 'high',
      steps: [
        'Navigate to /forgot-password',
        'Enter registered email',
        'Click "Send Reset Link"',
        'Check email inbox',
      ],
      expected_result: 'Reset email received with valid token link within 2 minutes',
    },
  ],
  scripts: [
    {
      filename: 'auth.login.spec.ts',
      language: 'TypeScript',
      content: `import { test, expect } from '@playwright/test';

test.describe('User Login', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
  });

  test('should login with valid credentials', async ({ page }) => {
    await page.fill('[data-testid="email-input"]', 'user@test.com');
    await page.fill('[data-testid="password-input"]', 'SecurePass123!');
    await page.click('[data-testid="login-button"]');
    await expect(page).toHaveURL('/dashboard');
    await expect(page.locator('[data-testid="user-avatar"]')).toBeVisible();
  });

  test('should show error for invalid credentials', async ({ page }) => {
    await page.fill('[data-testid="email-input"]', 'user@test.com');
    await page.fill('[data-testid="password-input"]', 'WrongPass');
    await page.click('[data-testid="login-button"]');
    await expect(page.locator('.error-message')).toContainText('Invalid credentials');
  });

  test('should validate empty email field', async ({ page }) => {
    await page.fill('[data-testid="password-input"]', 'SomePass');
    await page.click('[data-testid="login-button"]');
    await expect(page.locator('.email-error')).toContainText('Email is required');
  });
});`,
      test_count: 3,
    },
    {
      filename: 'auth.oauth.spec.ts',
      language: 'TypeScript',
      content: `import { test, expect } from '@playwright/test';

test.describe('OAuth Login', () => {
  test('should redirect to Google OAuth', async ({ page }) => {
    await page.goto('/login');
    const [popup] = await Promise.all([
      page.waitForEvent('popup'),
      page.click('[data-testid="google-login-btn"]'),
    ]);
    await expect(popup).toHaveURL(/accounts\\.google\\.com/);
  });
});`,
      test_count: 1,
    },
  ],
  qa_report: {
    total_test_cases: 6,
    happy_path_count: 2,
    edge_case_count: 2,
    negative_case_count: 1,
    integration_case_count: 1,
    coverage_percentage: 78,
    risk_areas: [
      'Two-factor authentication flow not yet covered',
      'Session token refresh edge cases need more tests',
      'Rate limiting on password reset endpoint',
    ],
    recommendations: [
      'Add 2FA test scenarios for SMS and authenticator app',
      'Include cross-browser testing for OAuth flows',
      'Add performance tests for concurrent login attempts',
      'Test session expiry and renewal edge cases',
    ],
  },
  framework_used: 'Playwright',
  generation_status: 'complete',
}

const SAMPLE_COMMIT: CommitResult = {
  commit_status: 'success',
  commit_sha: 'a3f7c2e9b1d4',
  commit_url: 'https://github.com/acme/webapp/commit/a3f7c2e9b1d4',
  commit_message: 'test: add E2E tests for user authentication module',
  files_committed: [
    { path: 'tests/e2e/auth.login.spec.ts', type: 'test_script' },
    { path: 'tests/e2e/auth.oauth.spec.ts', type: 'test_script' },
    { path: 'tests/reports/qa-coverage.json', type: 'qa_report' },
  ],
  repository: 'acme/webapp',
  branch: 'main',
  total_files: 3,
}

const SAMPLE_HISTORY: HistoryEntry[] = [
  {
    id: 'hist-1',
    date: '2025-01-15T10:30:00Z',
    pageTitle: 'User Authentication Module',
    repo: 'acme/webapp',
    branch: 'main',
    framework: 'Playwright',
    status: 'committed',
    commitUrl: 'https://github.com/acme/webapp/commit/a3f7c2e9b1d4',
  },
  {
    id: 'hist-2',
    date: '2025-01-14T14:20:00Z',
    pageTitle: 'Payment Processing Flow',
    repo: 'acme/payments',
    branch: 'develop',
    framework: 'Cypress',
    status: 'complete',
  },
  {
    id: 'hist-3',
    date: '2025-01-13T09:45:00Z',
    pageTitle: 'Dashboard Analytics',
    repo: 'acme/dashboard',
    branch: 'main',
    framework: 'Playwright',
    status: 'committed',
    commitUrl: 'https://github.com/acme/dashboard/commit/b5e8d1f2',
  },
]

// --- Helpers ---
function parseAgentResponse(result: any): any {
  let parsed = result?.response?.result
  if (typeof parsed === 'string') {
    try {
      parsed = JSON.parse(parsed)
    } catch {
      const jsonMatch = parsed.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        try {
          parsed = JSON.parse(jsonMatch[0])
        } catch {
          // keep as string
        }
      }
    }
  }
  return parsed
}

function getCategoryColor(category: string): string {
  const cat = (category ?? '').toLowerCase().replace(/\s+/g, '_')
  if (cat === 'happy_path') return 'bg-green-500/20 text-green-400 border-green-500/30'
  if (cat === 'edge_case') return 'bg-amber-500/20 text-amber-400 border-amber-500/30'
  if (cat === 'negative') return 'bg-red-500/20 text-red-400 border-red-500/30'
  if (cat === 'integration') return 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30'
  return 'bg-muted text-muted-foreground border-border'
}

function getPriorityColor(priority: string): string {
  const p = (priority ?? '').toLowerCase()
  if (p === 'high') return 'bg-red-500/20 text-red-300 border-red-500/30'
  if (p === 'medium') return 'bg-amber-500/20 text-amber-300 border-amber-500/30'
  if (p === 'low') return 'bg-green-500/20 text-green-300 border-green-500/30'
  return 'bg-muted text-muted-foreground border-border'
}

function getStatusBadge(status: string) {
  switch (status) {
    case 'pending':
      return <Badge variant="secondary" className="bg-muted text-muted-foreground">Pending</Badge>
    case 'generating':
      return <Badge className="bg-primary/20 text-primary border border-primary/30">Generating</Badge>
    case 'complete':
      return <Badge className="bg-green-500/20 text-green-400 border border-green-500/30">Complete</Badge>
    case 'committed':
      return <Badge className="bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">Committed</Badge>
    case 'error':
      return <Badge variant="destructive">Error</Badge>
    default:
      return <Badge variant="secondary">{status}</Badge>
  }
}

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr)
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  } catch {
    return dateStr
  }
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) => i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part)
}

// --- ErrorBoundary ---
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// --- Sub-Components ---

function Sidebar({ collapsed, onToggle, currentScreen, onNavigate }: {
  collapsed: boolean
  onToggle: () => void
  currentScreen: Screen
  onNavigate: (s: Screen) => void
}) {
  const navItems = [
    { id: 'dashboard' as const, label: 'Dashboard', icon: VscDashboard },
    { id: 'history' as const, label: 'History', icon: VscHistory },
  ]

  return (
    <div className={cn("flex flex-col border-r border-border bg-card transition-all duration-300 shrink-0", collapsed ? "w-16" : "w-56")}>
      <div className="flex items-center justify-between p-4 border-b border-border h-16">
        {!collapsed && (
          <div className="flex items-center gap-2">
            <VscBeaker className="w-6 h-6 text-primary" />
            <span className="font-bold text-sm text-foreground tracking-tight">TestForge</span>
          </div>
        )}
        {collapsed && <VscBeaker className="w-6 h-6 text-primary mx-auto" />}
        <button onClick={onToggle} className={cn("p-1 rounded-md hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground", collapsed && "mx-auto mt-0")}>
          {collapsed ? <VscChevronRight className="w-4 h-4" /> : <VscChevronLeft className="w-4 h-4" />}
        </button>
      </div>
      <nav className="flex-1 p-2 space-y-1">
        {navItems.map(item => {
          const isActive = item.id === 'dashboard'
            ? (currentScreen === 'dashboard' || currentScreen === 'configure' || currentScreen === 'review' || currentScreen === 'commit-confirmation')
            : false
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id === 'history' ? 'dashboard' : 'dashboard')}
              className={cn("flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm transition-all duration-200", isActive ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-secondary")}
            >
              <item.icon className="w-5 h-5 shrink-0" />
              {!collapsed && <span className="font-medium">{item.label}</span>}
            </button>
          )
        })}
      </nav>
      <div className="p-3 border-t border-border">
        <button className={cn("flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors")}>
          <VscSettingsGear className="w-5 h-5 shrink-0" />
          {!collapsed && <span className="font-medium">Settings</span>}
        </button>
      </div>
    </div>
  )
}

function TopBar({ onNewGeneration, showSampleData, onToggleSample }: {
  onNewGeneration: () => void
  showSampleData: boolean
  onToggleSample: (v: boolean) => void
}) {
  return (
    <div className="h-16 border-b border-border bg-card flex items-center justify-between px-6 shrink-0">
      <div className="flex items-center gap-3">
        <VscBeaker className="w-7 h-7 text-primary" />
        <div>
          <h1 className="text-base font-bold text-foreground leading-tight tracking-tight">TestForge</h1>
          <p className="text-xs text-muted-foreground">AI Test Case Generator</p>
        </div>
      </div>
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer">Sample Data</Label>
          <Switch id="sample-toggle" checked={showSampleData} onCheckedChange={onToggleSample} />
        </div>
        <Button onClick={onNewGeneration} className="bg-primary hover:bg-primary/90 text-primary-foreground gap-2 shadow-lg shadow-primary/20">
          <VscAdd className="w-4 h-4" />
          New Generation
        </Button>
      </div>
    </div>
  )
}

function DashboardScreen({ history, onNewGeneration, onViewDetails }: {
  history: HistoryEntry[]
  onNewGeneration: () => void
  onViewDetails: (entry: HistoryEntry) => void
}) {
  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      <Card className="bg-gradient-to-br from-primary/10 via-card to-card border-primary/20 shadow-xl shadow-black/20 overflow-hidden">
        <CardContent className="p-8 flex items-center gap-6">
          <div className="w-16 h-16 rounded-2xl bg-primary/20 flex items-center justify-center shrink-0">
            <VscRocket className="w-8 h-8 text-primary" />
          </div>
          <div className="flex-1">
            <h2 className="text-xl font-bold text-foreground mb-1">Generate E2E Test Suite</h2>
            <p className="text-sm text-muted-foreground mb-4">Fetch requirements from Notion, generate comprehensive test cases with edge coverage, and commit scripts to GitHub -- all powered by AI.</p>
            <Button onClick={onNewGeneration} className="bg-primary hover:bg-primary/90 text-primary-foreground gap-2 shadow-lg shadow-primary/20">
              <VscBeaker className="w-4 h-4" />
              Start New Generation
            </Button>
          </div>
        </CardContent>
      </Card>

      <div>
        <h3 className="text-base font-semibold text-foreground mb-4 flex items-center gap-2">
          <VscHistory className="w-5 h-5 text-muted-foreground" />
          Generation History
        </h3>
        {history.length === 0 ? (
          <Card className="bg-card border-border shadow-xl shadow-black/20">
            <CardContent className="p-12 text-center">
              <div className="w-16 h-16 rounded-2xl bg-secondary mx-auto mb-4 flex items-center justify-center">
                <VscNotebook className="w-8 h-8 text-muted-foreground" />
              </div>
              <h4 className="text-base font-semibold text-foreground mb-1">No generations yet</h4>
              <p className="text-sm text-muted-foreground mb-4">Generate your first test suite from a Notion requirements page.</p>
              <Button variant="outline" onClick={onNewGeneration} className="gap-2">
                <VscAdd className="w-4 h-4" />
                Get Started
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card className="bg-card border-border shadow-xl shadow-black/20 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-secondary/30">
                    <th className="text-left p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Date</th>
                    <th className="text-left p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Notion Page</th>
                    <th className="text-left p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Repository</th>
                    <th className="text-left p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Framework</th>
                    <th className="text-left p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Status</th>
                    <th className="text-left p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Commit</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map(entry => (
                    <tr key={entry.id} onClick={() => onViewDetails(entry)} className="border-b border-border hover:bg-secondary/20 cursor-pointer transition-colors">
                      <td className="p-3 text-muted-foreground text-xs">{formatDate(entry.date)}</td>
                      <td className="p-3 font-medium text-foreground">{entry.pageTitle}</td>
                      <td className="p-3 text-muted-foreground font-mono text-xs">{entry.repo}</td>
                      <td className="p-3 text-muted-foreground">{entry.framework}</td>
                      <td className="p-3">{getStatusBadge(entry.status)}</td>
                      <td className="p-3">
                        {entry.commitUrl ? (
                          <a href={entry.commitUrl} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()} className="text-primary hover:text-primary/80 flex items-center gap-1 text-xs">
                            <VscLinkExternal className="w-3 h-3" />
                            View
                          </a>
                        ) : (
                          <span className="text-muted-foreground text-xs">--</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>
    </div>
  )
}

function ConfigureScreen({ onGenerate, onCancel, loading }: {
  onGenerate: (notionUrl: string, repo: string, branch: string, framework: string) => void
  onCancel: () => void
  loading: boolean
}) {
  const [notionUrl, setNotionUrl] = useState('')
  const [repo, setRepo] = useState('')
  const [branch, setBranch] = useState('main')
  const [framework, setFramework] = useState('playwright')

  const canSubmit = notionUrl.trim() !== '' && repo.trim() !== '' && !loading

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="mb-6">
        <button onClick={onCancel} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4">
          <VscArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </button>
        <h2 className="text-xl font-bold text-foreground flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
            <VscBeaker className="w-5 h-5 text-primary" />
          </div>
          Configure Test Generation
        </h2>
        <p className="text-sm text-muted-foreground mt-1 ml-[52px]">Provide your Notion page URL and target GitHub repository.</p>
      </div>

      <Card className="bg-card border-border shadow-xl shadow-black/20">
        <CardContent className="p-6 space-y-5">
          <div className="space-y-2">
            <Label htmlFor="notion-url" className="text-sm font-medium">Notion Page URL <span className="text-destructive">*</span></Label>
            <Input
              id="notion-url"
              placeholder="https://www.notion.so/your-page-id..."
              value={notionUrl}
              onChange={e => setNotionUrl(e.target.value)}
              className="bg-secondary/50 border-border"
              disabled={loading}
            />
            <p className="text-xs text-muted-foreground">Paste the full URL of your Notion requirements page.</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="github-repo" className="text-sm font-medium">GitHub Repository <span className="text-destructive">*</span></Label>
            <Input
              id="github-repo"
              placeholder="owner/repo"
              value={repo}
              onChange={e => setRepo(e.target.value)}
              className="bg-secondary/50 border-border"
              disabled={loading}
            />
            <p className="text-xs text-muted-foreground">Format: owner/repository-name</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="branch" className="text-sm font-medium">Branch</Label>
            <Input
              id="branch"
              placeholder="main"
              value={branch}
              onChange={e => setBranch(e.target.value)}
              className="bg-secondary/50 border-border"
              disabled={loading}
            />
          </div>

          <div className="space-y-3">
            <Label className="text-sm font-medium">Test Framework</Label>
            <RadioGroup value={framework} onValueChange={setFramework} className="grid grid-cols-2 gap-3" disabled={loading}>
              {[
                { value: 'playwright', label: 'Playwright', desc: 'Modern E2E testing' },
                { value: 'cypress', label: 'Cypress', desc: 'Component & E2E' },
                { value: 'pytest', label: 'Pytest', desc: 'Python testing' },
                { value: 'other', label: 'Other', desc: 'Custom framework' },
              ].map(opt => (
                <label key={opt.value} className={cn("flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all", framework === opt.value ? "border-primary bg-primary/10" : "border-border hover:border-primary/30 hover:bg-secondary/30")}>
                  <RadioGroupItem value={opt.value} id={`fw-${opt.value}`} />
                  <div>
                    <div className="text-sm font-medium text-foreground">{opt.label}</div>
                    <div className="text-xs text-muted-foreground">{opt.desc}</div>
                  </div>
                </label>
              ))}
            </RadioGroup>
          </div>

          <Separator className="bg-border" />

          <div className="flex gap-3 justify-end">
            <Button variant="outline" onClick={onCancel} disabled={loading} className="border-border text-muted-foreground hover:text-foreground">
              Cancel
            </Button>
            <Button onClick={() => onGenerate(notionUrl, repo, branch, framework)} disabled={!canSubmit} className="bg-primary hover:bg-primary/90 text-primary-foreground gap-2 shadow-lg shadow-primary/20">
              {loading ? (
                <>
                  <VscLoading className="w-4 h-4 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <VscPlay className="w-4 h-4" />
                  Generate Tests
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function LoadingOverlay({ step }: { step: number }) {
  const steps = [
    { label: 'Fetching requirements from Notion...', icon: VscNotebook },
    { label: 'Generating test cases...', icon: VscBeaker },
    { label: 'Writing test scripts...', icon: VscCode },
    { label: 'Compiling QA report...', icon: VscGraph },
  ]
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => setElapsed(prev => prev + 1), 1000)
    return () => clearInterval(timer)
  }, [])

  const progressPercent = Math.min(((step + 1) / steps.length) * 100, 95)

  return (
    <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center">
      <Card className="bg-card border-border shadow-2xl shadow-black/40 w-full max-w-md mx-4">
        <CardContent className="p-8">
          <div className="text-center mb-6">
            <div className="w-16 h-16 rounded-2xl bg-primary/20 mx-auto mb-4 flex items-center justify-center">
              <VscLoading className="w-8 h-8 text-primary animate-spin" />
            </div>
            <h3 className="text-lg font-bold text-foreground">Generating Test Suite</h3>
            <p className="text-xs text-muted-foreground mt-1">This may take 2-5 minutes</p>
          </div>

          <Progress value={progressPercent} className="mb-6 h-2" />

          <div className="space-y-3">
            {steps.map((s, i) => {
              const StepIcon = s.icon
              const isActive = i === step
              const isDone = i < step

              return (
                <div key={i} className={cn("flex items-center gap-3 p-2.5 rounded-lg transition-all", isActive ? "bg-primary/10" : isDone ? "opacity-60" : "opacity-30")}>
                  <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center shrink-0", isDone ? "bg-green-500/20" : isActive ? "bg-primary/20" : "bg-secondary")}>
                    {isDone ? <VscCheck className="w-4 h-4 text-green-400" /> : isActive ? <VscLoading className="w-4 h-4 text-primary animate-spin" /> : <StepIcon className="w-4 h-4 text-muted-foreground" />}
                  </div>
                  <span className={cn("text-sm", isActive ? "text-foreground font-medium" : "text-muted-foreground")}>{s.label}</span>
                </div>
              )
            })}
          </div>

          <div className="mt-6 text-center text-xs text-muted-foreground">
            Elapsed: {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, '0')}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function ReviewScreen({
  data,
  onRegenerate,
  onCommit,
  committing,
  config,
}: {
  data: CoordinatorResult
  onRegenerate: () => void
  onCommit: () => void
  committing: boolean
  config: { notionUrl: string; repo: string; branch: string; framework: string }
}) {
  const [copiedFile, setCopiedFile] = useState<string | null>(null)
  const [selectedScript, setSelectedScript] = useState(0)
  const [reqExpanded, setReqExpanded] = useState(false)

  const testCases = Array.isArray(data?.test_cases) ? data.test_cases : []
  const scripts = Array.isArray(data?.scripts) ? data.scripts : []
  const featuresList = Array.isArray(data?.requirements_summary?.features_list) ? data.requirements_summary.features_list : []
  const riskAreas = Array.isArray(data?.qa_report?.risk_areas) ? data.qa_report.risk_areas : []
  const recommendations = Array.isArray(data?.qa_report?.recommendations) ? data.qa_report.recommendations : []

  const handleCopy = useCallback(async (content: string, filename: string) => {
    try {
      await navigator.clipboard.writeText(content)
      setCopiedFile(filename)
      setTimeout(() => setCopiedFile(null), 2000)
    } catch {
      // clipboard failed silently
    }
  }, [])

  return (
    <div className="flex flex-col h-full">
      <ScrollArea className="flex-1">
        <div className="p-6 max-w-6xl mx-auto space-y-6 pb-24">
          {/* Back button */}
          <button onClick={onRegenerate} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <VscArrowLeft className="w-4 h-4" />
            Back to Configuration
          </button>

          {/* Requirements Summary */}
          <Card className="bg-card border-border shadow-xl shadow-black/20 overflow-hidden">
            <button onClick={() => setReqExpanded(!reqExpanded)} className="w-full p-4 flex items-center justify-between hover:bg-secondary/20 transition-colors">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
                  <VscNotebook className="w-5 h-5 text-primary" />
                </div>
                <div className="text-left">
                  <h3 className="text-sm font-semibold text-foreground">{data?.requirements_summary?.page_title ?? 'Requirements'}</h3>
                  <p className="text-xs text-muted-foreground">{data?.requirements_summary?.total_requirements ?? 0} requirements parsed</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-xs">{data?.framework_used ?? config.framework}</Badge>
                <Badge variant="secondary" className="text-xs">{data?.generation_status ?? 'unknown'}</Badge>
                {reqExpanded ? <VscChevronLeft className="w-4 h-4 text-muted-foreground -rotate-90" /> : <VscChevronRight className="w-4 h-4 text-muted-foreground rotate-90" />}
              </div>
            </button>
            {reqExpanded && (
              <div className="px-4 pb-4 border-t border-border pt-3">
                <div className="flex flex-wrap gap-2">
                  {featuresList.map((f, i) => (
                    <Badge key={i} variant="secondary" className="text-xs bg-secondary text-secondary-foreground">{f}</Badge>
                  ))}
                </div>
              </div>
            )}
          </Card>

          {/* Main Tabs */}
          <Tabs defaultValue="test-cases" className="w-full">
            <TabsList className="bg-secondary w-full justify-start gap-1 p-1">
              <TabsTrigger value="test-cases" className="gap-2 data-[state=active]:bg-card data-[state=active]:text-foreground">
                <VscListFlat className="w-4 h-4" />
                Test Cases ({testCases.length})
              </TabsTrigger>
              <TabsTrigger value="scripts" className="gap-2 data-[state=active]:bg-card data-[state=active]:text-foreground">
                <VscCode className="w-4 h-4" />
                Scripts ({scripts.length})
              </TabsTrigger>
              <TabsTrigger value="qa-report" className="gap-2 data-[state=active]:bg-card data-[state=active]:text-foreground">
                <VscGraph className="w-4 h-4" />
                QA Report
              </TabsTrigger>
            </TabsList>

            {/* Test Cases Tab */}
            <TabsContent value="test-cases" className="mt-4">
              {testCases.length === 0 ? (
                <Card className="bg-card border-border shadow-xl shadow-black/20">
                  <CardContent className="p-8 text-center">
                    <p className="text-muted-foreground">No test cases generated.</p>
                  </CardContent>
                </Card>
              ) : (
                <Accordion type="multiple" className="space-y-2">
                  {testCases.map((tc, idx) => (
                    <AccordionItem key={tc?.id ?? `tc-${idx}`} value={tc?.id ?? `tc-${idx}`} className="bg-card border border-border rounded-xl shadow-xl shadow-black/20 overflow-hidden">
                      <AccordionTrigger className="px-4 py-3 hover:no-underline hover:bg-secondary/20">
                        <div className="flex items-center gap-3 flex-1 text-left mr-2">
                          <span className="text-xs font-mono text-muted-foreground shrink-0">{tc?.id ?? `#${idx + 1}`}</span>
                          <span className="text-sm font-medium text-foreground flex-1">{tc?.title ?? 'Untitled Test'}</span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className={cn("text-[10px] px-2 py-0.5 rounded-full border font-semibold uppercase tracking-wider", getCategoryColor(tc?.category ?? ''))}>{(tc?.category ?? 'unknown').replace(/_/g, ' ')}</span>
                            <span className={cn("text-[10px] px-2 py-0.5 rounded-full border font-semibold uppercase tracking-wider", getPriorityColor(tc?.priority ?? ''))}>{tc?.priority ?? 'n/a'}</span>
                          </div>
                        </div>
                      </AccordionTrigger>
                      <AccordionContent className="px-4 pb-4">
                        <div className="space-y-3">
                          {tc?.preconditions && (
                            <div>
                              <h5 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Preconditions</h5>
                              <p className="text-sm text-foreground/80">{tc.preconditions}</p>
                            </div>
                          )}
                          <div>
                            <h5 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Steps</h5>
                            <ol className="space-y-1.5">
                              {Array.isArray(tc?.steps) && tc.steps.map((step, si) => (
                                <li key={si} className="flex items-start gap-2 text-sm">
                                  <span className="w-5 h-5 rounded-full bg-primary/20 text-primary text-[10px] flex items-center justify-center shrink-0 mt-0.5 font-semibold">{si + 1}</span>
                                  <span className="text-foreground/80">{step}</span>
                                </li>
                              ))}
                            </ol>
                          </div>
                          <div>
                            <h5 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Expected Result</h5>
                            <div className="p-3 rounded-lg bg-green-500/10 border border-green-500/20 text-sm text-green-300">
                              <VscCheck className="w-4 h-4 inline-block mr-2 text-green-400" />
                              {tc?.expected_result ?? 'No expected result defined.'}
                            </div>
                          </div>
                          {tc?.requirement_ref && (
                            <div>
                              <h5 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Requirement Ref</h5>
                              <Badge variant="outline" className="text-xs">{tc.requirement_ref}</Badge>
                            </div>
                          )}
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              )}
            </TabsContent>

            {/* Scripts Tab */}
            <TabsContent value="scripts" className="mt-4">
              {scripts.length === 0 ? (
                <Card className="bg-card border-border shadow-xl shadow-black/20">
                  <CardContent className="p-8 text-center">
                    <p className="text-muted-foreground">No scripts generated.</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="md:col-span-1 space-y-1">
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 px-1">Files</h4>
                    {scripts.map((s, i) => (
                      <button
                        key={i}
                        onClick={() => setSelectedScript(i)}
                        className={cn("w-full flex items-center gap-2 p-2.5 rounded-lg text-sm text-left transition-all", selectedScript === i ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-secondary/30")}
                      >
                        <VscFile className="w-4 h-4 shrink-0" />
                        <div className="min-w-0">
                          <div className="font-medium truncate">{s?.filename ?? 'untitled'}</div>
                          <div className="text-[10px] text-muted-foreground">{s?.test_count ?? 0} tests | {s?.language ?? 'unknown'}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                  <div className="md:col-span-3">
                    <Card className="bg-card border-border shadow-xl shadow-black/20 overflow-hidden">
                      <div className="flex items-center justify-between px-4 py-2.5 border-b border-border bg-secondary/30">
                        <div className="flex items-center gap-2">
                          <VscTerminal className="w-4 h-4 text-primary" />
                          <span className="text-sm font-medium text-foreground font-mono">{scripts[selectedScript]?.filename ?? 'untitled'}</span>
                          <Badge variant="secondary" className="text-[10px]">{scripts[selectedScript]?.language ?? ''}</Badge>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleCopy(scripts[selectedScript]?.content ?? '', scripts[selectedScript]?.filename ?? '')}
                          className="gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                        >
                          {copiedFile === (scripts[selectedScript]?.filename ?? '') ? (
                            <><VscCheck className="w-3.5 h-3.5 text-green-400" /> Copied</>
                          ) : (
                            <><VscCopy className="w-3.5 h-3.5" /> Copy</>
                          )}
                        </Button>
                      </div>
                      <ScrollArea className="h-[460px]">
                        <pre className="p-4 text-xs font-mono text-foreground/90 leading-relaxed whitespace-pre-wrap break-words">{scripts[selectedScript]?.content ?? '// No content'}</pre>
                      </ScrollArea>
                    </Card>
                  </div>
                </div>
              )}
            </TabsContent>

            {/* QA Report Tab */}
            <TabsContent value="qa-report" className="mt-4 space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                  { label: 'Total Cases', value: data?.qa_report?.total_test_cases ?? 0, color: 'text-purple-400', bg: 'bg-purple-500/15 border-purple-500/25' },
                  { label: 'Happy Path', value: data?.qa_report?.happy_path_count ?? 0, color: 'text-green-400', bg: 'bg-green-500/15 border-green-500/25' },
                  { label: 'Edge Cases', value: data?.qa_report?.edge_case_count ?? 0, color: 'text-amber-400', bg: 'bg-amber-500/15 border-amber-500/25' },
                  { label: 'Negative', value: data?.qa_report?.negative_case_count ?? 0, color: 'text-pink-400', bg: 'bg-pink-500/15 border-pink-500/25' },
                  { label: 'Integration', value: data?.qa_report?.integration_case_count ?? 0, color: 'text-cyan-400', bg: 'bg-cyan-500/15 border-cyan-500/25' },
                  { label: 'Coverage', value: `${data?.qa_report?.coverage_percentage ?? 0}%`, color: 'text-green-400', bg: 'bg-green-500/15 border-green-500/25' },
                ].map((stat, i) => (
                  <Card key={i} className={cn("border shadow-xl shadow-black/20", stat.bg)}>
                    <CardContent className="p-4 text-center">
                      <div className={cn("text-2xl font-bold", stat.color)}>{stat.value}</div>
                      <div className="text-[10px] text-muted-foreground uppercase tracking-wider mt-1 font-semibold">{stat.label}</div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card className="bg-card border-border shadow-xl shadow-black/20">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-semibold flex items-center gap-2">
                      <VscWarning className="w-4 h-4 text-amber-400" />
                      Risk Areas
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0">
                    {riskAreas.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No risk areas identified.</p>
                    ) : (
                      <ul className="space-y-2">
                        {riskAreas.map((risk, i) => (
                          <li key={i} className="flex items-start gap-2 text-sm">
                            <VscWarning className="w-3.5 h-3.5 text-amber-400 mt-0.5 shrink-0" />
                            <span className="text-foreground/80">{risk}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>

                <Card className="bg-card border-border shadow-xl shadow-black/20">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-semibold flex items-center gap-2">
                      <VscLightbulb className="w-4 h-4 text-primary" />
                      Recommendations
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0">
                    {recommendations.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No recommendations.</p>
                    ) : (
                      <ul className="space-y-2">
                        {recommendations.map((rec, i) => (
                          <li key={i} className="flex items-start gap-2 text-sm">
                            <VscLightbulb className="w-3.5 h-3.5 text-primary mt-0.5 shrink-0" />
                            <span className="text-foreground/80">{rec}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </ScrollArea>

      {/* Sticky Action Bar */}
      <div className="border-t border-border bg-card p-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <VscInfo className="w-4 h-4" />
          Review the generated artifacts before committing to GitHub.
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={onRegenerate} className="gap-2 border-border text-muted-foreground hover:text-foreground">
            <VscRefresh className="w-4 h-4" />
            Regenerate
          </Button>
          <Button onClick={onCommit} disabled={committing} className="bg-primary hover:bg-primary/90 text-primary-foreground gap-2 shadow-lg shadow-primary/20">
            {committing ? (
              <><VscLoading className="w-4 h-4 animate-spin" /> Committing...</>
            ) : (
              <><VscGitCommit className="w-4 h-4" /> Approve & Commit to GitHub</>
            )}
          </Button>
        </div>
      </div>
    </div>
  )
}

function CommitConfirmationScreen({ data, onBackToDashboard }: {
  data: CommitResult
  onBackToDashboard: () => void
}) {
  const filesCommitted = Array.isArray(data?.files_committed) ? data.files_committed : []

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      {/* Success Banner */}
      <Card className="bg-green-500/10 border-green-500/30 shadow-xl shadow-black/20 overflow-hidden">
        <CardContent className="p-8 text-center">
          <div className="w-16 h-16 rounded-full bg-green-500/20 mx-auto mb-4 flex items-center justify-center">
            <VscCheck className="w-8 h-8 text-green-400" />
          </div>
          <h2 className="text-xl font-bold text-foreground mb-1">Successfully Committed!</h2>
          <p className="text-sm text-muted-foreground">Your test suite has been committed to GitHub.</p>
        </CardContent>
      </Card>

      {/* Commit Details */}
      <Card className="bg-card border-border shadow-xl shadow-black/20">
        <CardHeader>
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <VscGitCommit className="w-5 h-5 text-primary" />
            Commit Details
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Commit SHA</Label>
              <p className="text-sm font-mono text-primary bg-primary/10 px-3 py-2 rounded-lg border border-primary/20">{data?.commit_sha ?? 'N/A'}</p>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Status</Label>
              <p className="text-sm text-foreground bg-secondary/50 px-3 py-2 rounded-lg">{data?.commit_status ?? 'N/A'}</p>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Repository</Label>
              <p className="text-sm font-mono text-foreground bg-secondary/50 px-3 py-2 rounded-lg">{data?.repository ?? 'N/A'}</p>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Branch</Label>
              <p className="text-sm font-mono text-foreground bg-secondary/50 px-3 py-2 rounded-lg">{data?.branch ?? 'N/A'}</p>
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground uppercase tracking-wider">Commit Message</Label>
            <p className="text-sm text-foreground bg-secondary/50 px-3 py-2 rounded-lg">{data?.commit_message ?? 'N/A'}</p>
          </div>

          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground uppercase tracking-wider">Total Files</Label>
            <p className="text-sm text-foreground bg-secondary/50 px-3 py-2 rounded-lg">{data?.total_files ?? 0} files committed</p>
          </div>

          {data?.commit_url && (
            <a
              href={data.commit_url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 w-full p-3 rounded-lg bg-primary/10 border border-primary/20 text-primary hover:bg-primary/20 transition-colors text-sm font-medium"
            >
              <VscLinkExternal className="w-4 h-4" />
              View on GitHub
            </a>
          )}
        </CardContent>
      </Card>

      {/* Committed Files */}
      {filesCommitted.length > 0 && (
        <Card className="bg-card border-border shadow-xl shadow-black/20">
          <CardHeader>
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <VscFile className="w-5 h-5 text-muted-foreground" />
              Committed Files ({filesCommitted.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {filesCommitted.map((file, i) => (
                <div key={i} className="flex items-center gap-3 p-2.5 rounded-lg bg-secondary/30 border border-border">
                  <VscFile className="w-4 h-4 text-primary shrink-0" />
                  <span className="text-sm font-mono text-foreground flex-1 truncate">{file?.path ?? 'unknown'}</span>
                  <Badge variant="secondary" className="text-[10px]">{file?.type ?? 'file'}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="flex justify-center">
        <Button onClick={onBackToDashboard} className="bg-primary hover:bg-primary/90 text-primary-foreground gap-2 shadow-lg shadow-primary/20">
          <VscArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </Button>
      </div>
    </div>
  )
}

function AgentStatusBar({ activeAgentId }: { activeAgentId: string | null }) {
  const agents = [
    { id: MANAGER_AGENT_ID, name: 'Test Generation Coordinator', purpose: 'Orchestrates requirement fetching, test case & script generation' },
    { id: GITHUB_COMMIT_AGENT_ID, name: 'GitHub Commit Agent', purpose: 'Commits generated test artifacts to GitHub' },
  ]

  return (
    <Card className="bg-card border-border shadow-xl shadow-black/20 mx-6 mb-4">
      <CardContent className="p-3">
        <div className="flex items-center gap-2 mb-2">
          <VscShield className="w-3.5 h-3.5 text-muted-foreground" />
          <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Powered by AI Agents</span>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          {agents.map(agent => {
            const isActive = activeAgentId === agent.id
            return (
              <div key={agent.id} className={cn("flex items-center gap-2.5 p-2 rounded-lg flex-1 border transition-all", isActive ? "bg-primary/10 border-primary/30" : "bg-secondary/20 border-border")}>
                <div className={cn("w-2 h-2 rounded-full shrink-0", isActive ? "bg-primary animate-pulse" : "bg-muted-foreground/30")} />
                <div className="min-w-0">
                  <div className="text-xs font-medium text-foreground truncate">{agent.name}</div>
                  <div className="text-[10px] text-muted-foreground truncate">{agent.purpose}</div>
                </div>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}

// --- Main Page ---
export default function Page() {
  const [currentScreen, setCurrentScreen] = useState<Screen>('dashboard')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [showSampleData, setShowSampleData] = useState(false)
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [generationData, setGenerationData] = useState<CoordinatorResult | null>(null)
  const [commitData, setCommitData] = useState<CommitResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [loadingStep, setLoadingStep] = useState(0)
  const [committing, setCommitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [currentConfig, setCurrentConfig] = useState({ notionUrl: '', repo: '', branch: 'main', framework: 'playwright' })

  const stepTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Sample data toggle
  const displayHistory = showSampleData && history.length === 0 ? SAMPLE_HISTORY : history
  const displayGenerationData = showSampleData && currentScreen === 'review' && !generationData ? SAMPLE_GENERATION : generationData
  const displayCommitData = showSampleData && currentScreen === 'commit-confirmation' && !commitData ? SAMPLE_COMMIT : commitData

  const handleNewGeneration = useCallback(() => {
    setError(null)
    setCurrentScreen('configure')
  }, [])

  const handleGenerate = useCallback(async (notionUrl: string, repo: string, branch: string, framework: string) => {
    setCurrentConfig({ notionUrl, repo, branch, framework })
    setError(null)
    setLoading(true)
    setLoadingStep(0)
    setGenerationData(null)

    // Progress simulation
    stepTimerRef.current = setInterval(() => {
      setLoadingStep(prev => {
        if (prev < 3) return prev + 1
        return prev
      })
    }, 15000)

    const entryId = `gen-${Date.now()}`
    const newEntry: HistoryEntry = {
      id: entryId,
      date: new Date().toISOString(),
      pageTitle: 'Loading...',
      repo,
      branch,
      framework,
      status: 'generating',
    }
    setHistory(prev => [newEntry, ...prev])
    setActiveAgentId(MANAGER_AGENT_ID)

    try {
      const message = `Generate comprehensive E2E test cases from the following Notion page.
Notion Page URL: ${notionUrl}
Test Framework Preference: ${framework}
Target Repository: ${repo}
Target Branch: ${branch}

Please fetch the requirements from Notion, generate test cases covering happy paths, edge cases, negative scenarios, and integration points, then generate automated test scripts in ${framework} format. Provide a complete QA coverage report.`

      const result = await callAIAgent(message, MANAGER_AGENT_ID)

      if (stepTimerRef.current) clearInterval(stepTimerRef.current)
      setActiveAgentId(null)

      if (result.success) {
        const parsed = parseAgentResponse(result)
        if (parsed && typeof parsed === 'object') {
          setGenerationData(parsed)
          const pageTitle = parsed?.requirements_summary?.page_title ?? 'Generated Test Suite'
          setHistory(prev => prev.map(h => h.id === entryId ? { ...h, pageTitle, status: 'complete' as const, generationData: parsed } : h))
          setCurrentScreen('review')
        } else {
          setError('Failed to parse the generation response. The response may not be in the expected format.')
          setHistory(prev => prev.map(h => h.id === entryId ? { ...h, pageTitle: 'Error', status: 'error' as const } : h))
        }
      } else {
        const errMsg = result?.error ?? result?.response?.message ?? 'Generation failed. Please try again.'
        setError(errMsg)
        setHistory(prev => prev.map(h => h.id === entryId ? { ...h, pageTitle: 'Error', status: 'error' as const } : h))
      }
    } catch (err: any) {
      if (stepTimerRef.current) clearInterval(stepTimerRef.current)
      setActiveAgentId(null)
      const errMsg = err?.message ?? 'An unexpected error occurred. Please try again.'
      setError(errMsg)
      setHistory(prev => prev.map(h => h.id === entryId ? { ...h, pageTitle: 'Error', status: 'error' as const } : h))
    }

    setLoading(false)
    setLoadingStep(0)
  }, [])

  const handleCommit = useCallback(async () => {
    if (!generationData) return
    setCommitting(true)
    setError(null)
    setActiveAgentId(GITHUB_COMMIT_AGENT_ID)

    try {
      const testCases = Array.isArray(generationData.test_cases) ? generationData.test_cases : []
      const scripts = Array.isArray(generationData.scripts) ? generationData.scripts : []
      const qaReport = generationData.qa_report ?? {}

      const message = `Commit the following test artifacts to GitHub:
Repository: ${currentConfig.repo}
Branch: ${currentConfig.branch}
Commit Message: test: add E2E tests for ${generationData?.requirements_summary?.page_title ?? 'requirements'}

Test Cases: ${JSON.stringify(testCases)}
Test Scripts: ${JSON.stringify(scripts)}
QA Report: ${JSON.stringify(qaReport)}

Please commit all test files and the QA report to the repository with a descriptive commit message.`

      const result = await callAIAgent(message, GITHUB_COMMIT_AGENT_ID)
      setActiveAgentId(null)

      if (result.success) {
        const parsed = parseAgentResponse(result)
        if (parsed && typeof parsed === 'object') {
          setCommitData(parsed)
          setHistory(prev => prev.map(h => {
            if (h.status === 'complete' && h.generationData === generationData) {
              return { ...h, status: 'committed' as const, commitUrl: parsed?.commit_url, commitData: parsed }
            }
            return h
          }))
          setCurrentScreen('commit-confirmation')
        } else {
          setError('Failed to parse commit response. The commit may have succeeded -- check your repository.')
        }
      } else {
        const errMsg = result?.error ?? result?.response?.message ?? 'Commit failed. Please try again.'
        setError(errMsg)
      }
    } catch (err: any) {
      setActiveAgentId(null)
      const errMsg = err?.message ?? 'An unexpected error occurred during commit. Please try again.'
      setError(errMsg)
    }

    setCommitting(false)
  }, [generationData, currentConfig])

  const handleRegenerate = useCallback(() => {
    setGenerationData(null)
    setError(null)
    setCurrentScreen('configure')
  }, [])

  const handleBackToDashboard = useCallback(() => {
    setGenerationData(null)
    setCommitData(null)
    setError(null)
    setCurrentScreen('dashboard')
  }, [])

  const handleViewDetails = useCallback((entry: HistoryEntry) => {
    if (entry.generationData) {
      setGenerationData(entry.generationData)
      setCurrentConfig({ notionUrl: '', repo: entry.repo, branch: entry.branch, framework: entry.framework })
      setCurrentScreen('review')
    }
  }, [])

  // Show sample review/commit when sample data is enabled
  const handleSampleToggle = useCallback((checked: boolean) => {
    setShowSampleData(checked)
    if (checked && currentScreen === 'dashboard' && history.length === 0) {
      // Just show sample history on dashboard
    }
  }, [currentScreen, history.length])

  return (
    <ErrorBoundary>
      <div className="min-h-screen h-screen bg-background text-foreground flex overflow-hidden">
        {/* Sidebar */}
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
          currentScreen={currentScreen}
          onNavigate={(s) => {
            if (s === 'dashboard') handleBackToDashboard()
            else setCurrentScreen(s)
          }}
        />

        {/* Main Area */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <TopBar
            onNewGeneration={handleNewGeneration}
            showSampleData={showSampleData}
            onToggleSample={handleSampleToggle}
          />

          {/* Error Alert */}
          {error && (
            <div className="mx-6 mt-4 p-4 rounded-xl bg-destructive/10 border border-destructive/30 flex items-start gap-3">
              <VscError className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-medium text-destructive">Error</p>
                <p className="text-xs text-destructive/80 mt-0.5">{error}</p>
              </div>
              <button onClick={() => setError(null)} className="text-destructive hover:text-destructive/80 p-1">
                <VscClose className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Content Area */}
          <div className="flex-1 overflow-y-auto">
            {currentScreen === 'dashboard' && (
              <DashboardScreen
                history={displayHistory}
                onNewGeneration={handleNewGeneration}
                onViewDetails={handleViewDetails}
              />
            )}

            {currentScreen === 'configure' && (
              <ConfigureScreen
                onGenerate={handleGenerate}
                onCancel={handleBackToDashboard}
                loading={loading}
              />
            )}

            {currentScreen === 'review' && (displayGenerationData ? (
              <ReviewScreen
                data={displayGenerationData}
                onRegenerate={handleRegenerate}
                onCommit={handleCommit}
                committing={committing}
                config={currentConfig}
              />
            ) : (
              <div className="p-6 max-w-2xl mx-auto">
                <Card className="bg-card border-border shadow-xl shadow-black/20">
                  <CardContent className="p-8 text-center">
                    <p className="text-muted-foreground">No generation data available. Start a new generation or enable sample data.</p>
                    <Button onClick={handleNewGeneration} className="mt-4 bg-primary hover:bg-primary/90 text-primary-foreground gap-2">
                      <VscAdd className="w-4 h-4" />
                      New Generation
                    </Button>
                  </CardContent>
                </Card>
              </div>
            ))}

            {currentScreen === 'commit-confirmation' && (displayCommitData ? (
              <CommitConfirmationScreen
                data={displayCommitData}
                onBackToDashboard={handleBackToDashboard}
              />
            ) : (
              <div className="p-6 max-w-2xl mx-auto">
                <Card className="bg-card border-border shadow-xl shadow-black/20">
                  <CardContent className="p-8 text-center">
                    <p className="text-muted-foreground">No commit data available.</p>
                    <Button onClick={handleBackToDashboard} className="mt-4 bg-primary hover:bg-primary/90 text-primary-foreground gap-2">
                      <VscArrowLeft className="w-4 h-4" />
                      Back to Dashboard
                    </Button>
                  </CardContent>
                </Card>
              </div>
            ))}
          </div>

          {/* Agent Status */}
          <AgentStatusBar activeAgentId={activeAgentId} />
        </div>

        {/* Loading Overlay */}
        {loading && <LoadingOverlay step={loadingStep} />}
      </div>
    </ErrorBoundary>
  )
}
