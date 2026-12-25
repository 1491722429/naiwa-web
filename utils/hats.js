// 13 顶帽子的像素卡通贴纸（暖色、低饱和、深棕描边、像素放大 6 倍，最近邻缩放）。
// PNG 已经裁到内容边界；ax/ay 是“帽子戴在头上的锚点”在图片里的比例位置。
// factor 决定帽子显示宽度 = 奶娃头部宽度 × factor；aspect = 图片高 / 宽。
module.exports = [
  { id: 'santa', name: '经典圣诞帽', src: '/package-hat/assets/hats/santa.png', factor: 1.14, ax: 0.473, ay: 0.925, aspect: 0.964 },
  { id: 'santapom', name: '毛球歪帽', src: '/package-hat/assets/hats/santapom.png', factor: 1.20, ax: 0.564, ay: 0.915, aspect: 0.855 },
  { id: 'earflap', name: '雷锋帽', src: '/package-hat/assets/hats/earflap.png', factor: 1.26, ax: 0.491, ay: 0.654, aspect: 0.945 },
  { id: 'knit', name: '条纹毛线帽', src: '/package-hat/assets/hats/knit.png', factor: 1.00, ax: 0.469, ay: 0.930, aspect: 1.163 },
  { id: 'tree', name: '圣诞树帽', src: '/package-hat/assets/hats/tree.png', factor: 1.06, ax: 0.487, ay: 0.982, aspect: 1.436 },
  { id: 'antlers', name: '麋鹿角', src: '/package-hat/assets/hats/antlers.png', factor: 1.16, ax: 0.489, ay: 0.950, aspect: 0.889 },
  { id: 'crown', name: '小皇冠', src: '/package-hat/assets/hats/crown.png', factor: 1.08, ax: 0.490, ay: 0.900, aspect: 0.816 },
  { id: 'gift', name: '礼物盒', src: '/package-hat/assets/hats/gift.png', factor: 1.06, ax: 0.487, ay: 0.979, aspect: 1.205 },
  { id: 'halo', name: '天使光环', src: '/package-hat/assets/hats/halo.png', factor: 1.36, ax: 0.491, ay: 0.927, aspect: 0.745 },
  { id: 'party', name: '派对帽', src: '/package-hat/assets/hats/party.png', factor: 0.90, ax: 0.490, ay: 0.983, aspect: 1.157 },
  { id: 'snowman', name: '雪人帽', src: '/package-hat/assets/hats/snowman.png', factor: 1.27, ax: 0.500, ay: 0.932, aspect: 0.983 },
  { id: 'green', name: '绿帽子', src: '/package-hat/assets/hats/green.png', factor: 1.13, ax: 0.488, ay: 0.930, aspect: 1.326 },
  { id: 'hidden', name: '隐藏款·星星帽', src: '/package-hat/assets/hats/hidden.png', factor: 1.14, ax: 0.464, ay: 0.944, aspect: 0.964, hidden: true }
];
