export interface NavLinkItem {
  label: string
  href?: string
  action?: 'contact'
}

export interface DecorationItem {
  name: 'moon' | 'object' | 'lego' | 'group'
  src: string
  delay: number
  x: number
  /** Horizontal mouse parallax depth in px (signed for stereo depth direction) */
  mouseX: number
  /** Vertical mouse parallax depth in px */
  mouseY: number
  /** Subtle mouse-driven 2D tilt in deg */
  mouseRotate: number
  /** Scroll parallax X travel across the pinned About stage in px */
  scrollX: number
  /** Scroll parallax Y travel across the pinned About stage in px */
  scrollY: number
  /** Scroll rotation across the pinned About stage in deg */
  scrollRotate: number
  /** Ambient float animation duration in seconds */
  floatDuration: number
  /** Ambient float negative delay in seconds */
  floatDelay: number
  /** Base diagonal sheen angle in deg */
  sheenAngle: number
  /** Specular tint color for chromatic glass reflection */
  sheenTint: string
  /** Optical depth-of-field tier in the pinned About stage */
  depthPlane: 'far' | 'mid' | 'near' | 'front'
  /** Z-axis scale at entry of About scroll timeline */
  scrollScaleFrom: number
  /** Z-axis scale at exit of About scroll timeline */
  scrollScaleTo: number
  /** Chromatic rear-edge glass extrusion offset in px */
  extrudePx: number
  /** Opposite-side soft ambient cast shadow travel in px */
  shadowPx: number
  /** Dichroic rear-refraction tint matching the 3D glass sculpture */
  rimTint: string
}

export interface MarqueeLabItem {
  id: string
  labNumber: string
  title: string
  variant: string
  styleTag: string
  summary: string
  poster: string
  video?: string
  labUrl: string
}

export interface CapabilityItem {
  number: string
  name: string
  subtitle: string
  description: string
}

export interface ProjectImageItem {
  src: string
  alt: string
  caption: string
  width: number
  height: number
}

export interface ProjectCoverTile {
  src: string
  /** Mobile-optimized 960w WebP thumbnail (desktop & lightbox always use original full-res assets) */
  mobileSrc?: string
  alt: string
  width: number
  height: number
  /** Target slide index to open in the project lightbox gallery */
  slideIndex: number
  /** Optional CSS object-position for balanced card thumbnail cropping */
  objectPosition?: string
}

export interface ProjectItem {
  number: string
  title: string
  category: string
  year: string
  summary: string
  status: 'empty' | 'active' | 'coming-soon'
  demoUrl?: string
  demoLabel?: string
  readerUrl?: string
  pdfUrl?: string
  covers?: ProjectCoverTile[]
  images?: ProjectImageItem[]
}

export const OWNER_NAME = 'June'
export const CONTACT_EMAIL = 'wbsszaaa@gmail.com'
export const CONTACT_PHONE = '13957925234'
export const CONTACT_PHONE_NOTE = '微信同号'

export const RESUME_PROFILE = {
  fullName: '王骋瑞',
  name: 'June',
  role: 'UI/UX Designer & Engineer',
  handle: '@wdfau',
  website: 'wdfuare.com',
  phone: CONTACT_PHONE,
  phoneNote: CONTACT_PHONE_NOTE,
  cohort: '预计 2028 年毕业',
  education: '浙江理工大学 · 视觉传达设计（中美合作） · 本科 · 预计 2028 年毕业',
  tools: 'Figma · Blender',
  techStack: 'React / TypeScript · Three.js · CSS Motion',
  summary:
    '不局限在单一角色的 UI/UX 设计师与工程师，擅长根据产品诉求自由切换设计风格，并借助 AI 快速打通从产品定义、视觉交互到可运行原型的完整流程。',
  highlights: [
    {
      label: '教育背景',
      value: '浙江理工大学 · 视觉传达设计（中美合作） · 本科 · 预计 2028 年毕业',
      half: false,
    },
    {
      label: '求职 / 合作方向',
      value: 'UI/UX 设计 · 交互设计 · Design Engineer',
      half: false,
    },
    {
      label: '核心工具',
      value: 'Figma · Blender',
      half: true,
    },
    {
      label: '核心技术',
      value: 'React / TypeScript · Three.js · CSS Motion',
      half: true,
    },
  ],
  selectedWorks: [
    {
      slotLabel: '项目一',
      title: '',
    },
    {
      slotLabel: '项目二',
      title: 'Quota Board',
    },
  ],
} as const

