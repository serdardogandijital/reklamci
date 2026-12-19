# Graph Report - reklamci  (2026-12-19)

## Corpus Check
- 232 files · ~87,540 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1925 nodes · 4155 edges · 112 communities (78 shown, 34 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 156 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `fdbbe1aa`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- TrendyolService
- Button.tsx
- broadcasts.controller.ts
- app/page.tsx
- contacts.controller.ts
- AutomationsService
- ViraleService
- dependencies
- GrowthService
- ProspectService
- ads.plan.ts
- AiAgentService
- virale/page.tsx
- ig-report.service.ts
- app.module.ts
- Card.tsx
- CurrentUser
- LeadFinder.tsx
- InstagramService
- ProspectController
- reklam/page.tsx
- api.ts
- settings/page.tsx
- MetaComplianceController
- useAppStore
- compilerOptions
- scripts
- AnalyticsService
- InstagramController
- compilerOptions
- dependencies
- PrismaService
- AuthUser
- instagram.controller.ts
- SendGuard
- devDependencies
- ads.service.ts
- db/package.json
- TrendyolController
- karne/page.tsx
- auth.controller.ts
- AdsService
- AdsController
- AutomationsController
- workspace.controller.ts
- ads.weekly.ts
- password-reset.service.ts
- cn
- serdarhub.controller.ts
- PasswordResetService
- TEAMMATE.md — reklamci.ai paralel geliştirme kontratı
- api/package.json
- metaErrorMessage
- reklamci.ai — ürün yol haritası
- ShopierService
- inbox.controller.ts
- InboxController
- ShopierController
- Meta App Review — reklamci.ai (SerdarHub, app 995096406774629)
- compilerOptions
- current-user.decorator.ts
- password-reset.controller.ts
- FollowerImport.tsx
- InboxService
- virale.controller.ts
- e2e/package.json
- .get
- scripts
- nest-cli.json
- JwtStrategy
- reels_probe.mjs
- screenshots.mjs
- shopier.service.ts
- LoginPage
- veri-silme/page.tsx
- tabs_probe.mjs
- toolbar_probe.mjs
- virale_probe.mjs
- gizlilik/page.tsx
- privacy/page.tsx
- sartlar/page.tsx
- terms/page.tsx
- ads_shot.mjs
- carousel_probe.mjs
- demo_login_probe.mjs
- interact.mjs
- karne_ai.mjs
- karne_shot.mjs
- ty_shot.mjs
- yorum_shot.mjs
- index.ts
- bcryptjs
- minio
- @nestjs/jwt
- openai
- passport
- passport-jwt
- reflect-metadata
- @reklamci/db
- rxjs
- next.config.mjs
- next-env.d.ts
- tailwind.config.ts
- menu_shot.mjs
- probe.mjs
- sb.mjs
- deploy.sh

## God Nodes (most connected - your core abstractions)
1. `AuthUser` - 135 edges
2. `CurrentUser` - 132 edges
3. `Post` - 60 edges
4. `PrismaService` - 59 edges
5. `api` - 36 edges
6. `useAppStore` - 33 edges
7. `Button()` - 31 edges
8. `AdsService` - 30 edges
9. `Card()` - 30 edges
10. `TrendyolService` - 27 edges

## Surprising Connections (you probably didn't know these)
- `AiAgentPage()` --calls--> `useAppStore`  [EXTRACTED]
  apps/web/src/app/(app)/ai-agent/page.tsx → apps/web/src/store/app.ts
- `AutomationsPage()` --calls--> `useAppStore`  [EXTRACTED]
  apps/web/src/app/(app)/automations/page.tsx → apps/web/src/store/app.ts
- `GrowthPage()` --calls--> `useAppStore`  [EXTRACTED]
  apps/web/src/app/(app)/growth/page.tsx → apps/web/src/store/app.ts
- `CampaignRow` --references--> `Metrics`  [EXTRACTED]
  apps/api/src/ads/ads.service.ts → apps/api/src/ads/ads.metrics.ts
- `CampaignPerf` --references--> `Metrics`  [EXTRACTED]
  apps/api/src/ads/ads.weekly.ts → apps/api/src/ads/ads.metrics.ts

## Import Cycles
- None detected.

## Communities (112 total, 34 thin omitted)

### Community 0 - "TrendyolService"
Cohesion: 0.05
Nodes (43): askJson(), parseJson(), AttrProductInput, describeAttr(), sanitizeSuggestions(), shortlist(), suggestAttributes(), AttrSuggestion (+35 more)

### Community 1 - "Button.tsx"
Cohesion: 0.06
Nodes (37): AiAgentPage(), ChatMessage, ChatPanel(), ChatSession, statusLabels, statusVariant, AutomationsPage(), NewAutomationModal() (+29 more)

### Community 2 - "broadcasts.controller.ts"
Cohesion: 0.06
Nodes (28): BroadcastsController, Body, Controller, Get, Param, Patch, Query, UseGuards (+20 more)

### Community 3 - "app/page.tsx"
Cohesion: 0.06
Nodes (41): metadata, metadata, Providers(), COSTS, FAQ, formatTL(), MODULES, PACKAGES (+33 more)

### Community 4 - "contacts.controller.ts"
Cohesion: 0.07
Nodes (27): ContactsController, Body, Controller, Delete, Get, Param, Patch, Query (+19 more)

### Community 5 - "AutomationsService"
Cohesion: 0.08
Nodes (23): AutomationFlowExecutor, ContinueFlowJobData, ExecutionContext, ExecutionResult, Injectable, AutomationsModule, Module, AutomationsService (+15 more)

### Community 6 - "ViraleService"
Cohesion: 0.08
Nodes (20): deleteObjectByUrl(), ensureBucket(), getClient(), getConfig(), logger, uploadBuffer(), AspectRatio, getImageProvider() (+12 more)

### Community 7 - "dependencies"
Cohesion: 0.04
Nodes (47): dependencies, axios, clsx, html-to-image, lucide-react, next, react, react-dom (+39 more)

### Community 8 - "GrowthService"
Cohesion: 0.09
Nodes (21): GrowthToolType, GuncelleDto, OlusturDto, ReferralOlusturDto, GrowthController, GrowthPublicController, Body, Controller (+13 more)

### Community 9 - "ProspectService"
Cohesion: 0.09
Nodes (21): BdMedia, BdProfile, computeMetrics(), DAYS, engagementOf(), extractHashtags(), extractMentions(), extractPublicContact() (+13 more)

### Community 10 - "ads.plan.ts"
Cohesion: 0.08
Nodes (40): AdPlan, Cta, CTAS, Goal, GOAL_OBJECTIVE, GOAL_TEXT, GOALS, int() (+32 more)

### Community 11 - "AiAgentService"
Cohesion: 0.10
Nodes (17): AiAgentService, IgMessageEvent, Injectable, OnEvent, buildSystemPrompt(), ChatTurn, ClaudeOptions, generateReply() (+9 more)

### Community 12 - "virale/page.tsx"
Cohesion: 0.05
Nodes (25): AccountAnalysisData, AnalyzeData, ASPECTS, CarouselData, CarouselResult(), CarouselSlide, fmtNum(), FoundPost (+17 more)

### Community 13 - "ig-report.service.ts"
Cohesion: 0.10
Nodes (22): IgReportController, Body, Controller, Get, Param, Query, UseGuards, byType() (+14 more)

### Community 14 - "app.module.ts"
Cohesion: 0.07
Nodes (26): AdsModule, Global, Module, AiAgentModule, Module, AppModule, Module, CommentsModule (+18 more)

### Community 15 - "Card.tsx"
Cohesion: 0.11
Nodes (26): Tab, tabs, TrendyolPage(), ChangesPanel(), DraftCard(), statusStyle, strip(), ConnectStore() (+18 more)

### Community 16 - "CurrentUser"
Cohesion: 0.16
Nodes (13): CurrentUser, Body, Param, Body, Controller, Delete, Get, HttpCode (+5 more)

### Community 17 - "LeadFinder.tsx"
Cohesion: 0.14
Nodes (26): Tab, tabs, AudiencePanel(), AudienceResult, Interest, Analysis, changeHint(), CompetitorPanel() (+18 more)

### Community 18 - "InstagramService"
Cohesion: 0.11
Nodes (15): InstagramService, Injectable, IgCommentReceivedEvent, IgMessageReceivedEvent, IgPostResult, IgProfileResult, MetaMediaItem, MetaMediaResponse (+7 more)

### Community 19 - "ProspectController"
Cohesion: 0.17
Nodes (15): optNumber(), optString(), ProspectController, strArray(), Body, Controller, Delete, Get (+7 more)

### Community 20 - "reklam/page.tsx"
Cohesion: 0.16
Nodes (21): RANGES, ReklamPage(), AccountPicker(), AdvicePanel(), sev, typeLabel, CampaignTable(), Row() (+13 more)

### Community 21 - "api.ts"
Cohesion: 0.15
Nodes (15): ResetForm(), handleSubmit(), ForgotPasswordPage(), SignupPage(), apiErrorMessage(), AuthShell(), AdminResetLink(), ResetLinkResponse (+7 more)

### Community 22 - "settings/page.tsx"
Cohesion: 0.09
Nodes (18): ApiKeysSection(), SettingsTab, settingsTabs, CreditPackage, CreditsData, CreditsSection(), errorMessage(), GrantForm() (+10 more)

### Community 23 - "MetaComplianceController"
Cohesion: 0.13
Nodes (13): MetaComplianceController, Body, Controller, Get, HttpCode, Param, MetaComplianceService, Injectable (+5 more)

### Community 24 - "useAppStore"
Cohesion: 0.10
Nodes (19): AnalyticsPage(), Period, periodLabel, BroadcastsPage(), ContactsPage(), DashboardPage(), StatCardProps, InboxPage() (+11 more)

### Community 25 - "compilerOptions"
Cohesion: 0.07
Nodes (26): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+18 more)

