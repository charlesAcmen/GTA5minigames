# 后续修订与最终校验（2026-12-07）

下文是 2026-12-01 的审查与验证记录，保留用于追溯；VOLTlab 的后续用户要求已覆盖其中部分操作和视觉设计。

- 最终 `npm run check`：9 个测试文件、52 项测试通过，TypeScript 和 Vite 生产构建通过。
- VOLTlab 采用 SVG 矢量启动动画，结束页复用同一动画。预览实时计分且常亮，确认连接才闪烁 1 秒；三路确认成功后同步闪烁 1.8 秒，再经 600 ms 退场。成功页显示 CONNECTION SUCCESSFUL，失败页显示 CONNECTION FAILED。
- 初始说明在棋盘出现 5 秒后消失；↑↓ 选择，Enter 确认，Backspace 取回/取消，长按 Esc 退出。按用户要求移除左下 Undo/Abort 按钮，结束页保留键盘返回。
- 布线包含直线、两次和四次转角，保持端点确定性并优先减少重叠。它是参考视频启发的近似，尚未取得可核实的原版布线算法。
- 浏览器走通样例 029 成功流程，检查预览常亮、确认闪烁、成功与失败文案、共享动画及 Enter 返回；电路符号按用户标注修正。
- 原参考 GIF 已从 Git 索引移除但保留本地；截图、视频、抽帧和缓存不纳入本次提交。无需旧的 WebP 启动图集。

本轮没有重新测量 FPS、完整移动端覆盖或原版逐像素一致性，不能据此宣称性能提升或完全还原。

---

# 本轮独立验证结果（2026-12-01）

- 当前工作区 npm run check：9个文件、41项测试通过；TypeScript与Vite生产构建通过。
- HackConnect：4次错误进入失败页，点击重开恢复4次机会；方向键定位正确目标后成功，点击返回；连续进出5次，window keydown监听前后均为1，keyup/blur/document visibility监听均为0。
- BruteForce：根据可见字母中心与命中带的位置，通过真实键盘提交逐列锁定8列，最终显示成功，鼠标返回。最后一列成功后整个棋盘卸载，锁定按钮不再存在，属于预期行为。
- DataCrack：8次对准后提交，锁定计数逐次1到8；成功保持后显示HACK COMPLETE公共继续按钮，点击返回。
- CasinoFingerprint：选4个干扰项提交，处理后机会6降为5；两轮选择正确片段分别通过鼠标Run Check和Tab提交，第一轮解码后仍为5次机会，第二轮成功过场结束后自动返回。
- VOLTlab：实际鼠标配对形成错误090，保持可编辑；通过Undo整线撤回至000，再键盘重配为目标034，成功并点击返回。重新进入恢复120秒新题；Escape按200ms不退出，按1200ms退出。
- 验证发现并修复：VOLTlab正确匹配后的matched/transition阶段仍显示错误总和教程。现在显示Target voltage matched / Connection successful，并新增静态渲染回归测试覆盖真实三条正确连接。
- 全程未见应用error/warn；蓝色几何壁纸实际显示正常。

验证限制：没有穷尽随机题、完整移动设备矩阵、真实网络故障、原版逐帧一致性或长时间内存压力测试。按键由浏览器输入接口发送；未对操作系统自动重复频率做实机量化。该轮没有重做性能对比，不据此报告FPS提升。

---

# 实施状态更新

验证：9个测试文件、41项测试通过，TypeScript/生产构建通过。浏览器验证自动配对求和成功、点击返回、旧窗口与DataCrack关闭、赌场裁剪素材，无应用控制台错误。尚未进行原版逐帧像素一致性验收或优化后的重复性能采样。

2026-12-01：以下审查记录为改动前状态。代码修复已接入共享 GameWindow / Attempts / ContinuePanel，三个旧游戏均复用窗口和结束入口；VOLTlab 复用继续按钮及统一输入绑定。完成重复确认过滤、退出幂等、随机重放、指针坐标失效修复、终态循环停用、加载取消、字母整列动画、赌场无损素材优化、VOLTlab 静态层缓存和端点自动布线。

