# 顾天春的学术主页

静态个人学术主页，中英文切换、浅色/深色模式、手机适配。无构建依赖，可直接部署到 GitHub Pages。

视觉结构参考 [Han Wang 的主页](https://hwang620.github.io/) 与 [Minimal Light](https://github.com/yaoyao-liu/minimal-light)，HTML、CSS 和 JavaScript 独立编写。

## 本地预览

在本目录运行：

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

打开 http://127.0.0.1:8765 。直接打开 `index.html` 也能浏览正文；主题偏好能否保存取决于浏览器对本地文件的限制。

## 本地界面检查

视觉层级、双语交互和验收场景见 [DESIGN.md](DESIGN.md)。使用已有 Python Playwright 开发环境时，可从仓库根目录运行以下检查。首次使用时，在独立虚拟环境中运行 `python -m pip install playwright` 和 `python -m playwright install chromium` 即可。部署和普通预览无需这些工具。

```sh
python tests/check_ui.py
# 已安装相应浏览器时，可指定多个引擎
python tests/check_ui.py chromium webkit firefox
```

脚本直接打开本地文件，模拟剪贴板成功与失败，检查中英文、深浅色、触控区域、展开面板、阅读位置和无脚本键盘操作。不会改写系统剪贴板。语言切换保留当前阅读区域，自动复制失败时会选中文字并提示手动复制。

## 修改内容

- `index.html`：简介、论文、动态和教育经历。英文为默认正文，`data-zh` 为中文译文，`data-aria-zh` 为中文辅助标签。带 `data-zh` 的元素只放纯文本，链接等子元素应单独标记，避免切换语言时丢失结构。
- 页面头部包含 canonical、Open Graph、Twitter 卡片与 JSON-LD。修改身份、论文或域名时同步核对结构化数据和链接。分享封面为 `assets/share.png`（1200 × 630），使用主页头像、中英文姓名和研究方向。
- `assets/style.css`：配色、字体、布局、移动端与打印样式。
- `assets/main.js`：中英文切换、主题偏好、邮箱、BibTeX 与摘要的一键复制。English / 中文在页面顶部的固定工具栏中并列显示，滚动及短窗口中仍可见，当前语言通过高亮和 `aria-pressed` 标识；每次打开或刷新页面默认英文，语言选择仅对本次页面访问有效，主题偏好仍保存在本地。
- `assets/analytics.js`：生产域名限制与 Vercount 计数脚本加载。
- `favicon.ico`、`assets/favicon-32.png`：浏览器标签图标，均由同一张绿色头像生成；ICO 内含 16、32、48 像素版本。`assets/apple-touch-icon.png` 为 180 像素的 Apple 收藏/主屏幕图标。替换头像时同步重新生成，HTML 图标 URL 的版本参数用于更新缓存。
- `assets/avatar.jpg`：用户指定的绿色卡通头像，直接复制自本机原图，页面以圆形展示。替换此文件即可更新头像。
- 公开邮箱为 `tianchungu2001@gmail.com`，左键点击直接复制到剪贴板并原地显示“已复制邮箱 / Copied”提示，同时保留 `mailto:` 作为右键“复制电子邮件地址”及无 JavaScript 时的兜底。

本页根据现有资料填写。oneFCM 引用采用正式 `CITATION.cff` 中的 DOI、卷号和文章编号，2027 为出版年份；ISPA 仅标记已录用，未添加未经核实的 DOI、全文链接、检索状态或性能数字。教育经历中硕士毕业时间明确标为预计。头像与公开邮箱按用户指定添加；左侧外部链接依次为 [Google Scholar](https://scholar.google.com/citations?user=HU23IyMAAAAJ)、GitHub 和 ORCID，采用图标按钮，通过 `title` 提供悬停名称，并以 `aria-label` 保留无障碍名称。简历尚未提供，页面不生成占位链接。发布前可按公开展示需求调整内容。

## 导航与论文

- 导航按个人简介、研究方向、学术论文、近期动态、教育经历排列。简介概括身份与学术背景，独立的 `#research` 板块分块介绍并行与异构计算、可扩展聚类算法，末尾列出技术关键词。手机端头像和身份信息左右排列，短窗口下侧栏可随正文滚动。
- 桌面导航的选中背景随当前章节移动。跳转后，目标标题下的分隔线短暂加深。新增论文时保留 `details > .panel-clip > .paper-panel` 结构，让面板按内容高度开合。开启减少动态效果、禁用脚本或浏览器不支持 `::details-content` 时，面板直接展开和收起。
- [oneFCM](https://tianchungu.github.io/#onefcm) 与 [Joint PIOC](https://tianchungu.github.io/#joint-pioc) 有独立锚点，动态直接链接对应论文。两篇论文的 BibTeX 和双语摘要共用 `<details name="publication-panel">` 分组，整个论文区一次最多展开一项，再次点击即可收起。新增论文也使用同一组名。原生展开不依赖 JavaScript，脚本提供一键复制和旧浏览器互斥兼容。
- oneFCM [项目记录](https://github.com/TianchunGu/oneFCM#citation)中在线发表日期为 2026-11-21，卷年为 2027。摘要中的加速比仅适用于论文中模糊指数为 2、对比复现基线的平均单次迭代时间。ISPA [项目引用](https://github.com/TianchunGu/Joint-PIOC#citation)使用 `@misc` 标注已录用，正式书目信息确认后再更新。
- 验证导航时覆盖 390 × 844 手机视口和 1440 × 1080 以上桌面视口。检查同篇及跨论文切换时旧面板是否收起、复制内容是否正确，并核对语言切换、论文锚点和展开后的导航高亮，尤其是多个锚点都只能滚动到页面底部的情况。

## 主题切换动效

- 图标采用 [Theme Toggles / Within](https://toggles.dev/toggles/within) 的 SVG 与 CSS 变换参数，原作者 Alfie Jones，MIT 许可见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。本站保留原本的目标主题图标语义（浅色显示月亮 / Dark，深色显示太阳 / Light）。
- 正文和工具栏共用根元素上的 CSS 颜色变量，配色同步过渡 200 ms。波纹仅在主题按钮内扩散 240 ms，日月图标变换 260 ms。连续点击可从当前位置反向切换。系统设置减少动态效果时直接切换，不支持 `@property` 的浏览器直接更新配色。

## 论文、导师与评级入口

- Publications 的会刊标识仅展示简称和年份，窄屏时移到标题上方。论文类型与评级同行，FGCS 标为 Journal（期刊），ISPA 标为 Conference（会议）。录用状态单独显示在会议信息旁。Paper、Code、BibTeX 和 Summary 共用一行，窄屏按可用宽度换行。
- 论文对应代码统一放在 Publications 的 Code 链接下，省去重复的独立 Open Source 栏目。Paper 指向 DOI 落地页，不表示直接提供 PDF；ISPA 尚未核实论文访问地址，仅展示 Code，并保留 Accepted 状态。
- oneFCM：<https://github.com/TianchunGu/oneFCM>。
- ISPA / Joint-PIOC：<https://github.com/TianchunGu/Joint-PIOC>，与当前稿件脚注及公开仓库标题核对一致。
- 导师何冠霖：使用[西华大学教师主页](https://teacher.xhu.edu.cn/jsj/hgl/list.psp)，英文称谓为 Dr. Guanlin He。
- 评级使用 [CCF 官方目录](https://www.ccf.org.cn/Academic_Evaluation/ARCH_DCP_SS/)中“计算机体系结构/并行与分布计算/存储系统”分类：FGCS 为 C 类期刊，ISPA 为 C 类会议，核验日期为 2026-11-27。页面的 CCF C 标签直接链接该目录。
- FGCS 另展示 `CAS Zone 2 (2025)`（中文为“中科院2区（2025）”）与 `JCR Q1 (2025)`。中科院分区指计算机科学大类，采用 2025 年分区；[武汉大学图书馆期刊指南](https://topj.lib.whu.edu.cn/show.asp?cat=zk&id=3311)列出大类与小类均为 2 区，[2025 年分区公开记录](https://www.booksci.cn/journal/55132.htm)提供版本日期交叉核对。JCR Q1 采用 [Comillas 大学 IIT 期刊记录](https://www.iit.comillas.edu/publicacion/info_revista/en/708/future-generation-computer-systems)中的 JCR-JIF 2025 年度数据（不是 2025 年发布版本），学科为 Computer Science, Theory & Methods。核验日期为 2026-11-27；本次依据公开机构查询与交叉记录，未直接登录中科院分区表或 Clarivate 订阅数据库。

## 访问统计

页脚接入 [Vercount](https://www.vercount.one/)，展示累计总浏览量（PV）与服务按浏览器去重的访客数（UV）。计数口径与官方脚本见[项目说明](https://github.com/EvanNotFound/vercount)。无需注册或提供密钥；本页只有累计计数，不包含来源、地域、访问时长等分析面板。

- 仅在 HTTPS 的 `tianchungu.github.io` 域名启用；本地、文件预览及其他暂存域名不加载第三方脚本、不发计数请求，显示“本地预览不计数”。若改用自定义域名，需同步更新 `assets/analytics.js` 的 `productionHosts`。不同域名的计数不自动合并。
- 浏览量随页面访问累计；访客数采用服务自己的浏览器去重口径，不代表真实人数。统计从接入后开始，不补造历史数据。
- 生产访问会加载 `https://events.vercount.one/js` 并向其服务发送页面地址等统计请求，第三方可获得请求的 IP 等网络信息；当前官方客户端以第一方 Cookie 辅助去重，并缓存最近一次计数。页面不接入会话录像或表单采集。
- 数据尚未返回或第三方不可用且无缓存时显示 `—`；官方客户端可能回退显示浏览器缓存的最近计数。屏蔽第三方脚本会造成少计，前端计数仅供参考。关闭 JavaScript 时正文正常显示，统计保持 `—`。
- 本地验证使用拦截的模拟响应，覆盖显示、语言切换与失败情况，不向实际服务写入测试流量。自动化检查应继续拦截计数服务，避免写入测试流量。

## GitHub Pages

仓库为 [TianchunGu/TianchunGu.github.io](https://github.com/TianchunGu/TianchunGu.github.io)，正式站点为 [https://tianchungu.github.io/](https://tianchungu.github.io/)。

在 GitHub 仓库的 **Settings → Pages → Build and deployment** 选择 **Deploy from a branch**，分支 `main`，目录 `/ (root)`。本仓库不需要 Jekyll 或 Node 构建。`.nojekyll` 保留原始静态文件。

不要将私人报名资料、含敏感信息的简历或未经许可的论文 PDF 放入公开仓库。
