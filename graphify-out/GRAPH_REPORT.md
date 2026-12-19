# Graph Report - reklamci  (2026-12-19)

## Corpus Check
- 258 files · ~99,506 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 2109 nodes · 4854 edges · 111 communities (76 shown, 35 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 201 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `fdbbe1aa`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- TrendyolService
- useAppStore
- BroadcastsService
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
- IgReportService
- app.module.ts
- trendyol/page.tsx
- Post
- LeadFinder.tsx
- InstagramService
- ProspectController
- Card.tsx
- api.ts
- trendyol.attributes.service.ts
- MetaComplianceController
- yorumlar/page.tsx
- compilerOptions
- scripts
- AnalyticsService
- InstagramController
- compilerOptions
- dependencies
- PrismaService
- prisma.service.ts
- comments.service.ts
- SendGuard
- devDependencies
- AdsService
- db/package.json
- TrendyolController
- karne/page.tsx
- password-reset.service.ts
- trendyol.qna.service.ts
- AuthUser
- .generateWithAI
- WorkspaceService
- TrendyolExtraController
- ig-report.service.ts
- (app)/layout.tsx
- instagram.controller.ts
- trendyol.service.ts
- TEAMMATE.md — reklamci.ai paralel geliştirme kontratı
- api/package.json
- CommentsController
- reklamci.ai — ürün yol haritası
- shopier.service.ts
- BroadcastsController
- InboxService
- ShopierController
- Meta App Review — reklamci.ai (SerdarHub, app 995096406774629)
- compilerOptions
- CurrentUser
- trendyol.client.ts
- FollowerImport.tsx
- askJson
- BroadcastsWorker
- e2e/package.json
- .deleteContent
- scripts
- nest-cli.json
- .listContent
- reels_probe.mjs
- screenshots.mjs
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
1. `AuthUser` - 155 edges
2. `CurrentUser` - 150 edges
3. `PrismaService` - 69 edges
4. `Post` - 67 edges
5. `api` - 45 edges
6. `Button()` - 38 edges
7. `Card()` - 37 edges
8. `AdsService` - 34 edges
9. `TrendyolService` - 33 edges
10. `useAppStore` - 33 edges

## Surprising Connections (you probably didn't know these)
- `AccountSelector()` --indirect_call--> `connectInstagramAccount()`  [INFERRED]
  apps/web/src/components/layout/AccountSelector.tsx → apps/web/src/lib/api.ts
- `setup()` --calls--> `AdDraftsService`  [EXTRACTED]
  apps/api/src/ads/ads.drafts.spec.ts → apps/api/src/ads/ads.drafts.service.ts
- `CampaignRow` --references--> `Metrics`  [EXTRACTED]
  apps/api/src/ads/ads.service.ts → apps/api/src/ads/ads.metrics.ts
- `CampaignPerf` --references--> `Metrics`  [EXTRACTED]
  apps/api/src/ads/ads.weekly.ts → apps/api/src/ads/ads.metrics.ts
- `m()` --calls--> `toMetrics()`  [EXTRACTED]
  apps/api/src/ads/ads.weekly.spec.ts → apps/api/src/ads/ads.metrics.ts

## Import Cycles
- None detected.

## Communities (111 total, 35 thin omitted)

### Community 0 - "TrendyolService"
Cohesion: 0.16
Nodes (6): ping(), salesSummary(), updateContent(), pct(), TrendyolService, Injectable

### Community 1 - "useAppStore"
Cohesion: 0.05
Nodes (52): AiAgentPage(), ChatMessage, ChatPanel(), ChatSession, statusLabels, statusVariant, AnalyticsPage(), Period (+44 more)

### Community 2 - "BroadcastsService"
Cohesion: 0.10
Nodes (17): BroadcastsModule, Module, BROADCASTS_QUEUE, createQueueProvider(), InjectQueue(), BroadcastsService, Injectable, CreateBroadcastDto (+9 more)

### Community 3 - "app/page.tsx"
Cohesion: 0.06
Nodes (41): metadata, metadata, Providers(), COSTS, FAQ, formatTL(), MODULES, PACKAGES (+33 more)

### Community 4 - "contacts.controller.ts"
Cohesion: 0.08
Nodes (25): ContactsController, Body, Controller, Delete, Get, Param, Patch, Query (+17 more)

### Community 5 - "AutomationsService"
Cohesion: 0.06
Nodes (30): AutomationFlowExecutor, ContinueFlowJobData, ExecutionContext, ExecutionResult, Injectable, AutomationsController, Body, Controller (+22 more)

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
Cohesion: 0.10
Nodes (21): BdMedia, BdProfile, computeMetrics(), DAYS, engagementOf(), extractHashtags(), extractMentions(), extractPublicContact() (+13 more)

### Community 10 - "ads.plan.ts"
Cohesion: 0.05
Nodes (65): AdDraftsController, Body, Controller, Get, Param, Patch, UseGuards, AdDraftsService (+57 more)

### Community 11 - "AiAgentService"
Cohesion: 0.07
Nodes (29): AiAgentController, Body, Controller, Delete, Get, HttpCode, Param, Patch (+21 more)

### Community 12 - "virale/page.tsx"
Cohesion: 0.05
Nodes (25): AccountAnalysisData, AnalyzeData, ASPECTS, CarouselData, CarouselResult(), CarouselSlide, fmtNum(), FoundPost (+17 more)

### Community 13 - "IgReportService"
Cohesion: 0.14
Nodes (11): IgReportController, Body, Controller, Get, Param, Query, UseGuards, IgReportModule (+3 more)

### Community 14 - "app.module.ts"
Cohesion: 0.07
Nodes (28): AdsModule, Global, Module, AppModule, Module, CommentsModule, Module, ContactsModule (+20 more)

### Community 15 - "trendyol/page.tsx"
Cohesion: 0.07
Nodes (43): Tab, tabs, TrendyolPage(), AlertsCard(), PriceList(), AttrDraftCard(), statusStyle, Value (+35 more)

### Community 16 - "Post"
Cohesion: 0.17
Nodes (16): Body, Param, Body, Controller, HttpCode, UseGuards, ViraleController, AnalyzeDto (+8 more)

### Community 17 - "LeadFinder.tsx"
Cohesion: 0.14
Nodes (27): Tab, tabs, AudiencePanel(), AudienceResult, Interest, Analysis, changeHint(), CompetitorPanel() (+19 more)

### Community 18 - "InstagramService"
Cohesion: 0.11
Nodes (15): InstagramService, Injectable, IgCommentReceivedEvent, IgMessageReceivedEvent, IgPostResult, IgProfileResult, MetaMediaItem, MetaMediaResponse (+7 more)

### Community 19 - "ProspectController"
Cohesion: 0.17
Nodes (15): optNumber(), optString(), ProspectController, strArray(), Body, Controller, Delete, Get (+7 more)

### Community 20 - "Card.tsx"
Cohesion: 0.09
Nodes (41): RANGES, ReklamPage(), AccountPicker(), AdSetRows(), BudgetEditor(), AdvicePanel(), sev, typeLabel (+33 more)

### Community 21 - "api.ts"
Cohesion: 0.07
Nodes (36): AccountsSection(), ApiKeysSection(), SettingsTab, settingsTabs, ResetForm(), handleSubmit(), ForgotPasswordPage(), SignupPage() (+28 more)

### Community 22 - "trendyol.attributes.service.ts"
Cohesion: 0.13
Nodes (25): AttrProductInput, describeAttr(), sanitizeSuggestions(), shortlist(), suggestAttributes(), AttrSuggestion, buildAttributePayload(), findMissingAttributes() (+17 more)

### Community 23 - "MetaComplianceController"
Cohesion: 0.13
Nodes (13): MetaComplianceController, Body, Controller, Get, HttpCode, Param, MetaComplianceService, Injectable (+5 more)

### Community 24 - "yorumlar/page.tsx"
Cohesion: 0.47
Nodes (5): apiError(), Comment, CommentRow(), Reply, YorumlarPage()

### Community 25 - "compilerOptions"
Cohesion: 0.07
Nodes (26): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+18 more)