### Community 26 - "scripts"
Cohesion: 0.07
Nodes (26): description, devDependencies, prettier, turbo, typescript, engines, node, turbo (+18 more)

### Community 27 - "AnalyticsService"
Cohesion: 0.13
Nodes (13): AnalyticsController, Controller, Get, Query, UseGuards, AnalyticsModule, Module, AnalyticsOverview (+5 more)

### Community 28 - "InstagramController"
Cohesion: 0.15
Nodes (14): InstagramController, isDemoEmail(), redirectUri(), stateCookieOptions(), Body, Controller, Get, HttpCode (+6 more)

### Community 29 - "compilerOptions"
Cohesion: 0.08
Nodes (25): compilerOptions, allowSyntheticDefaultImports, baseUrl, declaration, emitDecoratorMetadata, esModuleInterop, experimentalDecorators, forceConsistentCasingInFileNames (+17 more)

### Community 30 - "dependencies"
Cohesion: 0.08
Nodes (25): @anthropic-ai/sdk, dependencies, @anthropic-ai/sdk, axios, bullmq, class-transformer, class-validator, @nestjs/bullmq (+17 more)

### Community 31 - "PrismaService"
Cohesion: 0.12
Nodes (11): CreditsModule, Global, Module, CREDIT_COST, CreditReason, CreditsService, Injectable, MailService (+3 more)

