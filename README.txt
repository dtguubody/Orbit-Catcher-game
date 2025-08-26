Orbit Catcher — 3D 静态网页游戏
--------------------------------

文件:
- index.html
- style.css
- main.js
- README.txt

说明:
这是一个用 three.js 编写的单文件静态网页游戏。你可以把整个文件夹放到任何静态托管（GitHub Pages、Netlify、Vercel、静态CDN 等）上直接打开 index.html 即可运行。

特色:
- 3D 场景与环形轨道
- 程序生成的发光能量球与障碍物
- 难度随时间增加
- 本地排行榜（localStorage）
- 支持键盘（WASD / 方向键）与移动设备的陀螺仪（如果可用）
- 可扩展：你可以替换模型 / 添加音效 / 调整参数

部署建议:
- 推荐将文件上传到 GitHub 仓库并启用 GitHub Pages（main 分支 或 gh-pages），或直接部署到 Netlify/Vercel。
- 若想离线运行并避免 CDN，需将 three.min.js 下载到本地并在 index.html 中引用本地文件。

如需我把游戏进一步扩展为 React/TypeScript + 更复杂玩法（多关卡、玩家升级、音效与存档云同步），告诉我你的优先项。