### Community 26 - "scripts"
Cohesion: 0.07
Nodes (26): description, devDependencies, prettier, turbo, typescript, engines, node, turbo (+18 more)

### Community 27 - "AnalyticsService"
Cohesion: 0.12
Nodes (13): AnalyticsController, Controller, Get, Query, UseGuards, AnalyticsModule, Module, AnalyticsOverview (+5 more)

### Community 28 - "InstagramController"
Cohesion: 0.16
Nodes (13): InstagramController, isDemoEmail(), redirectUri(), stateCookieOptions(), Body, Controller, Get, HttpCode (+5 more)

### Community 29 - "compilerOptions"
Cohesion: 0.08
Nodes (25): compilerOptions, allowSyntheticDefaultImports, baseUrl, declaration, emitDecoratorMetadata, esModuleInterop, experimentalDecorators, forceConsistentCasingInFileNames (+17 more)

### Community 30 - "dependencies"
Cohesion: 0.08
Nodes (25): @anthropic-ai/sdk, dependencies, @anthropic-ai/sdk, axios, bullmq, class-transformer, class-validator, @nestjs/bullmq (+17 more)

### Community 31 - "PrismaService"
Cohesion: 0.09
Nodes (15): CreditsController, Controller, Get, UseGuards, CreditsModule, Global, Module, CREDIT_COST (+7 more)

