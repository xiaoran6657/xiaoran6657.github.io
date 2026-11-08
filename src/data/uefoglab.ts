import results from './uefoglab-results.json';
export const uefoglab = {
  results,
  dynamic: {
    commit: "9cffcfaab575903e5e472d29de3b260b8508d284",
    guide: "https://github.com/xiaoran6657/UEFogLab/blob/9cffcfaab575903e5e472d29de3b260b8508d284/docs/DYNAMIC-SHOWCASE.md",
    published: true,
  },
  source: {
    repository: 'https://github.com/xiaoran6657/UEFogLab',
    tag: 'https://github.com/xiaoran6657/UEFogLab/tree/v0.1.0-preview.1',
    version: 'v0.1.0-preview.1',
    commit: 'e805a290fa8bc2ed94c64d85bfa02db31e256abc',
    quickstart: 'https://github.com/xiaoran6657/UEFogLab/blob/v0.1.0-preview.1/docs/QUICKSTART.md',
    license: 'https://github.com/xiaoran6657/UEFogLab/blob/v0.1.0-preview.1/LICENSE',
    notice: 'https://github.com/xiaoran6657/UEFogLab/blob/v0.1.0-preview.1/NOTICE.md',
  },
  summary: {
    zh: 'UE 局部雾与深度引导重建。在 MEIZU21 的固定薄遮挡场景中，局部补算恢复了画质，雾通道比同包全分辨率少用 58.5% 的时间。高覆盖率复测测到了成本反转。',
    en: 'Local fog and depth-guided reconstruction in UE. In a fixed MEIZU21 thin-occluder test, local reintegration restored quality and reduced fog GPU time by 58.5% versus full resolution in the same APK. A higher-coverage follow-up found where the advantage reversed.',
  },
  subtitle: { zh: '局部雾积分与深度引导重建', en: 'Local fog integration & depth-guided reconstruction' },
  status: { zh: 'MIT · 固定夹具实验', en: 'MIT · Fixed-fixture study' },
};
