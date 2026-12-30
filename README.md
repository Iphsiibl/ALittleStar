# ALittleStar · 四季星空

**[打开四季星空 · Launch the planetarium ↗](https://iphsiibl.github.io/ALittleStar/)**　手机和电脑都能用，无需登录或安装。

同一晚，在北京和悉尼能看到哪些星星？点右上角的地点，在世界地图上换个位置。拖动天空、滚轮或双指缩放，点一颗亮星看看它的故事，或按播放键看四季轮转。

Explore the night sky from anywhere on Earth. Drag to look around, scroll or pinch to zoom, then tap a star or planet. Play through the seasons or check the Moon’s phase. The interface is in Chinese.

[![北京夏夜的星空、上弦月和湖面倒影 · Open the interactive sky map](.github/lakeside.png)](https://iphsiibl.github.io/ALittleStar/)

[查看十轮更新和每轮建议](UPDATES.md)

## 看月亮和行星

点左上角的 **太阳系**，可以查看月球和水星、金星、火星、木星、土星、天王星、海王星。选中地平线以上的目标，点“在星空中定位”。总览还会列出地平线下的天体，方便提前安排时间。

- **月相日历** 支持按日翻看，也能跳转到指定的主月相。月球亮面方向随太阳和视角改变。地貌、行星纹理和土星环为示意图，未模拟月食、月球天平动或真实地表变化。
- **观测时段** 列出当日升起、上中天和落下的时刻。高度曲线从当天正午跨到次日正午，拖动可选时。推荐时刻按 15 分钟采样，满足太阳低于 −6°、目标高度至少 5°，在其中选目标最高的时刻。几何高度并不保证肉眼能看见目标。
- **湖畔风景** 是原创插画。用山形按钮切换风景，星图仍按观测点计算。海岸、山林、小动物和季节动画不表示当地真实景物和天气。若山林遮挡低空目标，可用寻星列表定位或关闭风景。
- **沉浸观星** 隐藏界面和连线，支持拖动、滚轮和双指缩放。按 I 切换，按 Esc 或轻点天空退出。移动鼠标可以重新显示暂停风景的按钮，也可以按空格。系统设置为减少动态效果时，湖面和动物保持静止。

## 离线预览

下载并解压完整项目，用浏览器打开 [index.html](index.html) 即可。星表、银河背景和地图都保存在本地，无需安装依赖或启动服务器。

1. 点击地球按钮，在地图上点选城市或任意经纬度。
2. 拖动天空环顾四周，用滚轮或双指缩放。鼠标悬停在亮星上查看名称，点击或轻触打开介绍卡。也可以点“寻星”从地平线上方的精选天体中挑选，点准星恢复推荐视角。
3. 选择季节或播放四季轮转。试着在北京和悉尼分别朝北看，比较北极星的位置和可见性。

默认从北京当年 7 月 21 日的 21:00 开始，点顶部日期可切换到此时此刻。时间采用**地方平太阳时**，按经度每向东 15° 加一小时换算。例如东经 120° 的 21:00 对应 13:00 UTC。它与当地法定时间可能有差异，不计夏令时。点选地图默认保持地方平太阳时，也可以勾选“保持全球同一时刻”对比不同地点。南半球的季节与北半球相反。播放时每步前进一天，钟点保持不变。

## 本地测试

安装 Node.js 后，在项目根目录运行以下命令，验证恒星时、地平坐标、太阳位置及跨日时间换算。

```sh
node tests/astronomy.test.cjs
node tests/projection.test.cjs
node tests/ephemeris.test.cjs
node tests/planner.test.cjs
```

### 浏览器性能对比

可选测试需要 Python 和 Playwright。网站本身仍然可以直接打开。

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/performance.py --frames 90
```

脚本在 1280 × 720 的无头 Chromium 中依次测试悬停、拖动、滚轮缩放、切换季节、播放和静置。可用 `--root` 指向另一份项目目录，在相同机器和浏览器中比较两个版本。用 `--dpr 2` 测试高分屏。

- `rafHz` 表示动画帧回调频率，`frameP95ms` 表示第 95 百分位的回调间隔。它们会受浏览器和系统负载影响。四季播放仍按整天推进，播放时的回调频率不等于日期更新频率。
- `timings` 中每项依次是调用次数、平均耗时和第 95 百分位耗时，单位为毫秒。主线程计时包含嵌套调用，不要相加。后台生成高清银河的时间不计入输入处理时间。
- 交互时优先保持星点位置和选取精度。银河预览按设备速度调整，拖动结束后重绘完整岸线和倒影，高清银河就绪后只应用与当前视角匹配的结果。

## 发布到 GitHub Pages

1. 将完整项目推送到 GitHub 仓库的 `main` 分支，确保 `index.html` 位于仓库根目录。
2. 打开仓库的 **Settings → Pages**，在 **Build and deployment** 中将 **Source** 设为 **Deploy from a branch**。
3. 选择 `main` 和 `/ (root)`，点击 **Save**。部署成功后，打开 Pages 设置页显示的网址。后续推送到该分支会自动更新网站。

详见 [GitHub Pages 发布源设置](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)。

## 精度与数据来源

星图用于识星和比较季节变化。4,103 条恒星记录中有 58 颗可交互的代表星，另有仙女座星系 M31、月球和七颗行星。画面在三维单位球面上旋转相机，通过球极投影绘制。星点亮度、大小、色彩和银河背景为屏幕显示做了调整。恒星计算包含岁差，以 UTC 近似 UT1，忽略章动和恒星自行。白天仍显示星位并给出提示，画面未模拟云层、光污染、大气折射或真实地形遮挡。世界地图使用简化海岸线，部分小岛和海湾可能看不见。

- **太阳系**使用 Don Cross 的 [Astronomy Engine 2.1.19](https://www.npmjs.com/package/astronomy-engine/v/2.1.19) 浏览器版，MIT 许可保留在 [vendor/astronomy.js](vendor/astronomy.js)。在海拔 0 米处求月球和七颗行星的站心视位置，包含月球视差。以天体中心的几何高度判断升落。月相名称依据地心日月黄经差，亮面比例取地心照明率，天体图标便于辨识，大小经过放大。

- **恒星**采用 Hoffleit 与 Warren 的《耶鲁亮星表》第五版，选取 V 星等不大于 5.8 的条目。参见 [JSON 数据](https://github.com/aduboisforge/Bright-Star-Catalog-JSON)、[NASA HEASARC BSC5P 说明](https://heasarc.gsfc.nasa.gov/W3Browse/star-catalog/bsc5p.html)及香港太空馆[亮星中英对照表](https://hk.space.museum/sc/web/spm/resources/teachers-corner/constellations-and-myths/glossary-of-bright-stars.html)。仙女座星系位置和星等来自 [CDS SIMBAD 的 M31 条目](https://simbad.cfa.harvard.edu/simbad/sim-basic?Ident=M31)。
- **银河背景**采用 NASA’s Goddard Space Flight Center / Scientific Visualization Studio 的 [Deep Star Maps 2020（#4851）](https://science.nasa.gov/svs/deep-star-maps-2020/)，原图为 `milkyway_2020_4k_print.jpg`。可视化制作 Ernie Wright（USRA），技术支持 Laurence Schuler、Ian Jones（ADNET Systems, Inc.），Gaia DR2 数据署名 Gaia team/ESA。
- **海岸线**取自 [Natural Earth 4.1.0](https://www.naturalearthdata.com/about/terms-of-use/) 的 1:110,000,000 陆地数据，使用 [world-atlas 2.0.2](https://github.com/topojson/world-atlas) 的 TopoJSON 版本。许可声明见 [data/coast.js](data/coast.js)。
- **天文计算**参考美国海军天文台的[恒星时](https://aa.usno.navy.mil/faq/GAST)、[地平坐标](https://aa.usno.navy.mil/faq/alt_az)和[太阳位置近似算法](https://aa.usno.navy.mil/faq/sun_approx)，以及 [IAU 1976 岁差模型](https://github.com/liberfa/erfa/blob/master/src/prec76.c)。