### Community 32 - "prisma.service.ts"
Cohesion: 0.13
Nodes (12): AlertProduct, computeAlerts(), LOW_STOCK, pick(), PRICE_WINDOW_DAYS, PriceAlert, StockAlert, StoreAlerts (+4 more)

### Community 33 - "comments.service.ts"
Cohesion: 0.22
Nodes (8): CommentsService, GraphComment, Injectable, GraphConversation, GraphMessage, syncInbox(), graphGet(), metaErrorMessage()

### Community 34 - "SendGuard"
Cohesion: 0.12
Nodes (13): CommentReplyEvent, IntegrationBridge, ReplyReadyEvent, SENDER_MAP, Injectable, OnEvent, COOL_DOWN_CODES, GuardSource (+5 more)

### Community 35 - "devDependencies"
Cohesion: 0.09
Nodes (23): devDependencies, jest, @nestjs/cli, @nestjs/testing, ts-jest, tsconfig-paths, @types/bcryptjs, @types/express (+15 more)

### Community 36 - "AdsService"
Cohesion: 0.06
Nodes (35): dayString(), lastDays(), LEAD, MESSAGE, Metrics, n(), pctChange(), pick() (+27 more)

### Community 37 - "db/package.json"
Cohesion: 0.09
Nodes (22): dependencies, @prisma/client, devDependencies, prisma, tsx, typescript, typescript, main (+14 more)

### Community 38 - "TrendyolController"
Cohesion: 0.22
Nodes (9): TrendyolController, Body, Controller, Delete, Get, Param, Patch, Query (+1 more)

### Community 39 - "karne/page.tsx"
Cohesion: 0.19
Nodes (15): Account, KarnePage(), AdvicePanel(), formatLabel, PostsTable(), Bars(), StatsGrid(), TILES (+7 more)

### Community 40 - "password-reset.service.ts"
Cohesion: 0.05
Nodes (40): AuthController, Body, Controller, Get, UseGuards, AuthModule, Module, AuthService (+32 more)

### Community 41 - "trendyol.qna.service.ts"
Cohesion: 0.18
Nodes (12): analyzeQuestions(), buildQnaPrompt(), hasPlaceholder(), QnaAnswer, QnaQuestion, QnaTheme, sanitizeQna(), answerQuestion() (+4 more)

### Community 42 - "AuthUser"
Cohesion: 0.27
Nodes (9): AdsController, Body, Controller, Delete, Get, Param, Query, UseGuards (+1 more)

### Community 43 - ".generateWithAI"
Cohesion: 0.40
Nodes (3): Delete, HttpCode, GenerateAutomationDto

### Community 44 - "WorkspaceService"
Cohesion: 0.14
Nodes (10): Body, Controller, Get, Patch, UseGuards, WorkspaceController, Module, WorkspaceModule (+2 more)