export const HERO_PORTRAIT = {
  src: './images/portrait.webp?v=6',
  alt: "June's UI/UX Designer & Engineer 3D portrait",
  width: 793,
  height: 922,
} as const

export const NAV_LINKS: NavLinkItem[] = [
  { label: 'About', href: '#about' },
  { label: 'Capabilities', href: '#capabilities' },
  { label: 'Projects', href: '#projects' },
  { label: 'Contact', action: 'contact' },
]

export const ABOUT_TEXT =
  '我不想把自己局限在单一角色里——正朝着从产品定义、视觉交互到代码落地的「超级个体」进发。我对新技术与未知领域有着极强的探索欲，平时喜欢用 AI 快速搭建能真实交互的原型，把脑海里的想法直接变成可触摸的产品，享受一个人打通全流程的创造快感。'

export const ABOUT_DECORATIONS: DecorationItem[] = [
  {
    name: 'moon',
    src: './images/moon.png',
    delay: 0.1,
    x: -80,
    mouseX: 28,
    mouseY: 22,
    mouseRotate: 6,
    scrollX: 28,
    scrollY: -76,
    scrollRotate: 15,
    floatDuration: 6.2,
    floatDelay: -1.1,
    sheenAngle: 122,
    sheenTint: 'rgba(130, 224, 255, 0.58)',
    depthPlane: 'mid',
    scrollScaleFrom: 0.94,
    scrollScaleTo: 1.03,
    extrudePx: 5.5,
    shadowPx: 18,
    rimTint: 'rgba(64, 185, 255, 0.54)',
  },
  {
    name: 'object',
    src: './images/object.png',
    delay: 0.25,
    x: -80,
    mouseX: -18,
    mouseY: 20,
    mouseRotate: -5,
    scrollX: -18,
    scrollY: -84,
    scrollRotate: -14,
    floatDuration: 7.4,
    floatDelay: -3.4,
    sheenAngle: 138,
    sheenTint: 'rgba(244, 170, 255, 0.52)',
    depthPlane: 'far',
    scrollScaleFrom: 0.98,
    scrollScaleTo: 0.89,
    extrudePx: 4,
    shadowPx: 14,
    rimTint: 'rgba(218, 92, 255, 0.48)',
  },
  {
    name: 'lego',
    src: './images/lego.png',
    delay: 0.15,
    x: 80,
    mouseX: -38,
    mouseY: -28,
    mouseRotate: -7,
    scrollX: -32,
    scrollY: 74,
    scrollRotate: -14,
    floatDuration: 6.4,
    floatDelay: -2.2,
    sheenAngle: 112,
    sheenTint: 'rgba(218, 165, 255, 0.6)',
    depthPlane: 'near',
    scrollScaleFrom: 0.93,
    scrollScaleTo: 1.09,
    extrudePx: 7.5,
    shadowPx: 22,
    rimTint: 'rgba(232, 92, 214, 0.54)',
  },
  {
    name: 'group',
    src: './images/group.png',
    delay: 0.3,
    x: 80,
    mouseX: 48,
    mouseY: -38,
    mouseRotate: 8,
    scrollX: 40,
    scrollY: -108,
    scrollRotate: 14,
    floatDuration: 5.6,
    floatDelay: -4.1,
    sheenAngle: 128,
    sheenTint: 'rgba(162, 232, 255, 0.64)',
    depthPlane: 'front',
    scrollScaleFrom: 0.91,
    scrollScaleTo: 1.14,
    extrudePx: 9.5,
    shadowPx: 26,
    rimTint: 'rgba(116, 228, 255, 0.58)',
  },
]

