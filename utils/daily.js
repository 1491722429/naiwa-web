// 今日圣诞盲盒：按日期固定抽一顶幸运帽 + 一只奶娃 + 一条运势；同一天结果一样，第二天换新。
const FORTUNES = [
  { yi: '摸鱼', ji: '早起' },
  { yi: '喝热奶茶', ji: '和笨蛋讲道理' },
  { yi: '被夸可爱', ji: '熬夜刷手机' },
  { yi: '收礼物', ji: '乱立 flag' },
  { yi: '大胆许愿', ji: '偷偷 emo' },
  { yi: '请人吃糖', ji: '一个人硬扛' },
  { yi: '抱抱重要的人', ji: '已读不回' },
  { yi: '吃顿好的', ji: '省那几块钱' },
  { yi: '笑出声', ji: '复盘尴尬事' },
  { yi: '早睡一小时', ji: '刷到停不下来' },
  { yi: '从头来过', ji: '翻旧账' },
  { yi: '夸夸自己', ji: '跟别人比较' },
  { yi: '去看雪', ji: '在风里抖' },
  { yi: '给朋友发祝福', ji: '等别人先开口' },
  { yi: '尝一口甜的', ji: '空着肚子生气' },
  { yi: '慢慢来', ji: '把日程排满' }
];

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function pad(n) { return n < 10 ? '0' + n : '' + n; }
function dayKey(date) {
  const d = date || new Date();
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}
function pick(key, hats, photos) {
  if (!hats || !hats.length || !photos || !photos.length) return null;
  const hi = hash(key + '|hat') % hats.length;
  const pi = hash(key + '|photo') % photos.length;
  const fi = hash(key + '|fortune') % FORTUNES.length;
  const hat = hats[hi], photo = photos[pi], fort = FORTUNES[fi];
  return {
    hatId: typeof hat === 'string' ? hat : hat.id,
    hatName: typeof hat === 'string' ? '' : hat.name,
    photoId: typeof photo === 'string' ? photo : photo.id,
    photoName: typeof photo === 'string' ? '' : photo.name,
    yi: fort.yi,
    ji: fort.ji
  };
}

module.exports = { FORTUNES, hash, dayKey, pick };