### Community 45 - "TrendyolExtraController"
Cohesion: 0.27
Nodes (8): ids(), TrendyolExtraController, Body, Controller, Get, Param, Patch, UseGuards

### Community 46 - "ig-report.service.ts"
Cohesion: 0.34
Nodes (11): byType(), engagementRate(), metric(), n(), PostRow, postType(), RawInsight, series() (+3 more)

### Community 47 - "(app)/layout.tsx"
Cohesion: 0.31
Nodes (5): AppLayout(), AppHeader(), navItems, Sidebar(), loginPath()

### Community 48 - "instagram.controller.ts"
Cohesion: 0.09
Nodes (22): DevOnlyGuard, Injectable, DEMO_EMAIL, DevConnectDto, SimulateCommentDto, SimulateDmDto, AvailableIgAccount, graphBase() (+14 more)

### Community 49 - "trendyol.service.ts"
Cohesion: 0.25
Nodes (10): ListingInput, ListingIssue, scoreListing(), good, stripHtml(), clampTitle(), draftListing(), ListingDraft (+2 more)

### Community 50 - "TEAMMATE.md — reklamci.ai paralel geliştirme kontratı"
Cohesion: 0.12
Nodes (16): ───────────────────────────────────────────────, AI AGENT + VIRALE MODÜLLERİ (sahibi: ai-agent-agent), ANALYTICS + GROWTH MODÜLLERİ (sahibi: analytics-growth-agent), AUTOMATIONS MODÜLÜ (sahibi: automations-agent), 🔑 DEV/MOCK MOD (kritik — test edilebilirlik için), INBOX + CONTACTS + BROADCASTS MODÜLLERİ (sahibi: inbox-crm-agent), INSTAGRAM MODÜLÜ (sahibi: instagram-agent) — FOUNDATION, Ortak importlar (kullan) (+8 more)

### Community 51 - "api/package.json"
Cohesion: 0.13
Nodes (14): jest, moduleFileExtensions, rootDir, testEnvironment, testRegex, transform, ts, name (+6 more)

### Community 52 - "CommentsController"
Cohesion: 0.29
Nodes (5): CommentsController, Controller, Get, Query, UseGuards

### Community 53 - "reklamci.ai — ürün yol haritası"
Cohesion: 0.13
Nodes (13): Geliştirme, Meta App Review notu, Portlar, reklamci.ai, Stack, Özellikler, Instagram, Instagram Karnesi (6 Ara 2026) (+5 more)

### Community 54 - "shopier.service.ts"
Cohesion: 0.15
Nodes (9): PaymentsModule, Module, Body, Req, CreditPackage, creditPackages(), ShopierResult, ShopierService (+1 more)

### Community 55 - "BroadcastsController"
Cohesion: 0.21
Nodes (8): BroadcastsController, Body, Controller, Get, Param, Patch, Query, UseGuards

### Community 56 - "InboxService"
Cohesion: 0.16
Nodes (10): InboxController, Body, Controller, Get, Param, Patch, Query, UseGuards (+2 more)

### Community 57 - "ShopierController"
Cohesion: 0.20
Nodes (7): ShopierController, Controller, Get, HttpCode, UseGuards, Header, UseInterceptors

### Community 58 - "Meta App Review — reklamci.ai (SerdarHub, app 995096406774629)"
Cohesion: 0.15
Nodes (12): ads_management, ads_read, Ekran kaydı senaryosu (tek ana kayıt, izin başına kesilecek), instagram_manage_comments, instagram_manage_insights, instagram_manage_messages, Marketing API Access Tier, Meta App Review — reklamci.ai (SerdarHub, app 995096406774629) (+4 more)

### Community 59 - "compilerOptions"
Cohesion: 0.15
Nodes (12): compilerOptions, declaration, esModuleInterop, module, moduleResolution, outDir, skipLibCheck, strict (+4 more)

### Community 60 - "CurrentUser"
Cohesion: 0.16
Nodes (12): CurrentUser, JwtAuthGuard, Injectable, isAdmin(), Body, ReplyDto, IsString, MinLength (+4 more)