export const MARQUEE_LAB_ROWS: MarqueeLabItem[][] = [
  [
    {
      id: 'lab-03-a',
      labNumber: '03',
      title: 'AGORA',
      variant: 'DAY · Fluid Shader',
      styleTag: 'WebGL Fluid Grid',
      summary: '瑞士 12 列网格 × Three.js 流体胶片噪点着色器登录入口（支持 DAY / NIGHT 主题切换与交互表单校验）',
      poster: './marquee/lab-03-a.webp',
      video: './marquee/lab-03-a.mp4',
      labUrl: './lab/03/index.html',
    },
    {
      id: 'lab-01-a',
      labNumber: '01',
      title: 'Solar System',
      variant: 'Light · Swiss Orbital',
      styleTag: 'Swiss Editorial 3D',
      summary: '2027 历元真实行星排布的 3D 太阳系轨道力学模拟，支持点击天体聚焦与公转速控',
      poster: './marquee/lab-01-a.webp',
      video: './marquee/lab-01-a.mp4',
      labUrl: './lab/01/index.html',
    },
    {
      id: 'lab-04-b',
      labNumber: '04',
      title: 'Noise Watch',
      variant: 'Dark · Acoustic Aura',
      styleTag: 'Organic Petal Shader',
      summary: '4 层嵌套 Three.js 有机花瓣声学监测仪，支持实时麦克风 FFT 分析与深浅色平滑切换',
      poster: './marquee/lab-04-b.webp',
      video: './marquee/lab-04-b.mp4',
      labUrl: './lab/04/index.html',
    },
    {
      id: 'lab-07-a',
      labNumber: '07',
      title: 'The Pet Archive',
      variant: 'Editorial Triptych',
      styleTag: 'Tri-Color Editorial',
      summary: '米白、青柠、雾蓝三联动物摄影档案，支持物种筛选、饲养员手记与收藏夹管理',
      poster: './marquee/lab-07-a.webp',
      labUrl: './lab/07/index.html',
    },
    {
      id: 'lab-02-a',
      labNumber: '02',
      title: 'ENGINE / 2026',
      variant: '3D Studio Cutaway',
      styleTag: 'CAD Isometric 3D',
      summary: '纯程序化建模的四冲程发动机等轴测剖切，支持 1C/I4/V6/Boxer 切换、手搓曲轴与合成声浪',
      poster: './marquee/lab-02-a.webp',
      video: './marquee/lab-02-a.mp4',
      labUrl: './lab/02/index.html',
    },
    {
      id: 'lab-01-b',
      labNumber: '01',
      title: 'Solar System',
      variant: 'Dark · Saturn Inspect',
      styleTag: 'Swiss Editorial 3D',
      summary: '暗色轨道空间模式与土星环细节聚焦档案抽屉',
      poster: './marquee/lab-01-b.webp',
      video: './marquee/lab-01-b.mp4',
      labUrl: './lab/01/index.html',
    },
    {
      id: 'lab-06-a',
      labNumber: '06',
      title: 'HEPHAESTUS',
      variant: 'Foundry Spec Sheet',
      styleTag: 'Engineering Blueprint',
      summary: '暖灰工程图纸与黑橙字标的 Agent 系统首页，内置可交互铁砧分解工作台与蓝图导出',
      poster: './marquee/lab-06-a.webp',
      labUrl: './lab/06/index.html',
    },
  ],
  [
    {
      id: 'lab-05-a',
      labNumber: '05',
      title: 'PHOS / INDEX',
      variant: 'Obsidian Ridge',
      styleTag: 'Archival Photography',
      summary: '暖纸色摄影地点坐标与光线窗口分析索引，支持多地点切换与器材搭配指南',
      poster: './marquee/lab-05-a.webp',
      labUrl: './lab/05/index.html',
    },
    {
      id: 'lab-03-b',
      labNumber: '03',
      title: 'AGORA',
      variant: 'NIGHT · Obsidian Ember',
      styleTag: 'WebGL Fluid Grid',
      summary: '曜石暗烬夜间模式 WebGL 流体着色器与极简网格登录体验',
      poster: './marquee/lab-03-b.webp',
      video: './marquee/lab-03-b.mp4',
      labUrl: './lab/03/index.html',
    },
    {
      id: 'lab-02-b',
      labNumber: '02',
      title: 'ENGINE / 2026',
      variant: 'V6 Exploded Blueprint',
      styleTag: 'CAD Isometric 3D',
      summary: '60° V6 双缸排布 + LITE 建筑线稿蓝图模式与运行态 38% 爆炸拆解视图',
      poster: './marquee/lab-02-b.webp',
      video: './marquee/lab-02-b.mp4',
      labUrl: './lab/02/index.html',
    },
    {
      id: 'lab-04-a',
      labNumber: '04',
      title: 'Noise Watch',
      variant: 'Light · Petal Aura',
      styleTag: 'Organic Petal Shader',
      summary: '纯白通透光晕模式的实时声源分类监控与动态 3D 有机花瓣',
      poster: './marquee/lab-04-a.webp',
      video: './marquee/lab-04-a.mp4',
      labUrl: './lab/04/index.html',
    },
    {
      id: 'lab-06-b',
      labNumber: '06',
      title: 'HEPHAESTUS',
      variant: 'Anvil Workbench',
      styleTag: 'Engineering Blueprint',
      summary: '可一键切换装配/爆炸状态的等轴测铁砧工程图与 Agent 项目配置工作台',
      poster: './marquee/lab-06-b.webp',
      labUrl: './lab/06/index.html',
    },
    {
      id: 'lab-05-b',
      labNumber: '05',
      title: 'PHOS / INDEX',
      variant: 'Harbor District IV',
      styleTag: 'Archival Photography',
      summary: '工业粗野主义机位坐标切换与大画幅光影条件分析视图',
      poster: './marquee/lab-05-b.webp',
      labUrl: './lab/05/index.html',
    },
    {
      id: 'lab-07-b',
      labNumber: '07',
      title: 'The Pet Archive',
      variant: 'Companion Registry',
      styleTag: 'Tri-Color Editorial',
      summary: '衬线编辑排版风格的动物领养档案检索列表与收藏状态管理',
      poster: './marquee/lab-07-b.webp',
      labUrl: './lab/07/index.html',
    },
  ],
]

