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
  covers?: ProjectCoverTile[]
  images?: ProjectImageItem[]
}

export const OWNER_NAME = 'June'
export const CONTACT_EMAIL = 'wbsszaaa@gmail.com'

export const RESUME_PROFILE = {
  name: 'June',
  role: 'UI/UX Designer & Engineer',
  handle: '@wdfau',
  website: 'wdfuare.com',
  education: '浙江理工大学 · 视觉传达设计（中美合作） · 本科',
  tools: 'Figma · Blender',
  techStack: 'React / TypeScript · Three.js · CSS Motion',
  summary:
    '热爱 Vibe Coding 与前沿探索的 UI/UX 设计师与工程师，擅长根据产品诉求自由切换设计风格，借助 AI 快速打通从构想到可运行原型的完整流程。',
  highlights: [
    {
      label: '教育背景',
      value: '浙江理工大学 · 视觉传达设计（中美合作） · 本科',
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
  src: './images/portrait.png',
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
  '我热爱 Vibe Coding，对新技术与未知领域有着极强的探索欲。平时喜欢用 AI 快速搭建能真实交互的原型，把脑海里的想法直接变成可触摸的产品。我不想把自己局限在单一角色里——正朝着从产品定义、视觉交互到代码落地的「超级个体」进发，享受一个人打通全流程的创造快感。'

export const ABOUT_DECORATIONS: DecorationItem[] = [
  {
    name: 'moon',
    src: './images/moon.png',
    delay: 0.1,
    x: -80,
    mouseX: 34,
    mouseY: 26,
    mouseRotate: 8,
    scrollX: 28,
    scrollY: -76,
    scrollRotate: 18,
    floatDuration: 6.2,
    floatDelay: -1.1,
    sheenAngle: 122,
    sheenTint: 'rgba(130, 224, 255, 0.58)',
  },
  {
    name: 'object',
    src: './images/object.png',
    delay: 0.25,
    x: -80,
    mouseX: -28,
    mouseY: 32,
    mouseRotate: -10,
    scrollX: -22,
    scrollY: -108,
    scrollRotate: -20,
    floatDuration: 7.0,
    floatDelay: -3.4,
    sheenAngle: 138,
    sheenTint: 'rgba(244, 170, 255, 0.56)',
  },
  {
    name: 'lego',
    src: './images/lego.png',
    delay: 0.15,
    x: 80,
    mouseX: -36,
    mouseY: -24,
    mouseRotate: -9,
    scrollX: -30,
    scrollY: 68,
    scrollRotate: -16,
    floatDuration: 6.6,
    floatDelay: -2.2,
    sheenAngle: 112,
    sheenTint: 'rgba(218, 165, 255, 0.58)',
  },
  {
    name: 'group',
    src: './images/group.png',
    delay: 0.3,
    x: 80,
    mouseX: 42,
    mouseY: -34,
    mouseRotate: 11,
    scrollX: 34,
    scrollY: -96,
    scrollRotate: 15,
    floatDuration: 5.8,
    floatDelay: -4.1,
    sheenAngle: 128,
    sheenTint: 'rgba(162, 232, 255, 0.6)',
  },
]

export const MARQUEE_ROWS: string[][] = [
  [
    'Space Voyage',
    'Codenest',
    'Vex Ventures',
    'Stellar AI II',
    'Asme',
    'Transform Data',
    'Vitara',
    'Terra',
    'Skyelite',
    'Aethera',
    'Designpro',
  ],
  [
    'Stellar AI',
    'Xportfolio',
    'Orbit Web3',
    'Nexora',
    'EVR Ventures',
    'Planet Orbit',
    'New Era',
    'Wealth',
    'Luminex',
    'Celestial Renewal',
  ],
]

export const CAPABILITIES: CapabilityItem[] = [
  {
    number: '01',
    name: '界面与交互设计',
    subtitle: 'UI / UX Design',
    description:
      '不拘泥于固定视觉套路，擅长根据产品定位、使用场景与客户诉求自由切换设计风格——无论是克制高效的工具感还是富有张力的创意表达，始终确保设计与体验真正为产品和客户服务。',
  },
  {
    number: '02',
    name: '动效与微交互表达',
    subtitle: 'Motion & Micro-Interactions',
    description:
      '注重转场节奏、缓动曲线与细腻的视觉反馈，结合现代 CSS 滚动动效、视差光影与 3D 视觉元素「让界面动起来」，在克制与表现力之间建立独特记忆点。',
  },
  {
    number: '03',
    name: 'AI 辅助原型与 Vibe Coding',
    subtitle: 'AI Prototyping & Vibe Coding',
    description:
      '不止步于静态画板，热爱用 Vibe Coding 与 AI 工具快速搭建可真实交互的 Web 与应用原型，在可运行的真实环境里即时验证交互手感、动效节奏与产品可行性。',
  },
  {
    number: '04',
    name: '设计系统与工程落地',
    subtitle: 'Design Systems & Engineering',
    description:
      '兼具设计师的审美直觉与工程师的实现思维，注重组件规范、多端响应式、无障碍细节与前端还原度，能够独立推进从设计稿到上线成品的完整工程交付。',
  },
  {
    number: '05',
    name: '未知探索与跨界学习',
    subtitle: 'Curiosity & Frontier Exploration',
    description:
      '对新技术、新工具与未知领域保持持续好奇，习惯在不确定中快速拆解、试错并构建认知；不给自己设限，乐于跨出单一学科边界，把前沿灵感转化为可落地的作品与解决方案。',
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
    demoUrl: 'https://wdfuare.com/quota/#demo',
    demoLabel: '体验在线 Demo',
    covers: [
      {
        src: './images/quota-v2-cover.png',
        alt: 'Quota Board V2 终稿主封面 — 电光蓝视觉、应用图标、三层信息层级与 MacBook Pro',
        width: 1920,
        height: 1080,
        slideIndex: 0,
      },
      {
        src: './images/quota-v2-solution.png',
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
        slideIndex: 3,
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
        src: './images/quota-v2-outcome.png',
        alt: 'Quota Board V2 项目复盘与下一步计划 — AI 协作方法沉淀与多端路线图',
        caption: '项目复盘与下一步计划 · 沉淀可复用的 AI 协作方法与多端演进路线',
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