### Community 32 - "AuthUser"
Cohesion: 0.21
Nodes (11): AiAgentController, Body, Controller, Delete, Get, HttpCode, Param, Patch (+3 more)

### Community 33 - "instagram.controller.ts"
Cohesion: 0.14
Nodes (16): GraphComment, DevOnlyGuard, Injectable, GraphConversation, GraphMessage, syncInbox(), DEMO_EMAIL, DevConnectDto (+8 more)

### Community 34 - "SendGuard"
Cohesion: 0.13
Nodes (13): CommentReplyEvent, IntegrationBridge, ReplyReadyEvent, SENDER_MAP, Injectable, OnEvent, COOL_DOWN_CODES, GuardSource (+5 more)

### Community 35 - "devDependencies"
Cohesion: 0.09
Nodes (23): devDependencies, jest, @nestjs/cli, @nestjs/testing, ts-jest, tsconfig-paths, @types/bcryptjs, @types/express (+15 more)

### Community 36 - "ads.service.ts"
Cohesion: 0.17
Nodes (16): dayString(), lastDays(), LEAD, MESSAGE, n(), pctChange(), pick(), PURCHASE (+8 more)

### Community 37 - "db/package.json"
Cohesion: 0.09
Nodes (22): dependencies, @prisma/client, devDependencies, prisma, tsx, typescript, typescript, main (+14 more)

### Community 38 - "TrendyolController"
Cohesion: 0.22
Nodes (9): TrendyolController, Body, Controller, Delete, Get, Param, Patch, Query (+1 more)

### Community 39 - "karne/page.tsx"
Cohesion: 0.19
Nodes (15): Account, KarnePage(), AdvicePanel(), formatLabel, PostsTable(), Bars(), StatsGrid(), TILES (+7 more)

### Community 40 - "auth.controller.ts"
Cohesion: 0.14
Nodes (9): AuthController, Body, Controller, Get, UseGuards, AuthModule, Module, AuthService (+1 more)

### Community 42 - "AdsController"
Cohesion: 0.22
Nodes (8): AdsController, Body, Controller, Delete, Get, Param, Query, UseGuards

### Community 43 - "AutomationsController"
Cohesion: 0.16
Nodes (10): AutomationsController, Body, Controller, Delete, Get, HttpCode, Param, Patch (+2 more)