export const CAPABILITIES: CapabilityItem[] = [
  {
    number: '01',
    name: '交互设计与表达',
    subtitle: 'Interaction & Expression',
    description:
      '根据产品语境自由切换视觉与交互语言，兼顾清晰的信息层级、细腻的微交互反馈与克制的动效节奏，让设计与体验真正服务于产品。',
  },
  {
    number: '02',
    name: '技术栈与工程实现',
    subtitle: 'Tech Stack & Engineering',
    description:
      '融合设计工具（Figma / Blender）与现代前端及实时 3D 技术栈（React / TypeScript / Three.js / CSS Motion），注重组件规范、多端适配与高还原度的独立交付。',
  },
  {
    number: '03',
    name: '原型 Demo 制作',
    subtitle: 'Interactive Prototyping',
    description:
      '不止步于静态画板，借助 AI 与代码快速搭建可真实交互的 Web 与桌面原型，在可运行的真实环境中即时验证交互手感与产品可行性。',
  },
]

export const PROJECTS: ProjectItem[] = [
  {
    number: '01',
    title: 'Project 01',
    category: 'Case 01 · Reserved',
    year: '2026',
    summary: '第一个代表作展示位已预留，随时替换真实案例封面与详情内容。',
    status: 'empty',
  },
  {
    number: '02',
    title: 'Quota Board',
    category: 'Desktop Tool · UI/UX',
    year: '2026',
    summary:
      '为同时使用多个 AI 订阅的用户打造的轻量桌面额度入口（macOS 菜单栏 & Windows 系统托盘），围绕「查额度、切账号、开项目」三层界面设计，平时退到余光里，需要时一眼看懂。',
    status: 'active',
    demoUrl: './quota/index.html',
    demoLabel: '查看发布页',
    readerUrl: './projects/quota-board/index.html',
    pdfUrl: './projects/quota-board/Quota-Board.pdf',
    covers: [
      {
        src: './images/quota-v2-cover.png',
        mobileSrc: './images/quota-v2-cover-960w.webp',
        alt: 'Quota Board V2 终稿主封面 — 电光蓝视觉、应用图标、三层信息层级与 MacBook Pro',
        width: 1920,
        height: 1080,
        slideIndex: 0,
      },
      {
        src: './images/quota-v2-solution.png',
        mobileSrc: './images/quota-v2-solution-960w.webp',
        alt: 'Quota Board 核心解决方式 — 集成主流平台、双击切换账号、拖动共享会话亮色界面展示',
        width: 1920,
        height: 1080,
        slideIndex: 2,
        objectPosition: 'center 88%',
      },
      {
        src: './images/quota-after.webp',
        alt: 'Quota Board macOS 菜单栏毛玻璃面板改版实景图',
        width: 1415,
        height: 632,
        slideIndex: 4,
      },
    ],
    images: [
      {
        src: './images/quota-v2-cover.png',
        alt: 'Quota Board V2 终稿主封面 — 电光蓝视觉、应用图标、三层信息层级与 MacBook Pro',
        caption: '主视觉封面 · 为多账号、多平台 AI 使用提供一个轻量桌面入口',
        width: 1920,
        height: 1080,
      },
      {
        src: './images/quota-v2-pain.png',
        alt: 'Quota Board V2 发现的问题与用户痛点页 — 查额度、换账号、换平台三大打断时刻',
        caption: '发现的问题与用户痛点 · 查额度、换账号、换平台三大高频打断场景',
        width: 1920,
        height: 1080,
      },
      {
        src: './images/quota-v2-solution.png',
        alt: 'Quota Board V2 我们的解决方式页 — 集成主流平台、双击切换账号、拖动共享会话',
        caption: '我们的解决方式 · 集成主流平台、双击切换账号、拖动共享会话',
        width: 1920,
        height: 1080,
      },
      {
        src: './images/quota-v2-challenges.webp',
        alt: '问题与解决方案章节扉页',
        caption: '问题与解决方案',
        width: 1920,
        height: 1080,
      },
      {
        src: './images/quota-v2-entry.png',
        alt: 'Quota Board V2 Challenge 01 — 从桌面常驻悬浮球改用系统菜单栏 / 托盘',
        caption: 'Challenge 01 · 入口设计迭代：从遮挡内容的桌面悬浮球收敛至菜单栏 / 托盘',
        width: 1920,
        height: 1080,
      },
      {
        src: './images/quota-v2-architecture.png',
        alt: 'Quota Board V2 Challenge 02 — 总览、账号详情、设置三层界面结构',
        caption: 'Challenge 02 · 框架设计：遵循安静技术，按查看频次拆分为总览 / 账号详情 / 设置三层',
        width: 1920,
        height: 1080,
      },
      {
        src: './images/quota-v2-race.png',
        alt: 'Quota Board V2 Challenge 03-1 — 异步竞态防护与写入前二次校验账号有效性',
        caption: 'Challenge 03 · 工程边界攻坚：异步竞态防护与写入前二次校验',
        width: 1920,
        height: 1080,
      },
      {
        src: './images/quota-v2-cache.webp',
        alt: '缓存一致性设计，保留上次有效的额度和采集时间',
        caption: 'Challenge 03-2 · 缓存一致性',
        width: 1920,
        height: 1080,
      },
      {
        src: './images/quota-v2-lifecycle.webp',
        alt: '应用生命周期设计，区分收起面板、后台刷新与退出',
        caption: 'Challenge 03-3 · 应用生命周期',
        width: 1920,
        height: 1080,
      },
      {
        src: './images/quota-v2-outcome.png',
        alt: 'Quota Board V2 项目复盘与下一步计划 — AI 协作方法沉淀与多端路线图',
        caption: '项目复盘与下一步计划 · 沉淀可复用的 AI 协作方法与多端演进路线',
        width: 1920,
        height: 1080,
      },
      {
        src: './images/quota-v2-vibe.webp',
        alt: '关于 Vibe Coding 的章节扉页',
        caption: '关于 Vibe Coding',
        width: 1920,
        height: 1080,
      },
      {
        src: './images/quota-v2-changes.webp',
        alt: 'Vibe Coding 观察：我看到的变化',
        caption: '我看到的变化',
        width: 1920,
        height: 1080,
      },
      {
        src: './images/quota-v2-understanding.webp',
        alt: 'Vibe Coding 观察：我如何理解它',
        caption: '我如何理解它',
        width: 1920,
        height: 1080,
      },
      {
        src: './images/quota-v2-positioning.png',
        alt: 'Quota Board V2 关于 Vibe Coding — 设计开发者（Design Engineering）定位与专业价值',
        caption: '关于 Vibe Coding · 设计开发者（Design Engineering）的定位与交付闭环',
        width: 1920,
        height: 1080,
      },
      {
        src: './images/quota-v2-action.webp',
        alt: 'Vibe Coding 实践计划：我会如何行动',
        caption: '我会如何行动',
        width: 1920,
        height: 1080,
      },
      {
        src: './images/quota-v2-closing.png',
        alt: 'Quota Board V2 封底致谢页 — All usage, at a glimpse. Merci',
        caption: '封底致谢 · All usage, at a glimpse. — Merci（感谢观看）',
        width: 1920,
        height: 1080,
      },
    ],
  },
  {
    number: '03',
    title: 'Coming Soon',
    category: 'Case 03 · Upcoming',
    year: '2027',
    summary: 'New interactive case study in progress — stay tuned.',
    status: 'coming-soon',
  },
]
