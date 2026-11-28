# 救命，我被征兵了 · 网页文字游戏 Demo 切片

战锤 40k 题材的分支剧情文字游戏 Demo。纯前端，零依赖，零构建：打开 `index.html` 就能玩。

> 这是「开篇 + 三条主线」的剧情切片，三条线都以「未完待续」结束，正片尚未开始。

## 目录结构

```
web/
├─ index.html            入口页
├─ .nojekyll             让 GitHub Pages 跳过 Jekyll 处理
├─ css/
│  └─ style.css          全部界面样式（尺寸单位 = 舞台高度的 1%）
├─ js/
│  ├─ story.js           剧本数据 —— 改剧情只改这个文件
│  └─ engine.js          演出引擎（背景/立绘/震动/黑屏/打字机/选项/输入）
└─ assets/
   ├─ ui/                叙事框 xs.png、对话框 dh.png、标题
   ├─ figure/            立绘 ep1/ep2/ep3（帝皇表情差分）、u1/nl1/da1
   └─ background/        三张场景背景
```

## 立即运行

- 本地：双击 `index.html`
- 线上：见下面的 GitHub Pages 部署

## 部署到 GitHub Pages

### 方式 A：命令行（推荐）

```bash
# 在本文件夹内
git init
git add .
git commit -m "feat: 文字游戏 demo 切片"
git branch -M main
git remote add origin https://github.com/<你的用户名>/<仓库名>.git
git push -u origin main
```

然后在仓库 **Settings → Pages** 里：
- Source 选 **Deploy from a branch**
- Branch 选 **main**，目录选 **/ (root)**
- 保存，等 1~2 分钟，访问 `https://<用户名>.github.io/<仓库名>/`

> 因为这个文件夹的内容就是站点根目录，所以目录要选 `/ (root)`。
> 如果你把 `web` 整个目录推上去（仓库根下有个 `web/`），那就要用 `/docs` 方案不行，改为访问 `https://<用户名>.github.io/<仓库名>/web/`。

### 方式 B：网页上传

1. 新建仓库 → **Add file → Upload files**
2. 把本文件夹里的**所有内容**（不是文件夹本身）拖进去
3. Commit
4. 同样去 Settings → Pages 开启

> `.nojekyll` 是空文件，网页上传界面建不了空文件，可以先在别处建好再一起拖进去，或者用命令行 `type nul > .nojekyll`（Windows）/ `touch .nojekyll`（macOS、Linux）创建。

## 改剧情

只改 `js/story.js`。它是纯数据，格式：

```js
scenes: {
  "prologue": [
    { black: "off", fade: 0 },        // 指令
    { click: 1 },                      // 等待点击
    { nar: "一片漆黑" },               // 叙事框
    { dlg: "+传讯内容+" },             // 对话框（+…+ 是金色）
    { choices: [ { text: "选项", do: [ … ] } ] },
    { goto: "main1" }
  ]
}
```

完整指令表见项目仓库的 `docs/003-剧本指令规范.md`。

## 换美术资源

保持文件名不变，直接覆盖 `assets/` 下的同名文件即可，不用改代码。

**注意**：如果新立绘的画布尺寸或人物在画布中的位置变了，需要改 `css/style.css` 里 `.sprite.figure` 的两个值：

```css
.sprite.figure{
  --fig-h: 241%;      /* = 100 / 人物占画布高度的比例 */
  top: -45.8%;        /* = -人物顶端位置 × --fig-h */
}
```

当前值是按「人物占画布高度 41.5%、顶端在 19.0%」算的。

## 调试

地址栏加参数可以直接冻结在某一拍：

```
index.html?at=main1:9            停在第 main1 场景第 9 条指令
index.html?at=prologue:20&nofade=1   同时关掉所有过渡动画
```

## 体积说明

当前 8.85 MB，其中两张 5824×3264 的背景占 5.5 MB。如果在意首屏加载，可以压到 2048 宽（JPEG q85），总量能降到 2 MB 左右，画质在 1080p 下基本看不出差别。

## 兼容性

现代 Chrome / Edge / Firefox / Safari。16:9 舞台等比缩放到任意窗口，竖屏会上下留黑边。
