// 圣诞树可选奶蛙图片：经典三帧转台（睁眼）或单张暖色图片。
// 图片都在主包 assets/ 里，树场景用 config.base + src 载入。
const TREE_STYLES = [
  { id: 'classic', name: '经典睁眼', thumb: '/assets/frog-8.png', frame: 'classic' },
  { id: 'hug', name: '抱臂奶娃', thumb: '/assets/frog-7.png', frame: 7 },
  { id: 'santa', name: '圣诞装', thumb: '/assets/home/santa-tree.png', src: 'home/santa-tree.png' },
  { id: 'p14', name: '雀跃照片', thumb: '/assets/covers/p14.jpg', src: 'covers/p14.jpg' },
  { id: 'p16', name: '双V照片', thumb: '/assets/covers/p16.jpg', src: 'covers/p16.jpg' },
  { id: 'p05', name: '叉腰照片', thumb: '/assets/covers/p05.jpg', src: 'covers/p05.jpg' }
];
// 2048 每格随机奶蛙：避开背对镜头 / 没眼睛的 0、1 号帧，保留笑脸与圣诞装。
const GAME_FACES = [
  '/assets/frog-2.png', '/assets/frog-3.png', '/assets/frog-4.png', '/assets/frog-5.png',
  '/assets/frog-6.png', '/assets/frog-7.png', '/assets/frog-8.png', '/assets/home/santa.png'
];

module.exports = { TREE_STYLES, GAME_FACES };
