<div align="center">
    <a href="https://log1997.github.io/log-lottery/">
        <img src="./static/images/lottery.png" width="100" height="100" />
    </a>

# log-lottery 🚀🚀🚀🚀

[![github stars](https://img.shields.io/github/stars/log1997/log-lottery)](https://github.com/LOG1997/log-lottery)
[![version](https://img.shields.io/github/package-json/v/log1997/log-lottery)](https://github.com/LOG1997/log-lottery)
[![License MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/LOG1997/log-lottery)
[![github author](https://img.shields.io/badge/Author-log1997-blue.svg)](https://github.com/log1997)
[![build](https://img.shields.io/github/actions/workflow/status/log1997/log-lottery/release.yml)](https://github.com/log1997)
[![docker](https://img.shields.io/docker/pulls/log1997/log-lottery)](<https://hub.docker.com/r/log1997/log-lottery>)
[![github downloads](https://img.shields.io/github/downloads/log1997/log-lottery/total)](https://github.com/LOG1997/log-lottery/releases)
[![release data](https://img.shields.io/github/release-date/log1997/log-lottery)](https://github.com/LOG1997/log-lottery/releases)
[![last commit](https://img.shields.io/github/last-commit/log1997/log-lottery/dev)](https://github.com/LOG1997/log-lottery/commits/dev/)
</div>

log-lottery是一个可配置可定制化的抽奖应用，炫酷3D球体，可用于年会抽奖等活动，支持奖品、人员、界面、图片音乐配置。

> 本仓库在 LOG1997/log-lottery（MIT License）基础上进行二次开发，保留原抽奖算法、防重复中奖与 Excel 导入导出，新增以下能力：
> - **高端黑金主题**：黑曜石卡片、金色辉光边框、金色流光中奖卡、金色彩带与金色星尘背景，主题设置支持「一键应用黑金主题」。
> - **奖项标题联动**：首页顶部大标题实时显示当前抽取的奖项名称（如「三等奖」「二等奖」，开启临时奖时显示临时奖名称），随奖项抽完自动切换；公司名称与年会主题副标题保留展示。
> - **品牌自定义**：界面设置中可配置公司名称、年会主题（副标题）与背景图（可直接上传并自动本地持久化），首页实时生效。
> - **大屏与全屏**：首页右上角支持「全屏」（快捷键 `F`）与「大屏模式」（快捷键 `B`，自动进入浏览器全屏并隐藏侧栏管理项），抽奖全流程保留空格键操作。
> - **抽奖动画优化**：滚动期间球体连续平稳自转，停止时平滑减速停转，中奖卡片错峰飞入前排揭晓、背景球体自动淡化聚焦。
> - **抽奖记录撤销**：支持按批次撤销（中奖人员页、「数据与备份」页）及单人撤销最近奖项，自动退回人员并回退奖项与分批计数。
> - **完整数据备份**：后台「数据与备份」页支持导出/恢复完整 JSON 备份（含人员、奖项、界面配置、批次记录及本地上传的图片和音乐文件）。
> - **断网离线使用**：默认奖品图与默认音乐均改为本地打包资源，无任何外链依赖。
> - **抽奖券编码模式（默认开启）**：3D 卡片以券号大号数字为主视觉，适合实体抽奖券与外来嘉宾场景；「人员配置 → 人员列表 → 券号生成」可按起止编号、补零位数、排除号码一键生成名单并自动附上趣味雅号；Excel 导入也支持仅一列纯券号数字或姓名为空自动补名。首页右上角可一键切换「券号模式 / 姓名模式」。
> - **趣味彩蛋**：中奖名单抽出后展示（不影响中奖概率），含豹子号（666/888 等）、顺子号（123 等）规律彩蛋与随机祝福彩蛋，可在功能设置或券号生成弹窗中关闭。
> - **默认四档奖项**：三等奖 40 个（10 个一抽，分 4 次）、二等奖 20 个（10 个一抽，分 2 次）、一等奖 3 个（一次抽完）、特等奖 1 个。若浏览器已有旧奖项缓存，进入「奖品配置」点击「标准四档(40/20/3/1)」按钮即可一键套用并清零抽取进度。

> - **无人认领补抽 / 重抽**：抽完未点「继续」时，顶部券号调整条可点选无人认领券号一键「补抽替换 / 仅剔除 / 重抽整轮」；已确认批次可通过首页「撤销上一批」弹窗内的「部分补抽」链接、或统计大屏每行的「补抽/换人」按钮，勾选具体券号后自动移除并立刻补抽相同差额。主界面「撤销上一批」已修复原生 dialog 方法调用错误，改为原地无刷新撤销并提示具体退回券号。
> - **临时抽奖**：首页右上角「临时抽奖」或左侧奖项栏「+」一键打开；草稿弹窗编辑（取消不改动数据）、编辑保持原 id 防重复、支持单次人数分段、刷新不丢临时奖状态、人数池不足自动校验；结束后自动切回正式奖项，已中奖历史保留。
> - **实时统计看板**：首页右上角「统计」（快捷键 `S`，ESC 关闭）弹出统计大屏，也可在后台「数据与备份」页查看。包含券号总数/已中奖券号/未中奖券号/中奖率/批次/最近确认时间、各奖项进度与剩余券号池充足度预警（含历史临时奖统计）、券号核验查询（输入券号秒查是否中奖）及 4 表 Excel 统计报表导出。

> - **全部撤销**：后台「数据与备份」页撤销区新增红色「全部撤销」按钮，确认弹窗内展示将撤销的中奖券号/记录/批次数，支持先一键下载完整备份再执行；确认后所有中奖券号退回未中奖池、全部奖项与分批计数清零、批次历史清空，但保留人员名单、奖项配置、主题背景与本地图片音乐。
> - **中奖人员查询管理**：「人员配置 → 中奖人员」支持关键字（券号/姓名附名/部门/称号/奖项名）即时搜索、按奖项（含临时奖及已中人次计数）筛选、按中奖日期筛选、时间/券号数字排序、「中奖明细 / 按人汇总」双视图切换、分页（20/50/100/200 条/页），支持导出当前筛选结果 Excel 及精确撤销单条中奖记录（不误伤该人其他奖项，撤销后列表实时刷新）。

### 断网快速启动（推荐年会现场使用）

提前在有网环境执行一次构建：

```bash
pnpm install
pnpm build
```

之后拷贝整个项目目录到年会现场电脑（只需装有 Node.js 和 Chrome/Edge），双击 `一键启动年会抽奖.bat`（或运行 `node serve-offline.mjs`），即可在 `http://localhost:6719/log-lottery/` 离线使用，无需联网。请勿直接双击 `dist/index.html` 以 `file://` 打开（浏览器会拦截 ES Module）。数据存储在固定端口对应源下的 IndexedDB/localStorage 中，活动期间请固定使用同一浏览器与同一端口访问。

> 如果进入网站遇到图片无法显示或有报错的情况，请先到【全局配置】-【界面配置】菜单中点击【重置所有数据】按钮清除数据后进行更新。

> 不支持内定功能

## 要求

使用PC端最新版Chrome或Edge浏览器。

访问地址：

<https://lottery.to2026.xyz/log-lottery>

or

<https://log1997.github.io/log-lottery/>

开发仓促，若以上网站内容存在bug还请宽容。
如果想要访问2025年12月31日前的版本，请前往：<https://to2026.xyz/log-lottery>

## TODO

- [x] 🕍 炫酷3D球体，年会抽奖必备，开箱即用
- [x] 💾 本地持久化存储
- [x] 🎁 奖品奖项配置
- [x] 👱 抽奖名单设置管理
- [x] 🎼 播放背景音乐
- [x] 🖼️ excel表格导入人员名单、抽奖结果使用excel导出
- [x] 🎈 可增加临时抽奖
- [x] 🧨 国际化多语言
- [x] 🍃 更换背景图片
- [x] 🚅 添加docker构建
- [x] 😘 弹幕（开发中）
- [ ] 🧵 卡片组成多种形状

...
需要更多功能或发现bug请留言[issues](https://github.com/LOG1997/log-lottery/issues)

## 详细介绍

### 配置参与人员

于人员配置管理界面下载excel模板，按要求填好数据后导入即可。

### 配置奖项

于奖项配置管理界面添加奖项后，自定义修改名称、抽取人数、是否全员参加、图片显示。

### 界面配置

可自定义配置标题、列数、卡片颜色、首页图案等。

### 图片和音乐管理

上传图片或音乐即可，数据使用indexdb在浏览器本地进行存储。

## 预览

首页
<div align="center">
    <img src="./static/images/home.png" alt="img2-1" width="400" style="border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); margin: 8px;">
    <img src="./static//images/home_prizelist.png" alt="img2-2" width="400" style="border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); margin: 8px;">
</div>

抽奖
<div align="center">
    <img src="./static/images/lottery-enter.png" alt="img2-1" width="400" style="border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); margin: 8px;">
    <img src="./static/images/lottery-done.png" alt="img2-2" width="400" style="border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); margin: 8px;">
</div>

配置
<div align="center">
    <img src="./static/images/config_personall.png" alt="img2-1" width="400" style="border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); margin: 8px;">
    <img src="./static/images/config_prize.png" alt="img2-1" width="400" style="border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); margin: 8px;">
    <img src="./static/images/config-view.png" alt="img2-1" width="400" style="border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); margin: 8px;">
    <img src="./static/images/config_pattern.png" alt="img2-1" width="400" style="border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); margin: 8px;">
</div>

图片音乐配置

## 技术

- vue3
- threejs
- indexdb
- pinia
- daisyui

## 开发

安装依赖

```bash
pnpm i
or
npm install
```

开发运行

```bash
pnpm dev
or
npm run dev
```

打包

```bash
pnpm build
or
npm run build
```

> 项目思路来源于 <https://github.com/moshang-xc/lottery>

## Docker支持

以下任意方式选一种即可

1. 拉取镜像，从Docker Hub拉取镜像[log-lottery](https://hub.docker.com/r/log1997/log-lottery)

    ```bash
    docker pull log1997/log-lottery:latest
    ```

    运行容器

    ```bash
    docker run -d --name log-lottery -p 9279:80 log1997/log-lottery:latest
    ```

2. 手动构建镜像

    ```bash
    docker build -t log-lottery .
    ```

    运行容器

    ```bash
    docker run -d -p 9279:80 log-lottery
    ```

    容器运行成功后即可在本地通过<http://localhost:9279/log-lottery/>访问

## 软件安装包

可前往[Releases](https://github.com/LOG1997/log-lottery/releases)下载。

目前只支持windows平台使用，跨平台安装包暂不支持，如有需要请自行编译，参照[贡献文档](https://github.com/LOG1997/log-lottery/blob/main/.github/CONTRIBUTING.md)

## 支持项目

<h3>💝 赞助支持</h3>

<p><em>如果您觉得 log-lottery 对您有帮助，欢迎赞助支持，您的支持是我们不断前进的动力！</em></p>

<div>
 <img src="./static/images/ZanShang.png" height="240" alt="WeChat Code">
</div>

<br>

## Contributors

Thanks to all the people who have contributed to this project!

[![Contributors](https://contrib.rocks/image?repo=log1997/log-lottery)](https://github.com/LOG1997/log-lottery/graphs/contributors)

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=LOG1997/log-lottery&type=Date)](https://star-history.com/#LOG1997/log-lottery&Date)

## License

[MIT](http://opensource.org/licenses/MIT)