### Community 44 - "workspace.controller.ts"
Cohesion: 0.15
Nodes (10): Body, Controller, Get, Patch, UseGuards, WorkspaceController, Module, WorkspaceModule (+2 more)

### Community 45 - "ads.weekly.ts"
Cohesion: 0.18
Nodes (15): Metrics, CampaignRow, CampaignPerf, delta(), istanbulDayStart(), istanbulParts(), money(), RESULT_LABEL (+7 more)

### Community 46 - "password-reset.service.ts"
Cohesion: 0.24
Nodes (10): createResetToken(), hashResetToken(), isResetTokenUsable(), RateLimiter, RESET_RATE_MAX, RESET_RATE_WINDOW_MS, RESET_TOKEN_TTL_MS, resetLink() (+2 more)

### Community 47 - "cn"
Cohesion: 0.19
Nodes (11): ConversationItem(), MessageBubble(), AppLayout(), AccountsSection(), AccountSelector(), AppHeader(), navItems, Sidebar() (+3 more)

### Community 48 - "serdarhub.controller.ts"
Cohesion: 0.17
Nodes (10): listIgAccounts(), upsertIgAccounts(), ImportDto, isSystemAdmin(), SerdarHubController, Body, Controller, Get (+2 more)

### Community 49 - "PasswordResetService"
Cohesion: 0.21
Nodes (8): PasswordResetController, Body, Controller, HttpCode, Req, UseGuards, PasswordResetService, Injectable

### Community 50 - "TEAMMATE.md — reklamci.ai paralel geliştirme kontratı"
Cohesion: 0.12
Nodes (16): ───────────────────────────────────────────────, AI AGENT + VIRALE MODÜLLERİ (sahibi: ai-agent-agent), ANALYTICS + GROWTH MODÜLLERİ (sahibi: analytics-growth-agent), AUTOMATIONS MODÜLÜ (sahibi: automations-agent), 🔑 DEV/MOCK MOD (kritik — test edilebilirlik için), INBOX + CONTACTS + BROADCASTS MODÜLLERİ (sahibi: inbox-crm-agent), INSTAGRAM MODÜLÜ (sahibi: instagram-agent) — FOUNDATION, Ortak importlar (kullan) (+8 more)

### Community 51 - "api/package.json"
Cohesion: 0.13
Nodes (14): jest, moduleFileExtensions, rootDir, testEnvironment, testRegex, transform, ts, name (+6 more)

### Community 52 - "metaErrorMessage"
Cohesion: 0.18
Nodes (8): CommentsController, Controller, Get, Query, UseGuards, CommentsService, Injectable, metaErrorMessage()

### Community 53 - "reklamci.ai — ürün yol haritası"
Cohesion: 0.13
Nodes (13): Geliştirme, Meta App Review notu, Portlar, reklamci.ai, Stack, Özellikler, Instagram, Instagram Karnesi (6 Ara 2026) (+5 more)

### Community 54 - "ShopierService"
Cohesion: 0.24
Nodes (4): Body, Req, ShopierService, Injectable

### Community 55 - "inbox.controller.ts"
Cohesion: 0.18
Nodes (9): ReplyDto, IsString, MinLength, IsOptional, UpdateConversationDto, InboxModule, Module, IsBoolean (+1 more)

### Community 56 - "InboxController"
Cohesion: 0.24
Nodes (8): InboxController, Body, Controller, Get, Param, Patch, Query, UseGuards

### Community 57 - "ShopierController"
Cohesion: 0.15
Nodes (9): PaymentsModule, Module, ShopierController, Controller, Get, HttpCode, UseGuards, Header (+1 more)

### Community 58 - "Meta App Review — reklamci.ai (SerdarHub, app 995096406774629)"
Cohesion: 0.15
Nodes (12): ads_management, ads_read, Ekran kaydı senaryosu (tek ana kayıt, izin başına kesilecek), instagram_manage_comments, instagram_manage_insights, instagram_manage_messages, Marketing API Access Tier, Meta App Review — reklamci.ai (SerdarHub, app 995096406774629) (+4 more)

### Community 59 - "compilerOptions"
Cohesion: 0.15
Nodes (12): compilerOptions, declaration, esModuleInterop, module, moduleResolution, outDir, skipLibCheck, strict (+4 more)

### Community 60 - "current-user.decorator.ts"
Cohesion: 0.38
Nodes (3): JwtAuthGuard, Injectable, isAdmin()

### Community 61 - "password-reset.controller.ts"
Cohesion: 0.30
Nodes (10): AdminResetLinkDto, ForgotPasswordDto, LoginDto, ResetPasswordDto, SignupDto, IsOptional, IsString, MinLength (+2 more)

