# 奶娃小屋 · 网页版（发给微信好友直接玩）— v2

> **已发布（GitHub Pages）：<https://1491722429.github.io/naiwa-web/>** （也可直接发 `/preview/`）
> 源码仓库：<https://github.com/1491722429/naiwa-web>

最新体验修复：网页版已去掉顶部假 21:24 / 5G 状态栏与假胶囊；树上移；帽子页支持 80%–400% 缩放/平移/双指捏合；排成字输入时不再被输入法弹起引起的 resize 重载关掉。

> 这版补了根目录 `index.html`：打开站点根地址也会自动跳到 `/preview/`，并且带 `netlify.toml`（publish = "."）。
> 如果网站根地址之前显示 Netlify 的 "Page not found"，先试 `你的域名/preview/`；想根地址直接能开，就用这一版。

## 方式一：GitHub → Netlify（推荐长期）

1. GitHub 新建一个**公开仓库**（例如 `naiwa-web`）。
2. 把本文件夹里的**所有内容**（`index.html`、`preview/`、`assets/`、`utils/`、`package-hat/`、`netlify.toml`、`README.md`）放到**仓库根目录**并 push。
   - 注意：不要只传 `naiwa-web.zip` 或 `naiwa-christmas.zip`！Netlify 从 GitHub 部署**不会自动解压 zip**。
   - 正确结构：仓库根目录直接能看到 `preview/index.html`、`assets/`、`index.html`。
3. Netlify → Add new site → Import an existing project → 选这个仓库；Build command 留空；Publish directory 填 `.`（或留空，由 `netlify.toml` 指定）。
4. 部署完成后打开 `https://你的站点.netlify.app/`（根）或 `/preview/`，都应该能进首页。

## 方式二：Netlify Drop（最快）

把 `naiwa-web-v2.zip` 直接拖到 Netlify Drop；完成后打开 `https://随机名.netlify.app/`（会自动跳 `/preview/`）。

## 入口

- `/` → 自动跳 `/preview/`
- `/preview/` 首页
- `/preview/tree.html` 圣诞树 · `/preview/hat.html` 戴帽子 · `/preview/text.html` 排成字
- `/preview/game.html` 奶娃 2048 · `/preview/hat-rain.html` 帽子雨

## 404 自查

若仍 Page not found：
1. Netlify 后台 → 你的站点 → **Deploys** → 点最新一次部署 → 看是否 `Published`。
2. 点进这次部署的 **File browser / Preview**，看根目录有没有 `preview` 文件夹和 `index.html`。
3. 没有 → 部署来源里没有这些文件（常见：仓库里只有 zip、或只推了 `naiwa-christmas` 小程序源码没带 `preview/`、或 Publish directory 填错）。按“方式一”把本文件夹内容推到仓库根目录即可。
4. 有 `preview/` 但根仍 404 → 直接访问 `/preview/`；要根地址能开就换这一版（带根 `index.html`）。

## 说明

- 这是**网页 H5**：微信里点链接直接玩；不需要审核。不是微信小程序，不能直接存相册、不能用小程序分享卡片。
- 微信内置浏览器里，声音要用户先点一下页面/喇叭；保存图片靠浏览器下载/长按截图。
- 要完整的「保存到相册 / 存头像 / 分享卡片」，还是用 `naiwa-christmas` 工程走小程序（自己的 AppID，见主 README）。
- 版权提醒：网上「冰冰冰」采样、用户给的 2 张图和 BGM 公开商用前请确认授权。
