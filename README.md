# 轻食算记 — 安卓端健身饮食记录软件

一款面向安卓端、数据全本地保存的健身饮食记录小软件，支持 **拍照 AI 识图估重**、**自定义食物对象（按份数/克数切换）** 与 **精简/完整双模式营养追踪**。

## 核心功能

1. **双模式营养看板（顶部一键切换）**
   - **精简版**：聚焦热量、蛋白质、碳水化合物、脂肪、膳食纤维、钠。
   - **完整版**：额外追踪矿物质（钙、铁、钾、锌）与维生素（A、C、D、B1、B2）每日达标进度。
2. **科学的每日营养需求算法**
   - 基于 Mifflin-St Jeor 基础代谢公式 + 活动系数计算每日总消耗（TDEE），并结合减脂/维持/增肌目标和成年男女膳食参考摄入量（DRIs）生成目标，同时支持手动微调。
3. **拍照 AI 识别热量与重量**
   - 支持直接调用手机摄像头拍照或相册选图，接入 OpenAI 兼容视觉大模型接口（内置智谱 GLM-4V-Flash 免费档、通义千问、硅基流动、Gemini、OpenAI 预设）。
   - 识别结果支持按克数实时微调，并支持一键存为“自定义食物对象”。
4. **自定义食物对象（按数量或质量换算）**
   - 支持“按每 100 克”或“按每 1 份（个/勺/盒/碗）”建立标准营养档案。
   - 记餐时可随时切换按**份数**（如 `1.5 个`）或按**克数**（如 `150g`）计算并写入当日记录。

## 运行与安卓端使用

### 本地开发与测试
```bash
npm install
npm test
npm run dev
```

### 安卓手机使用方式
1. **PWA 直接安装到桌面**：手机浏览器访问构建/部署后的 HTTPS 地址（或局域网调试地址），点击浏览器菜单「添加到主屏幕」即可像原生 App 一样使用。
2. **云端免费自动打包 APK（无需安装 Android Studio）**：
   已内置 GitHub Actions 流水线配置文件 `.github/workflows/build-apk.yml`：
   1. 在 GitHub 新建一个仓库（公开或私有均可），将本项目上传/推送到 `main` 分支。
   2. 打开 GitHub 仓库顶部的 **Actions** 页面，等待 **Build Android APK** 运行完成（约 2~3 分钟）。
   3. 点击该次运行记录底部的 **Artifacts -> fitbite-diet-tracker-apk**，下载解压即可得到 `app-debug.apk`，传到安卓手机直接安装。
3. **本地打包标准 Android APK（需 Android Studio）**：
   ```bash
   npm run build
   npx cap add android
   npx cap sync android
   npx cap open android
   ```
   在 Android Studio 中点击 `Build -> Build APK(s)` 即可生成安装包。