### Community 62 - "FollowerImport.tsx"
Cohesion: 0.29
Nodes (10): cell(), FollowerContact, followerCsv(), readFollowerFiles(), record(), username(), FollowerImport(), download() (+2 more)

### Community 64 - "virale.controller.ts"
Cohesion: 0.38
Nodes (8): AnalyzeDto, CarouselDto, ContentAnalysisDto, ContentPlanDto, ProfileOptDto, ReelsFeedbackDto, ReelsIdeasDto, SearchVideosDto

### Community 65 - "e2e/package.json"
Cohesion: 0.22
Nodes (8): devDependencies, @playwright/test, name, private, scripts, test, version, @playwright/test

### Community 66 - ".get"
Cohesion: 0.25
Nodes (5): CreditsController, Body, Controller, Get, UseGuards

### Community 67 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, start, test, typecheck

### Community 68 - "nest-cli.json"
Cohesion: 0.33
Nodes (5): collection, compilerOptions, deleteOutDir, $schema, sourceRoot

### Community 69 - "JwtStrategy"
Cohesion: 0.33
Nodes (3): JwtPayload, JwtStrategy, Injectable

### Community 70 - "reels_probe.mjs"
Cohesion: 0.33
Nodes (5): acc, cards, errs, list, su

### Community 71 - "screenshots.mjs"
Cohesion: 0.67
Nodes (5): jget(), jpost(), log(), main(), ok()

### Community 72 - "shopier.service.ts"
Cohesion: 0.50
Nodes (3): CreditPackage, creditPackages(), ShopierResult

### Community 73 - "LoginPage"
Cohesion: 0.83
Nodes (4): LoginPage(), handleDemoLogin(), handleSubmit(), signIn()

### Community 77 - "virale_probe.mjs"
Cohesion: 0.50
Nodes (3): errs, su, ta

## Knowledge Gaps
- **423 isolated node(s):** `$schema`, `collection`, `sourceRoot`, `deleteOutDir`, `name` (+418 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **34 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Post` connect `CurrentUser` to `AuthUser`, `.get`, `contacts.controller.ts`, `TrendyolController`, `auth.controller.ts`, `GrowthService`, `AdsController`, `AutomationsController`, `ig-report.service.ts`, `serdarhub.controller.ts`, `PasswordResetService`, `ProspectController`, `MetaComplianceController`, `InboxController`, `ShopierController`, `InstagramController`, `useAppStore`?**
  _High betweenness centrality (0.237) - this node is a cross-community bridge._
- **Why does `AuthUser` connect `AuthUser` to `broadcasts.controller.ts`, `contacts.controller.ts`, `AutomationsService`, `GrowthService`, `AiAgentService`, `ig-report.service.ts`, `CurrentUser`, `ProspectController`, `AnalyticsService`, `InstagramController`, `instagram.controller.ts`, `TrendyolController`, `auth.controller.ts`, `AdsController`, `AutomationsController`, `workspace.controller.ts`, `serdarhub.controller.ts`, `PasswordResetService`, `metaErrorMessage`, `inbox.controller.ts`, `InboxController`, `ShopierController`, `current-user.decorator.ts`, `password-reset.controller.ts`, `virale.controller.ts`, `.get`?**
  _High betweenness centrality (0.102) - this node is a cross-community bridge._
- **Why does `CurrentUser` connect `CurrentUser` to `broadcasts.controller.ts`, `contacts.controller.ts`, `AutomationsService`, `GrowthService`, `AiAgentService`, `ig-report.service.ts`, `ProspectController`, `AnalyticsService`, `InstagramController`, `AuthUser`, `instagram.controller.ts`, `TrendyolController`, `auth.controller.ts`, `AdsController`, `AutomationsController`, `workspace.controller.ts`, `serdarhub.controller.ts`, `PasswordResetService`, `metaErrorMessage`, `inbox.controller.ts`, `InboxController`, `ShopierController`, `current-user.decorator.ts`, `password-reset.controller.ts`, `virale.controller.ts`, `.get`?**
  _High betweenness centrality (0.100) - this node is a cross-community bridge._
- **What connects `$schema`, `collection`, `sourceRoot` to the rest of the system?**
  _423 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `TrendyolService` be split into smaller, more focused modules?**
  _Cohesion score 0.052531645569620256 - nodes in this community are weakly interconnected._
- **Should `Button.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06292966684294024 - nodes in this community are weakly interconnected._
- **Should `broadcasts.controller.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06352941176470588 - nodes in this community are weakly interconnected._