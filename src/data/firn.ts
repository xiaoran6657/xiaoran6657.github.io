import manifest from '../../public/media/firn/manifest.json';

export const firnPath = 'projects/firn/';
export const firnRepo = 'https://github.com/xiaoran6657/Firn';
export const firnMedia = (name: string) => {
  const asset = manifest.files.find(entry => entry.path === 'media/firn/' + name);
  if (!asset) throw new Error('Missing Firn media: ' + name);
  return { ...asset, src: '/' + asset.path };
};
export const firnDemo = firnMedia('showcase.mp4');
export const firnTitle = { zh: 'Firn · 粒雪计划', en: 'Firn' };
export const firnSummary = {
  zh: '一个 Unreal Engine 雪景实验。观察屋顶和地面的积雪差异，走过雪面留下脚印，再用局部热源让雪融化并露出底材。',
  en: 'An Unreal Engine snow experiment. Compare accumulation on the roof and ground, leave footprints in the snow, and melt it with a local heat source to expose the surface beneath.',
};

export const firnScenes = [
  {
    id: 'snowfall',
    title: { zh: '从落雪到积雪', en: 'From snowfall to snow cover' },
    copy: {
      zh: '三张图使用同一机位和曝光，分别切换无雪、覆雪和落雪预设。观察屋顶、坡面和檐下。Niagara 绘制空中的雪花，CPU 按接收区计算沉积与遮挡。R4 人工试玩中，屋顶同一格的雪深从 61.27 mm 增至 95.26 mm。',
      en: 'The same camera and exposure show three presets: bare, covered and falling snow. Compare the roof, ramp and area under the eaves. Niagara draws the falling flakes, and the CPU computes deposition and shelter per receiving surface. In the R4 playthrough, depth in one roof cell rose from 61.27 mm to 95.26 mm.',
    },
    figures: [
      { file: 'snow-bare.png', label: { zh: '无雪预设', en: 'Bare preset' }, alt: { zh: '灰盒屋顶、坡面和地面露出各自底材', en: 'Exposed roof, ramp and ground materials in the greybox' } },
      { file: 'snow-covered.png', label: { zh: '覆雪预设', en: 'Covered preset' }, alt: { zh: '屋顶与坡面覆白，檐下仍能看到地面底材', en: 'White cover on the roof and ramp, with ground material still visible beneath the eaves' } },
      { file: 'snow-falling.png', label: { zh: '落雪预设', en: 'Falling preset' }, alt: { zh: '灰盒屋顶和坡面上方可见飘落雪片', en: 'Snowflakes above the greybox roof and ramp' } },
    ],
  },
  {
    id: 'footprints',
    title: { zh: '脚印怎样改变雪面', en: 'How footsteps reshape the surface' },
    copy: {
      zh: '玩家触地时，受影响格点的雪层变薄，质量保持，密度随之升高。近景用世界位置偏移（WPO）形成可见凹陷，远景用法线与材质保留痕迹。R4 普通窗口试玩记录了 20 次触地压实。下图是包内对照，保留了测试环境的 Lumen 告警。',
      en: 'On contact, affected cells become shallower and denser while retaining their snow mass. World position offset (WPO) forms visible depressions up close. Normals and material shading carry the detail farther away. The R4 playthrough logged 20 compaction contacts. These in-package comparison frames retain the Lumen warning from the test environment.',
    },
    figures: [
      { file: 'wpo-off.png', label: { zh: '关闭近景 WPO', en: 'Near WPO off' }, alt: { zh: '低机位雪径保留足迹的着色，雪面轮廓较平', en: 'Low view of shaded prints with a flatter surface profile' } },
      { file: 'wpo-on.png', label: { zh: '开启近景 WPO', en: 'Near WPO on' }, alt: { zh: '低机位可见足迹凹陷的斜面与阴影', en: 'Low view showing the sloped edges and shadows of the footprint depressions' } },
    ],
  },
  {
    id: 'melting',
    title: { zh: '原地融尽，再积一层雪', en: 'Melt away and accumulate again' },
    copy: {
      zh: '这组图来自 M4 Guard R2 的人工试玩，三次读数均取自同一轮的 TrailFlat [9, 5]。局部热流先消耗雪的冷含量，再驱动融化与出流。雪深降到零时露出底材，关热后原格重新积雪，累计出流保持 1 kg/m²。R4 的再积雪覆盖来自同包自动回归。',
      en: 'These three M4 Guard R2 playthrough captures follow TrailFlat [9, 5] in one run. Local heat first uses up the snow’s cold content, then drives melting and outflow. At zero depth the substrate is exposed. After heat is turned off, fresh snow accumulates in the same cell and cumulative outflow stays at 1 kg/m². R4 covers reaccumulation through an automated in-package check.',
    },
    figures: [
      { file: 'melt-compacted.jpg', label: { zh: '压实后 · 5 mm', en: 'Compacted · 5 mm' }, alt: { zh: '局部热源演示雪面存在压痕，面板查询目标格', en: 'An imprint in the snow and the query panel for the target cell' } },
      { file: 'melt-bare.jpg', label: { zh: '融尽 · 0 mm', en: 'Melted through · 0 mm' }, alt: { zh: '局部热源下的同一格露出原底材', en: 'The same cell exposes its underlying material after local heating' } },
      { file: 'melt-new-snow.jpg', label: { zh: '重新积雪 · 15.90 mm', en: 'Fresh snow · 15.90 mm' }, alt: { zh: '关热后，同一格重新覆雪', en: 'Fresh snow covers the same cell after the heat is turned off' } },
    ],
  },
];