VOLTlab 操作：Enter 选择左端后自动预览完整正交线路，上下切换右侧目标，再 Enter 提交；鼠标点左端和右端直接连接；Undo/Backspace 整线撤销。浏览器实测样例用7次按键完成三条线并成功，可点击返回。

视觉改动包括：重建蓝色几何桌面、原图地球锁、标题与字母盘比例、DataCrack 明确以 Sightseer 素材和细边框为目标、VOLTlab 倍率符号及 LED 点阵/网格/加载条。赌场背景/噪声/过场仍为依据参考重建的近似，不把它们宣称为逐像素还原。原版精确随机分布、scramble周期和未知录屏倍率仍无法由现有证据确认。

赌场本次替换的运行素材从2,512,197字节降至约963,000字节（约减少62%），保留原PNG用于参考，不再运行加载。

---

# 小游戏代码、性能与还原度审查

日期：2026-12-01。范围：HackConnect、BruteForce、DataCrack、CasinoFingerprint、VOLTlab，以及 Shell、Runtime、Audio。

本次只审查并新增本报告，没有修改游戏实现、玩法参数或素材。仓库起始工作区干净。

## 结论与验证范围

现有注册表、React.lazy 分包、独立游戏目录、纯逻辑测试和 Runtime 生命周期值得保留。当前没有证据表明需要换框架、改成统一 Canvas 引擎，或重写 Shell。优先处理输入与退出行为，再做适度复用和有测量依据的性能优化。

- npm run check：7 个测试文件，36 项测试通过；TypeScript 与 Vite 生产构建通过。首次沙箱执行因 spawn EPERM 失败，获准在沙箱外重跑后通过。
- 浏览器：本地生产预览，1280×720；打开全部五款游戏，实际走通 VOLTlab 的三路连线、结果 114、成功过场和 Enter 返回；核实 HackConnect 超时页点击继续文案无效、Enter 可以重新开始。
- 检查期间，应用控制台未见 error/warn。浏览器未覆盖所有游戏的全部胜负路径、后台恢复、移动设备和长时间反复进出。
- Node 直接执行现有 TypeScript：验证 Runtime 连续 exit 两次会调用宿主两次；验证 BruteForce 相同输入的错误提交会产生不同的随机重置结果。
- 对照现有原版截图、赌场录屏抽帧、项目复刻规格，并重新联网读取 GTA Wiki 与指纹练习站说明。没有把社区练习站的模式当作原版规则。

## 一、需要改进的代码与通用性问题

P1 表示优先解决的玩家操作问题；P2 表示确定的可维护性缺陷或有依据的优化机会；P3 表示交接与验证补齐。以下性能建议不等同于已证明的掉帧。

