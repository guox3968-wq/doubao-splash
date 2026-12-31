---
name: doubao-splash
description: 维护 Windows 项目「豆包开屏」，调整开屏动效、检查客户端与网页选择、构建或测试 GitHub 便携包。用于这个项目的构建与维护。
---

# 豆包开屏

在仓库根目录操作。日常启动直接用已解压的 DoubaoSplash.exe，使用者不需要安装本技能。

- 只预览时打开 [animation/index.html](animation/index.html) 或运行 `dist\DoubaoSplash\DoubaoSplash.exe --preview --windowed`。无参数运行会打开真实豆包，找不到客户端会打开官网。
- [animation/typing.js](animation/typing.js) 的 cue 使用播放秒数。studio 把播放秒数映射回织物动作时间。保留两套时间，以便独立调整铺绫和微距。[animation/scene.js](animation/scene.js) 直接按实际秒数进入留白和头像弹跳。
- [animation/player.js](animation/player.js) 负责动画就绪、跳过和结束消息。[src/Player.cs](src/Player.cs) 的开屏窗口只播内嵌资源。调整总时长时，一并检查此处的超时保护。
- 启动目标由 [src/Target.cs](src/Target.cs) 在本机判断，前端不传命令行。所有结束路径都经过 [src/Program.cs](src/Program.cs) 的 Session.Dispatch 单次启动检查。需要改变桌面入口时，区分原有豆包图标与独立启动器快捷方式。
- 在 Windows x64 上运行 `powershell -NoProfile -ExecutionPolicy RemoteSigned -File .\tools\build.ps1`，再运行 `powershell -NoProfile -ExecutionPolicy RemoteSigned -File .\tests\launch.ps1`。后者在两个测试窗口中验证完整播放与提前退出，使用隔离测试进程。
- 检查便携 ZIP 的内容和 SHA256。发布源码时排除 build、dist、播放器缓存、用户配置和日志。构建不等于发布。
