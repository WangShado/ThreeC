# Cloudflare Pages 部署说明

本项目适合部署为 Cloudflare Pages 静态站点。当前站点的实际发布目录为：

`dashboard/`

也就是说，Cloudflare Pages 最终要发布的内容就是这个文件夹里的：

- `index.html`
- `style.css`
- `main.js`
- `map_data.json`
- `dashboard_extra.json`

## 推荐部署方式

推荐使用：

**GitHub + Cloudflare Pages Git Integration**

这样后续你在本地修改项目后，只需要：

```powershell
git add .
git commit -m "update dashboard"
git push
```

Cloudflare Pages 就会自动重新部署，线上网址自动更新。

## 一、首次部署步骤

### 1. 本地初始化 Git 仓库

在项目根目录 `D:\学科竞赛\三创赛` 下执行：

```powershell
git init
git branch -M main
git add .
git commit -m "init cloudflare pages project"
```

### 2. 创建 GitHub 仓库并推送

在 GitHub 新建一个仓库，例如：

`sanchuang-dashboard`

然后把本地仓库推送上去：

```powershell
git remote add origin <你的 GitHub 仓库地址>
git push -u origin main
```

### 3. 在 Cloudflare Pages 连接 GitHub 仓库

进入 Cloudflare Dashboard：

`Workers & Pages -> Create application -> Pages -> Import an existing Git repository`

选择刚才的 GitHub 仓库。

### 4. 配置构建参数

由于你的项目是纯静态站点，不需要框架构建，按下面填写：

- Production branch: `main`
- Build command: `exit 0`
- Build output directory: `dashboard`
- Root directory: 留空

说明：

1. Cloudflare Pages 官方对无框架静态站点的建议是使用 `exit 0` 作为 Build command。
2. 你的发布目录不是仓库根目录，而是 `dashboard`，所以输出目录必须填 `dashboard`。

## 二、以后如何同步本地和云端

以后每次你在本地修改完项目，只需要在项目根目录执行：

```powershell
git add .
git commit -m "update dashboard"
git push
```

Cloudflare Pages 会自动：

1. 拉取最新 GitHub 代码
2. 重新部署 `dashboard/`
3. 更新线上网址

## 三、你应该改哪里

如果你以后只是更新面板，一般只需要改：

- `dashboard/index.html`
- `dashboard/style.css`
- `dashboard/main.js`
- `dashboard/map_data.json`
- `dashboard/dashboard_extra.json`

如果你更新论文或原始数据文件，也可以一起提交到仓库，但 Cloudflare 实际发布的仍然只是 `dashboard/` 目录。

## 四、可选的第二种方式

如果你不想先走 GitHub，也可以直接用 Wrangler 上传：

```powershell
npx wrangler pages project create
npx wrangler pages deploy dashboard
```

但这不适合你“本地和云端长期同步”的需求，因为长期维护还是 Git 集成最稳。

## 五、当前环境中的限制

当前这台环境里没有可用的 `git` 命令，因此我无法直接替你完成：

1. Git 仓库初始化
2. 推送到 GitHub
3. 连接 Cloudflare Pages 的真实远端部署

只要你本机装好 Git，并且能登录 GitHub / Cloudflare，这份配置就可以直接用。

## 六、当前项目对应的 Cloudflare Pages 配置

本项目根目录已经补充了：

- `.gitignore`
- `wrangler.toml`

其中 `wrangler.toml` 里已经把 Pages 输出目录设成：

```toml
pages_build_output_dir = "./dashboard"
```

这样后续如果你想用 Wrangler 方式部署，也能直接复用。

## 七、推荐你下一步这样做

1. 安装 Git
2. 登录 GitHub
3. 按本说明把项目推到 GitHub
4. 在 Cloudflare Pages 里选 Git Integration
5. 配置：
   - Build command: `exit 0`
   - Build output directory: `dashboard`

完成后你就会拿到一个 `*.pages.dev` 网址，可以在任何有网环境直接打开。

## 参考文档

- Cloudflare Pages Getting Started:
  https://developers.cloudflare.com/pages/get-started/
- Cloudflare Pages Git integration:
  https://developers.cloudflare.com/pages/get-started/git-integration/
- Cloudflare Pages Static HTML:
  https://developers.cloudflare.com/pages/framework-guides/deploy-anything/