| 编号 | 优先级 | 发现与触发场景 | 建议与预期行为 | 证据 |
| --- | --- | --- | --- | --- |
| C01 | P1 | HackConnect、BruteForce、DataCrack 的 Enter/Space 提交不检查 event.repeat。按住确认键时，系统连发可被逐次提交；前两款失败后任意键重开，还可能由同一次长按跨过失败页。 | 移动键允许重复；确认、重开、继续按下沿触发。用同一输入策略表达这两类行为。 | [HackConnect](../src/games/hackconnect/HackConnect.tsx#L190)、[BruteForce](../src/games/bruteforce/BruteForce.tsx#L34)、[DataCrack](../src/games/datacrack/DataCrack.tsx#L40)。脚本确认四次错误 submit 可耗尽 HackConnect 的四次机会；未完成操作系统长按连发的浏览器复现。 |
| C02 | P1 | HackConnect、BruteForce 成功/失败页只有键盘事件；VOLTlab 终态只有 SVG 文字，没有点击返回处理。鼠标能玩到结束，却不能用相同输入方式继续；触屏限制更明显。VOLTlab 布线时也没有鼠标撤销入口。 | 保持原版样式，在现有继续区域提供实际点击/触控能力；为 VOLTlab 回退提供可操作入口，避免依赖物理键盘。 | [HackConnect](../src/games/hackconnect/HackConnect.tsx#L273)、[BruteForce](../src/games/bruteforce/BruteForce.tsx#L120)、[VOLTlab 终态](../src/games/voltlab/Transitions.tsx#L36)。HackConnect 超时页已在浏览器验证点击无效、Enter 有效。 |
| C03 | P2 | GameRuntimeSession.dispose 幂等，runtime.exit 不幂等。两个结束来源先后触发时，onExit 会调用两次；当前 Shell 每次都执行 back，可能从游戏连续退到程序目录、再退一级。 | exit 第一次生效，之后忽略；把“报告结果一次”与“清理一次”一起作为 Runtime 合约。 | [GameRuntime](../src/runtime/GameRuntime.ts#L32)。直接脚本两次 exit 得到 callback count=2；未声称现有所有游戏已实际出现连续退级。 |
| C04 | P2 | BruteForce 错误后在 reducer 内调用默认 Math.random 重新生成列；HackConnect/BruteForce 的 restart 也在 reducer 内随机初始化。初始化 RNG 可注入，并未保证整局重放确定性。 | 随机种子随状态推进，或在 action 中显式携带新局数据；错误复现可记录初始 seed 和操作。 | [BruteForce](../src/games/bruteforce/logic.ts#L160)、[HackConnect](../src/games/hackconnect/logic.ts#L89)。对相同 BruteForce state/action 调用两次，结果 JSON 不相同。赌场已经有可复用的状态内种子思路。 |
| C05 | P2 | HackConnect 缓存网格 getBoundingClientRect，主要在 pointerleave 时清空。窗口缩放或跨屏改变舞台尺寸时，如果指针一直停在格内，后续位置计算仍可能使用旧矩形。 | 尺寸变化时使缓存失效，或使用当前舞台坐标变换。 | [指针换算](../src/games/hackconnect/HackConnect.tsx#L160)、[舞台缩放](../src/shell/DesktopShell.tsx#L29)。代码路径确认，未做跨屏实机复现。 |
| C06 | P2 | HackConnect、BruteForce、DataCrack 达到静止终态后仍保持默认 active=true 的 RAF，回调每帧被调用但多数不工作。VOLTlab 终态也保留循环，用于 Esc 长按。 | 无动画终态停掉不必要的循环；长按退出应在按下时启动专用计时，不能直接关掉 VOLTlab RAF 而破坏退出。 | [公共循环](../src/runtime/gameHooks.ts#L6)、各游戏 useGameLoop 调用。这里是可消除的开销，不是持续内存泄漏证据。 |
| C07 | P2 | BruteForce 每帧重建列状态并协调 64 个字母节点；DataCrack 每帧重建整局视图。两者已经用 transform，仍有 React 对账、字符串和对象分配成本。 | 先优化 BruteForce：每列共享运动层、字母静态层；模型判定与画面使用同一时间基准。DataCrack 体量小，可在测量显示收益后再动。检查 64 个 will-change 的合成成本，不能只凭数量认定有 64 个实际图层。 | [BruteForce 根组件](../src/games/bruteforce/BruteForce.tsx#L28)、[DataCrack 根组件](../src/games/datacrack/DataCrack.tsx#L26)。短时性能数据见下一节。 |
| C08 | P2 | VOLTlab 每约 32ms 更新 remainingMs，StaticCircuit、数字、线路、defs 等跟着父级重新执行；大部分棋盘在没有操作时不变。StaticBackdrop 已 memo，不能说整个背景都在重建。 | 保留高精度模型时间；按显示需要更新电池和秒数。按 puzzle/connections/editing 等稳定引用划分渲染，过场和长按期间再用较高更新率。 | [VOLTlab tick](../src/games/voltlab/VoltLab.tsx#L111)、[CircuitBoard](../src/games/voltlab/CircuitBoard.tsx#L195)。这是减少无效渲染的建议，当前样本不支持称其为最慢游戏。 |
| C09 | P2 | 赌场三个大 PNG 合计约 2.51MB：decoy-reference 929,207B，lester-open 804,526B，lester-closed 778,464B。干扰项只显示四个 66×66 区域，却引用完整截图。 | 裁出四张干扰片，启动图尝试无损/高质量 WebP 或适当缩小；逐图检查点阵、边缘和现有亮度滤镜。资源按需加载已经存在，不必再造加载系统。 | [干扰片显示](../src/games/casinofingerprint/CasinoFingerprint.tsx#L109)、[启动资源](../src/games/casinofingerprint/BootSequence.tsx#L2)、生产构建资产体积。没有预先承诺压缩比。 |
| C10 | P2 | 三款旧游戏重复同一蓝色窗口 CSS；HackConnect/BruteForce 重复机会柱、倒计时与结束文案结构。赌场/VOLTlab 也有七段数码管，但设计尺寸、笔画明显不同。 | 抽一个职责完整的旧式程序窗口和小型机会指示组件，支持注入各游戏内部样式；统一计时格式底层时保留取整策略。七段管可共享段编码，保持两套外形。不要为了复用一行 wrap 或缩放再造零碎文件。 | 三款 CSS 的 window 规则相同；[HackConnect](../src/games/hackconnect/HackConnect.tsx#L245)、[BruteForce](../src/games/bruteforce/BruteForce.tsx#L77)。不建议统一五种游戏状态机。 |
| C11 | P2 | GameHost 等待 session/lazy 模块时只显示 Loading，没有取消入口；Shell 在 game 状态不处理 Esc。弱网或模块加载卡住时，没有正常返回操作。 | Loading 状态也可 Esc/点击取消，并释放 session。错误页已有返回按钮，应保留。 | [GameHost](../src/shell/GameHost.tsx#L27)、[Shell 键盘](../src/shell/DesktopShell.tsx#L42)。浏览器看见该中间态；未模拟永久挂起请求。 |
| C12 | P3 | 36 项测试以纯逻辑为主，没有 DOM 输入、键盘重复、鼠标终态、RAF/监听清理的自动化集成验证。README 仍列四款游戏；赌场规格正文还写旧的 1800ms 启动和“其他指纹作干扰”，与现实现及文末修订不一致。 | 补少量覆盖真实失败路径的浏览器/组件检查：长按只提交一次、鼠标闭环、退出回调一次、退出后无回调、新局恢复、缩放后选格。更新文档中的当前真值，历史说明单独保留。 | [现有 Runtime 测试](../src/runtime/GameRuntime.test.ts)、[README](../README.md#L3)、[赌场规格](../files/docs/CASINO_FINGERPRINT_REPLICA_SPEC.md)。测试通过不能证明视觉或输入集成已验收。 |

### 复用边界

建议保留现有 ShellWorkspace / GameHost / Runtime 的职责拆分。在公共层增加能力时，应让 VOLTlab 的 keyup、blur、visibilitychange 和长按退出也能统一注册清理；当前 VOLTlab 自己的 effect 有卸载清理，不能据此指控现存监听泄漏。其 abort 监听目前只重置长按，和其他游戏的即时撤销监听模式不同，可以统一合约。

现有 GameResult 已能表达 success/failure/quit。若以后添加练习统计或任务连玩，宿主应实际使用结果，而不是每次都忽略；本次不把缺少统计系统列作缺陷。

VOLTlab 原实施范围明确不新增音频需求。没有调用 useGameAudio 是已知范围，不能把“补音效”作为未经授权的必要修复。共享 AudioEngine 当前按一种声音一个 AudioElement 工作；若以后支持多实例同时运行，再处理会话间同音色互相打断，目前单活动游戏不构成已证实问题。

## 二、性能证据

### 构建

主入口 JS 为 247.18KB，gzip 82.89KB；五款游戏分别分包，游戏 JS gzip 约 1.53–8.98KB。体积重点是赌场图片，不是游戏逻辑包。音频已经按使用创建元素，游戏代码已懒加载。

### 浏览器短时样本

本地生产预览、同一浏览器页、1280×720、每款约 2.02 秒、无操作且游戏已加载。数据为 Chrome Performance.getMetrics 前后差，不是帧率或 GPU 帧耗时。TaskDuration 包含主线程任务及检查开销，不可直接当整机 CPU 使用率。没有低端设备、GPU profile、内存长测或统计重复采样。

| 游戏 | 采样时长 | JS 脚本时间 | 主线程任务时间 | Layout 次数 | 样式重算次数 |
| --- | ---: | ---: | ---: | ---: | ---: |
| HackConnect | 2.027s | 17.4ms | 98.8ms | 38 | 0 |
| BruteForce | 2.019s | 64.8ms | 245.3ms | 41 | 151 |
| DataCrack | 2.025s | 62.0ms | 170.6ms | 0 | 152 |
| CasinoFingerprint | 2.029s | 36.2ms | 272.6ms | 51 | 152 |
| VOLTlab | 2.024s | 37.0ms | 108.0ms | 0 | 152 |

这个样本中，BruteForce 的脚本时间最高，赌场的主线程任务时间最高。VOLTlab 有明显可减少的重复渲染，但不能据代码量说它已经最卡。DataCrack 为 0 次 Layout，也说明现有 transform 路径已在避免布局重排。样式重算和布局次数都不是掉帧次数。

建议优先测量 BruteForce 的 React/合成开销、赌场 Canvas/纹理/滤镜的绘制开销；复测要固定题目和相同操作轨迹，分开统计输入延迟、帧间隔与加载体积。不要在优化中让可见位置和命中判定用两套不同的时间。

## 三、我认为“不像”的地方

按可以独立处理的表现项归并，共 17 个差异候选：14 个可见或实现层面的差异/近似，另 3 个需要先确定参考版本或过场阶段（S07、S08、S17）。这是问题清单，不能换算为“相似度百分比”。共用项只计一次；截图中的数值、当前指纹、随机字母和输入设备提示差异不重复统计。

| 编号 | 游戏 | 差异 | 判断与处理方向 |
| --- | --- | --- | --- |
| S01 | 共用桌面 | 当前是 Windows 11 蓝色折叠壁纸，HackConnect/BruteForce 的 GTA 参考为蓝色几何背景。 | 一进入就能识别的风格差异。现用图是既有素材选择；如目标是原版桌面，先换/重建对应壁纸。 |
| S02 | 共用字体 | 普通文字采用系统字体；VOLTlab 的 Arial Narrow/Segoe UI 尤其显得窄硬，和参考的教程文字、提示及数码标签不同。 | 优先校准实际字形、字距和宽度；可用允许使用的近似字体或矢量字形。不要只靠把字号放大。 |
| S03 | HackConnect | 标题组合相对参考更窄，地球到字标的整体位置和比例略有偏移。 | 将 1920×1080 参考归一到 1280×720 后对齐标题 ROI；当前布局主体已经比较接近。未进行像素差分计分。 |
| S04 | HackConnect | 地球锁图标为自行绘制 SVG，其大陆、锁形和高光不是原参考图的轮廓。 | 属于小而明确的标识差异；优先复用匹配的已有图标资产，或按原轮廓重画。 |
| S05 | BruteForce | 字母盘比现有运行截图更窄，列间距、蓝色命中带横向长度和盘面位置有差异。 | 当前盘宽 464px、列步距 58px；参考归一后看起来更宽。先按同一画布量 ROI，再调列距/中心，不改命中逻辑。 |
| S06 | BruteForce | 倒计时显示固定 50ms 档位，而原参考能见到 467 等非 50 倍数的毫秒尾数。 | 属于可见的显示节奏取舍，不影响当前模型计时。若追求该细节，独立提升时钟显示刷新，不要为此刷新整盘。 |
| S07 | DataCrack | 当前标题是带心电波形的像素字；现有 Sightseer10 截图是橙色空心 DATA CRACK 字标。 | 版本/素材目标待定。这不是证明某一种为“假原版”；先确认以哪个任务/平台版本为准。 |
| S08 | DataCrack | 当前复用了其他旧游戏的粗实蓝色边框；Sightseer10 参考是细亮蓝桌面窗口，有标题栏和右上窗口按钮。 | 同属版本目标问题。公共窗口应支持皮肤差异，不能因复用而强迫三款完全同框。 |
| S09 | DataCrack | 背景采用固定角度的两组平行斜线；参考背景的网格透视与疏密变化更明显。 | 可以单独重画背景，不涉及运动模型或判定容差。 |
| S10 | 赌场指纹 | 背景终端的代码文本、文件浏览器内容、微数据与滚动序列是重建的近似。 | 当前已经有正确的多窗层次和信息密度；若继续提高还原，校准局部窗口内容与刷新节奏，不需要把数百标记改成 React 节点。 |
| S11 | 赌场指纹 | 处理时用 28 个规则小矩形闪烁和亮度滤镜模拟扫描，未复现原版每个噪声块及闪烁序列。 | 属于动态细节近似。需固定 PROCESSING/SIGNAL MATCH 时点比较，不凭一张 playing 截图判断。 |
| S12 | 赌场指纹 | 启动/成功的横带、窗口重影与裁切采用离散关键帧、CSS 形状和两张启动图重建。 | 仍非逐帧原始动画。之前要求的 3210ms 启动、3000ms 成功退出应保留；只比较阶段比例和图形，不擅自恢复慢放录屏时长。 |
| S13 | VOLTlab | ×2 符号结构确实画反：原图是一横穿过两条斜线，代码画成两横加一条斜线。 | 最明确、低成本的还原修正；只需修正 ModifierSymbol 中 multiplier===2 的路径，不改算式。 |
| S14 | VOLTlab | LED 是平滑、锐利的矢量段，参考有明显点阵/屏幕采样纹理；数字框与段间断口也不同。 | 保留 SVG，实现局部点阵/屏幕材质；不要用整屏模糊代替。当前公式和显示数值是正确的。 |
| S15 | VOLTlab | 当前外围网格较暗、被暗角吃掉较多；电路框线、节点和屏幕材质比参考更干净。 | 先校准背景网格、暗角和线条对比，再补密集小标记。仅增加发光会使风格更偏离。 |
| S16 | VOLTlab | 启动加载条是 18 个较大的实心块；原参考是一长排更密的小方点，字标同样带屏幕纹理。 | 校准块数、尺寸、边框与材质；1800ms 是项目拟定时长，不据截图推断原版精准时长。 |
| S17 | VOLTlab | 当前成功终态固定为 V+蓝色电阻波形；本地/网上另一组成功截图显示 VOLTlab 文字标识。 | 现有录屏说明支持波形阶段，不能直接删波形换文字。需先对齐同一段原版完整过场，判断应补字标到波形的变化，还是不同参考状态。 |

### 不应误报为缺陷的既有取舍

- HackConnect 允许目标起点左右一格，DataCrack 使用 ±17px，是之前明确放宽判定后的行为。若需更像原版，可另设训练/严格配置；默认值不要未经讨论收紧。
- DataCrack 的 2200ms 初始周期与每列 ×0.93 提速已写入规格，不是根据这次截图测出的 Rockstar 官方值。
- 赌场固定两轮，四枚指纹为题库；不是“少做两轮”。独立四块干扰素材、不拿其他指纹的答案作干扰，是已经修订过的设计。
- 赌场启动/成功退出被加速是既有要求；不要拿未知慢放倍率的视频直接报速度错误。
- VOLTlab 120 秒电池、错误扣 5 秒、随机题分布、允许线路重合是项目配置/模型选择；确切原版数值和冲突规则仍需证据。没有音频也属于原任务范围。
- 鼠标/触屏和 Enter/WASD/Backspace 是 Web 适配。不同原版截图显示不同平台按键，并不意味着要把网页强行改为手柄专用。
- 教程、TEAM LIVES、任务字幕、地图、任务栏、视频控制等应按各游戏原有复刻范围取舍；不把缺少任务 HUD 算作小游戏主体还原缺陷。

### 尚不能下结论的项目

1. HackConnect 原版逐格位移周期、是否有平滑插值，以及跨行循环的精准时序。当前 1600ms 离散位移可确认，网络说明不足以证明正确间隔。
2. BruteForce 每列速度分布、错误后的完整重置范围、真实命中容差。截图只证明大体玩法与布局。
3. 赌场 90 秒 scramble 周期、耗尽时换图/清空策略、错误画面的原版时序。现有素材未覆盖完整耗尽路径。
4. VOLTlab 电池准确总时长、惩罚秒数、路径交叉限制、失败页及过场精准时长。社区规则介绍只足以支持倍率与加总关系。

## 四、推荐实施顺序

1. 修交互闭环：C01/C02/C03。先让一次按键只确认一次、鼠标能完成并返回、退出只通知一次。无需重做入口。
2. 做小规模公共化：旧式程序窗口、机会柱、输入生命周期与可重放随机。保留每款游戏的独立状态机和视觉风格。
3. 做有针对性的性能改进：先 BruteForce 动画更新和赌场资产/绘制，再 VOLTlab 静态层。改前改后用同一场景测量。
4. 视觉上先修 VOLTlab ×2 符号，再调字体、LED/背景纹理和 BruteForce 盘面；DataCrack 先选参考版本，赌场继续按固定时点校准动态效果。
5. 只对真实失败路径补必要集成测试与截图场景，更新规格正文。不要把所有实现细节一比一抄成测试。

## 五、参考资料与使用边界

在线重新读取：

- [GTA Wiki — Hacking](https://gta.fandom.com/wiki/Hacking)：HackConnect 数字匹配、BruteForce 八列目标字母、DataCrack 对齐与出错回退、赌场八选四、VOLTlab 倍率加总。社区资料，用于交叉核对玩法，不用于证明精确时长或代码性能。
- [GTA Wiki — VOLTlab](https://gta.fandom.com/wiki/VOLTlab)：×1/×2/×10 的符号图片，以及启动/棋盘/成功截图。S13 的图形判断同时对照了本地三个符号图。
- [Johan Li — Fingerprint Scanner Simulator](https://johan.li/gta-online/fingerprint-scanner-simulator)：四枚指纹、选四个片段；作者明确其 Normal/Hard 显示模式不等于实际抢劫中的两种模式。本报告没有把第三方练习 UI 当原版视觉标准。
- [TheProfessional 原版赌场指纹教学入口](https://www.youtube.com/watch?v=iIVddIUm8Zg)：重新检索找到的原版年代参考入口；本次没有逐帧观看该网络视频，赌场视觉判断使用本地已有抽帧与规格。

实际查看的本地视觉证据：

- [HackConnect 运行截图](../files/hackconnect/docs/Hacking-GTAVe_HackConnect_exe_in_action.webp)
- [BruteForce 运行截图](../files/bruteforce/docs/Hacking-GTAVe_BruteForce_exe_in_action.webp)
- [DataCrack Sightseer 截图](../files/Datacrack/docs/Sightseer10-GTAO.webp)
- [VOLTlab 棋盘截图](../files/VOLTlab/docs/VOLTlab-GTAO-ScreenInterface.webp)
- [VOLTlab 启动截图](../files/VOLTlab/docs/VOLTlab-GTAO-LoadingScreen.webp)
- [VOLTlab 成功截图](../files/VOLTlab/docs/VOLTlab-GTAO-ConnectionSuccessful.webp)
- [VOLTlab ×2 符号](../files/VOLTlab/docs/VOLTlab-GTAO-Symbol2.webp)
- 赌场已有抽帧：.cache/casinofingerprint/contact.jpg、frame-07.jpg；这些是本地临时素材，不作为可移植仓库附件。

本报告列出的是所选参考的差异。未覆盖的原版任务/平台版本不能靠推测补成统一“官方标准”，也没有给出未经像素/用户评测支持的相似度分数。