### Community 61 - "trendyol.client.ts"
Cohesion: 0.27
Nodes (8): batchStatus(), call(), fetchAllProducts(), headers(), TrendyolApiError, TyOrder, TySalesSummary, TyVariant

### Community 62 - "FollowerImport.tsx"
Cohesion: 0.25
Nodes (12): cell(), FollowerContact, followerCsv(), readFollowerFiles(), record(), username(), FollowerImport(), download() (+4 more)

### Community 64 - "BroadcastsWorker"
Cohesion: 0.29
Nodes (3): BroadcastJobData, BroadcastsWorker, Injectable

### Community 65 - "e2e/package.json"
Cohesion: 0.22
Nodes (8): devDependencies, @playwright/test, name, private, scripts, test, version, @playwright/test

### Community 67 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, start, test, typecheck

### Community 68 - "nest-cli.json"
Cohesion: 0.33
Nodes (5): collection, compilerOptions, deleteOutDir, $schema, sourceRoot

### Community 70 - "reels_probe.mjs"
Cohesion: 0.33
Nodes (5): acc, cards, errs, list, su

### Community 71 - "screenshots.mjs"
Cohesion: 0.67
Nodes (5): jget(), jpost(), log(), main(), ok()

### Community 73 - "LoginPage"
Cohesion: 0.83
Nodes (4): LoginPage(), handleDemoLogin(), handleSubmit(), signIn()

### Community 77 - "virale_probe.mjs"
Cohesion: 0.50
Nodes (3): errs, su, ta

## Knowledge Gaps
- **443 isolated node(s):** `$schema`, `collection`, `sourceRoot`, `deleteOutDir`, `name` (+438 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **35 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Post` connect `Post` to `contacts.controller.ts`, `AutomationsService`, `GrowthService`, `ads.plan.ts`, `AiAgentService`, `IgReportService`, `ProspectController`, `MetaComplianceController`, `yorumlar/page.tsx`, `InstagramController`, `TrendyolController`, `password-reset.service.ts`, `AuthUser`, `.generateWithAI`, `TrendyolExtraController`, `instagram.controller.ts`, `BroadcastsController`, `InboxService`, `ShopierController`, `CurrentUser`?**
  _High betweenness centrality (0.299) - this node is a cross-community bridge._
- **Why does `AuthUser` connect `AuthUser` to `contacts.controller.ts`, `AutomationsService`, `GrowthService`, `ads.plan.ts`, `AiAgentService`, `IgReportService`, `Post`, `ProspectController`, `AnalyticsService`, `InstagramController`, `PrismaService`, `TrendyolController`, `password-reset.service.ts`, `.generateWithAI`, `WorkspaceService`, `TrendyolExtraController`, `instagram.controller.ts`, `CommentsController`, `BroadcastsController`, `InboxService`, `ShopierController`, `CurrentUser`, `.deleteContent`, `.listContent`?**
  _High betweenness centrality (0.137) - this node is a cross-community bridge._
- **Why does `CurrentUser` connect `CurrentUser` to `contacts.controller.ts`, `AutomationsService`, `GrowthService`, `ads.plan.ts`, `AiAgentService`, `IgReportService`, `Post`, `ProspectController`, `AnalyticsService`, `InstagramController`, `PrismaService`, `TrendyolController`, `password-reset.service.ts`, `AuthUser`, `.generateWithAI`, `WorkspaceService`, `TrendyolExtraController`, `instagram.controller.ts`, `CommentsController`, `BroadcastsController`, `InboxService`, `ShopierController`, `.deleteContent`, `.listContent`?**
  _High betweenness centrality (0.130) - this node is a cross-community bridge._
- **What connects `$schema`, `collection`, `sourceRoot` to the rest of the system?**
  _443 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `useAppStore` be split into smaller, more focused modules?**
  _Cohesion score 0.04991394148020654 - nodes in this community are weakly interconnected._
- **Should `BroadcastsService` be split into smaller, more focused modules?**
  _Cohesion score 0.0967741935483871 - nodes in this community are weakly interconnected._
- **Should `app/page.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.05568627450980392 - nodes in this community are weakly interconnected._