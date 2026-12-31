<p align="center"><img src="art/mark.svg" width="84" alt="红绫图标"></p>

# Doubao Splash · 豆包开屏

[下载 Windows x64 便携包](https://github.com/guox3968-wq/doubao-splash/releases/latest/download/DoubaoSplash-win-x64.zip)

在 Windows 上打开豆包时，三个输入点依次变成毛线球。一根红线飞出，铺成红绫，绕成围巾。画面停白半拍，豆包弹了出来。

<p align="center"><img src="art/preview.gif" width="560" alt="豆包开屏的 8 秒动画预览"></p>

这是一个独立的非官方启动器。它在鼠标所在的屏幕上播放 8 秒静音动画，同时打开豆包。动画结束后启动器自行退出。原客户端、原快捷方式和登录方式保持不变，只有从本启动器进入才会出现开屏。

## 开始使用

1. 在 [Releases](https://github.com/guox3968-wq/doubao-splash/releases/latest) 里下载 `DoubaoSplash-win-x64.zip`。
2. 把 **整个文件夹** 解压到准备长期使用的位置，保留 EXE 旁边的 DLL。
3. 双击 **DoubaoSplash.exe**。自动模式先检查本机豆包客户端，找不到可用程序时在默认浏览器打开 [豆包网页版](https://www.doubao.com/chat/)。
4. 想在桌面使用，按住 **Shift** 双击启动器，选择 **创建桌面快捷方式**。新图标叫「豆包开屏」，已有同名文件会保留。

点击开屏，或在开屏窗口有焦点时按 **Esc**，可以直接跳过。中途跳过也会打开目标。开屏期间重复启动会被忽略。动画使用本地资源，连接豆包服务由客户端或默认浏览器负责。

### 偏好设置

按住 Shift 双击，或运行 `DoubaoSplash.exe --settings`。可选择自动识别、指定已安装的 `Doubao.exe` 或始终打开网页版。自定义路径只接受本机存在的同名 EXE。失效路径回到自动检测。设置保存在当前用户的本地目录。

| 选项 | 用途 |
| --- | --- |
| `--preview` | 只看动画，不打开客户端或网页 |
| `--windowed` | 使用窗口模式，可配合预览 |
| `--web` | 本次打开官方网页版 |
| `--client "D:\Apps\Doubao\Doubao.exe"` | 本次指定客户端，路径按实际安装位置替换 |
| `--trace` | 在本地追加启动阶段与耗时记录 |
| `--self-test` | 检查内嵌资源、启动路径规则和依赖文件，成功时退出码为 0 |

## 运行环境

面向 Windows 10/11 x64，使用 .NET Framework 4.8 和 [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/)。用户运行成品无需安装 Node.js、Python 或 Blender。当前便携程序没有代码签名，发布包旁提供 SHA256 校验文件。

- 未安装客户端时，仍可以使用 [官方网页版](https://www.doubao.com/chat/)。需要客户端可前往 [豆包官方下载页](https://www.doubao.com/download/)。
- 有客户端却总是进网页时，检查设置中的识别结果，手动选择 `Doubao.exe`。启动器不会自动安装软件。
- Windows 开启减少动态效果时会跳过开屏。没有 WebGL 2 时使用 Canvas 简化动画。运行时初始化失败或播放超时，启动器仍尝试打开所选目标。
- 开屏时长固定。目标程序尚未加载完成的情况下，开屏消失后可能还需等待。其他显示器上的客户端窗口不会被移动。
- `%LOCALAPPDATA%\DoubaoSplash` 存放设置、专用 WebView2 缓存和按需记录的 `last-run.log`。移除时关闭启动器，移除它的快捷方式及解压文件夹即可。缓存可自行清理。

## 从源码构建

需要 Windows x64、Node.js 24 和 Windows 自带的 .NET Framework 64 位 C# 编译器。在仓库根目录执行以下命令。

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\tools\build.ps1
.\dist\DoubaoSplash\DoubaoSplash.exe --preview --windowed
```

构建脚本读取 [动画源码](animation/) 并将其嵌入 EXE。首次构建从 NuGet 获取固定版本的 WebView2 SDK，校验通过后放在 `build/` 中供下次使用。无需独立的 .NET SDK。输出如下。

- `dist/DoubaoSplash/` 是解压后的运行目录。
- `dist/DoubaoSplash-win-x64.zip` 和同名的 `.sha256` 文件供版本发布使用。
- [GitHub Actions](.github/workflows/build.yml) 构建 Windows 包并运行自检，上传工作流产物。创建公开 Release 需要由维护者单独操作。

### 本地验收

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\tests\launch.ps1
```

请在已安装 WebView2 且已开启动画的 Windows 桌面运行。测试使用隔离的无界面进程记录启动次数，覆盖正常播放与提前关闭，不访问豆包账号。测试产物位于 `build/`，不进入发布 ZIP。

### 调整动画

直接打开 [animation/index.html](animation/index.html) 可以在浏览器预览。修改后重新构建 EXE 才会生效。开发时也可以把仓库作为 [Codex Skill](SKILL.md) 使用。

| 文件 | 内容 |
| --- | --- |
| [typing.js](animation/typing.js) | 输入点渐变、线头轨迹与铺展速度 |
| [film.js](animation/film.js) 和 [silk.js](animation/silk.js) | 三维织物、相机、灯光、微距与围巾收拢 |
| [scene.js](animation/scene.js) 和 [bounce.js](animation/bounce.js) | 留白、头像弹跳与定格 |
| [Player.cs](src/Player.cs) 和 [Program.cs](src/Program.cs) | 原生窗口、动画就绪、单次启动和超时退出 |
| [Target.cs](src/Target.cs) 和 [Settings.cs](src/Settings.cs) | 本机客户端检测、网页入口与快捷方式 |

## 来源与说明

项目为非官方创作，与豆包、字节跳动无隶属关系。开屏衔接思路参考了[石墨烯的演示](https://v.douyin.com/-OH_cY2oKuk/)。本版本使用独立的白底织物动画，未包含参考视频、音乐或地形实验代码。

Three.js 使用 [MIT 许可](animation/vendor/three.LICENSE.txt)。便携包附有 Microsoft WebView2 SDK 的许可与声明。头像及相关标识的权利归各自权利人所有。
