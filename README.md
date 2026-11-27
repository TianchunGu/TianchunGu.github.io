# 顾天春的学术主页

静态个人学术主页，中英文切换、浅色/深色模式、手机适配。无构建依赖，可直接部署到 GitHub Pages。

视觉结构参考 [Han Wang 的主页](https://hwang620.github.io/) 与 [Minimal Light](https://github.com/yaoyao-liu/minimal-light)，HTML、CSS 和 JavaScript 独立编写。

## 本地预览

在本目录运行：

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

打开 http://127.0.0.1:8765 。直接打开 `index.html` 也能浏览正文；偏好设置能否保存取决于浏览器对本地文件的限制。

## 修改内容

- `index.html`：简介、动态、论文和教育经历。英文为默认正文，`data-zh` 为中文译文；同时维护这两处。
- `assets/style.css`：配色、字体、布局、移动端与打印样式。
- `assets/main.js`：语言与主题偏好。
- `assets/favicon.svg`：浏览器标签图标。
- `assets/avatar.jpg`：用户指定的绿色卡通头像，直接复制自本机原图，页面以圆形展示。替换此文件即可更新头像。
- 公开邮箱为 `tianchungu2001@gmail.com`，在 `index.html` 中同时维护显示文本与 `mailto:` 链接。

本页根据现有资料填写。oneFCM 引用采用正式 `CITATION.cff` 中的 DOI、卷号和文章编号，2027 为出版年份；ISPA 仅标记已录用，未添加未经核实的 DOI、全文链接、检索状态或性能数字。教育经历中硕士毕业时间明确标为预计。头像与公开邮箱按用户指定添加；简历及 Google Scholar 地址尚未提供，页面不生成占位链接。发布前可按公开展示需求调整内容。

## 论文、导师与评级入口

- 论文对应代码统一放在 Publications 的 Code 链接下，省去重复的独立 Open Source 栏目。
- oneFCM：<https://github.com/TianchunGu/oneFCM>。
- ISPA / Joint-PIOC：<https://github.com/TianchunGu/Joint-PIOC>，与当前稿件脚注及公开仓库标题核对一致。
- 导师何冠霖：使用[西华大学教师主页](https://teacher.xhu.edu.cn/jsj/hgl/list.psp)，英文称谓为 Dr. Guanlin He。
- 评级使用 [CCF 官方目录](https://www.ccf.org.cn/Academic_Evaluation/ARCH_DCP_SS/)中“计算机体系结构/并行与分布计算/存储系统”分类：FGCS 为 C 类期刊，ISPA 为 C 类会议，核验日期为 2026-11-27。页面的 CCF C 标签直接链接该目录。

## GitHub Pages

目标仓库名为 `TianchunGu/TianchunGu.github.io`，部署后预期地址为 `https://tianchungu.github.io/`。仓库需实际创建并推送后才能配置；本说明本身不表示已发布。

在 GitHub 仓库的 **Settings → Pages → Build and deployment** 选择 **Deploy from a branch**，分支 `main`，目录 `/ (root)`。本仓库不需要 Jekyll 或 Node 构建。`.nojekyll` 保留原始静态文件。

不要将私人报名资料、含敏感信息的简历或未经许可的论文 PDF 放入公开仓库。
