# @deepseek-ai/dsh-client-ui-aqua

[English](README.md) | 中文

Aqua 是一层高自由度的玻璃质感主题，套在 DeepSeek Harness 网页端。顶栏、侧边栏、输入框、统计行、轨迹视图都成了磨砂玻璃片,你还可以添加视频和图片作为背景。关掉开关就回到原生界面，不改 DSH 任何一行源码。

> **关于本仓库（继任维护）**
>
> 本仓库（原名 `Jihao2048/DSH-Transparent-UI-Plugin`）是 [WYH66666666/DSH-Transparent-UI-Plugin](https://github.com/WYH66666666/DSH-Transparent-UI-Plugin) 项目的**继任版本**，接手持续维护。
>
> 原项目按旧版 DeepSeek Harness 的 API 编写。Harness 升级到 `0.2.2` 后，插件依赖的 `@deepseek-ai/dsh-client-runtime` 包已不存在、若干图标改名，导致插件**完全无法加载**（web 启动直接报 `import failed`）。原有布局改写也与新版的窗口标题栏、侧边栏几何冲突，即使修好加载，收起按钮与聊天区仍会错位。
>
> 因此本仓库不是在原代码上打补丁，而是**按当前 API 重写**主题层与样式层，并在此基础上继续演进。具体修复见 [CHANGELOG](CHANGELOG.md) 的 v1.4.0 一节。
>
> 后续的 Harness 版本适配、问题修复与新功能都在本仓库进行。

![](assets/1.png)

![](assets/2.png)

## 特性

- **双模式**：**云母效果**把布局改成悬浮玻璃卡片（模糊度、磨砂度可调）；**兼容模式**保持原版排版一字不动，只把材质换成通用玻璃，其他插件的界面也会自动玻璃化
- **背景自由**：流体板（颜色可调）或自定义壁纸（铺满页面、比例不变，可单独调模糊度/磨砂度）；浅色壁纸配浅色模式、深色壁纸配深色模式观感更佳
- **背景亮度**：自动跟随深浅模式——深色模式 0–50 压暗、浅色模式 50–100 提亮，50 原样
- **粒子鲸鱼**：deepseek.com/harness 同款粒子鱼（官网粒子引擎移植），显示在聊天区域正中央（不含侧边栏），深色模式白粒子、浅色模式灰粒子，设置里可开关
- **Harness 光泽铭牌**：深色模式下侧边栏铭牌换成官网同款「Harness」药丸（135° 渐变描边 + 柔光），浅色模式保持原版铭牌
- **边缘渐变模糊**：页面顶部/底部各 5px 渐变模糊带，悬浮在聊天内容上层，内容滚到边缘渐入模糊；浅色微泛白、深色微泛黑
- 一键开关：关闭即完全还原原生界面，所有效果随插件卸载一并消失

## 安装

### 方式一：npm 一键安装（推荐）

```sh
dsh plugin --profile web add dsh-client-ui-aqua
```

从 npm 安装最新版，自动注册为 profile 插件层（`dsh.bundle` 补丁），所有平台通用。刷新 Web 界面即可。

### 方式二：GitHub 安装器（备用）

不需要 npm、不需要 git（自动退回 zip 下载）。

**Windows（一条命令）：**

```powershell
powershell -ExecutionPolicy Bypass -Command "Invoke-WebRequest 'https://github.com/Jihao2048/DSH-Aqua-Glass/raw/main/install.ps1' -OutFile install.ps1; .\install.ps1"
```

默认安装**最新发布版**。脚本会把插件链接进 profile 的 `node_modules`，并在 `cordis.patch.yml` 里登记 `ui-aqua`（幂等，重复跑不会重复登记）。

指定版本或跟随开发分支：

```powershell
.\install.ps1 -Version 'v1.1.0'   # 指定某个发布版
.\install.ps1 -Version 'main'     # 开发分支
```

**macOS / Linux（手动，三步）：**

```sh
git clone --depth 1 --branch v1.1.0 https://github.com/Jihao2048/DSH-Aqua-Glass.git
ln -s "$PWD/DSH" "$DSH_HOME/profiles/node_modules/@deepseek-ai/dsh-client-ui-aqua"
```

然后往 `$DSH_HOME/profiles/web/cordis.patch.yml` 追加：

```yaml
- insert:
    - id: ui-aqua
      name: '@deepseek-ai/dsh-client-ui-aqua'
```

## 使用

刷新 Web 界面。Aqua **默认开启**；总开关在 **设置 → 插件 → 玻璃主题**（形状与其他插件卡片一致），其余全部调节在 **设置 → 通用设置 → 外观** 的正下方（无独立标题）：模式、模糊度/磨砂度（云母模式）、流体颜色、背景亮度、背景（流体/壁纸）、壁纸设置，以及粒子鲸鱼开关。总开关关闭时，外观下方的整块调节自动隐藏。

## 项目状态

持续维护中。当前适配 **DeepSeek Harness 0.2.2**。

Harness 版本更新后若出现加载失败或布局错位，请开 issue 并附上 `%APPDATA%\@deepseek-ai\dsh-desktop\logs\` 下最新的 `crash-*-web-boot.log`，里面包含完整的加载错误信息。

已知取舍：

- **鼠标辉光 / 悬停下压**已移除。这两个效果需要改写交互与变换，会与新版框架的固定定位外壳冲突（侧边栏收起按钮、窗口标题栏）。
- **侧边栏不使用背景模糊**，改用更实的半透明填充。`backdrop-filter` 会让侧边栏成为固定定位按钮的包含块，导致展开按钮脱离窗口标题栏。
- **气泡与行内代码不使用背景模糊**，改用半透明填充。长对话中每个气泡、每段行内代码都会成为独立合成层，模糊会显著拖慢渲染。
- **代码的字体保持框架默认等宽**，不跟随界面字体。中文等宽字体在代码场景下观感较差。

## 反馈与贡献

**请开 issue，不要提 pull request。**

Issue 里请说明：

- **问题**：看到了什么、期望是什么。界面问题请附截图
- **版本**：DSH 版本、插件版本
- **思路或建议**：你觉得原因在哪、打算怎么改

不接收 pull request，是因为这个仓库要在真实 Harness 环境里验证每一处改动——尤其是布局和材质，只有跑起来才能确认没把外壳几何改坏。直接合并未经该环境验证的改动风险太高。所以请把问题描述和解决思路写清楚，维护者验证后自行实现。

如果 Harness 版本更新导致插件加载失败，请同时附上 `%APPDATA%\@deepseek-ai\dsh-desktop\logs\` 下最新的 `crash-*-web-boot.log`，里面是完整的加载错误堆栈。

