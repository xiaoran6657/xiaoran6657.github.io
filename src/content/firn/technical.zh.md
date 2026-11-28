<h3 id="firn-architecture">总体架构与数据流</h3>

Firn 把空中雪花和地表雪被放在两条数据路径上。Win64／DX12 灰盒里的屋顶、坡面、檐下和雪径分别提供受控工况。C++ 按固定步推进雪被，Niagara 绘制空中颗粒，材质根据已完成的雪被快照绘制地表。这样，切换粒子密度或近景几何时，可以把画面对照与同一套格点读数进行比较。

- **输入与调试。** Slate 的 F7 面板可调节降雪、沉积、时间倍率、热源和显示。脚模与步行共用触地入口，读取支承高度并提交带目标步的事件。F6 显示帧时间、步进和纹理上传统计。
- **状态与查询。** 每个接收区维护 CPU 格网，拥有雪质量、垂直深度和可选热状态。物理高度查询使用接收区所属的碰撞体和完成步的雪深。
- **显示与复现。** 显示桥发布按接收区、代次和步号标记的纹理。材质负责覆盖、位移与湿雪外观。录制器保存已应用事件、状态和高度样点，回放从同一初态推进同样的物理步。

**源码**　[世界子系统][subsystem] · [固定步模拟][simulation] · [Slate 面板][panels]

<h3 id="firn-snow-field">接收区、遮挡和积雪质量</h3>

**先找支承，再算沉积。** 接收区把一个静态碰撞组件和一张世界 XY 格网绑定起来。构建时从每个格心向下查询组件上表面，记录支承高程。然后从上方沿 −Z 查询静态遮挡，忽略该接收面自身。若在目标面更高处命中静态阻挡，格点暴露率为 0。屋顶与地面可以在 XY 上重叠，因为它们属于不同高度的支承。同一物理支承若被两张格网重复覆盖，初始化会拒绝重叠。留存系数由接收区配置，坡面仍使用垂直高度口径。

| 格点量 | 单位 | 含义 |
| --- | --- | --- |
| 底材高程 z₀ | m | 沿世界 Z 的支承位置 |
| 雪质量 m | kg/m² | 以水平投影面积归一的固态雪质量 |
| 雪深 h | m | 从底材向上量取的垂直厚度 |
| 平均密度 ρ = m / h | kg/m³ | 有雪时的有效密度 |
| 留存系数 r、暴露率 e | 0–1 | 沉积倍率，灰盒静态遮挡把 e 设为 0 或 1 |

1 mm 水当量（SWE）对应水平面每平方米 1 kg 水。开启沉积后，每步先把降雪率 S 转为秒流量，再按 r、e 得到新雪质量。厚度按新雪密度 ρₙ 增加。新旧雪叠加后，平均密度由累积质量与厚度重新求得。

> **沉积公式。** Δm = (S / 3600) × Δt × r × e，Δh = Δm / ρₙ。例如 S = 1 mm SWE/h、r = e = 1、ρₙ = 100 kg/m³，一小时增加 1 kg/m² 和 10 mm 雪深。e = 0 的檐下格增量为 0。

**实机对照。** R4 在屋顶格 Roof [1, 3] 使用 12 mm SWE/h、60× 模拟速度。从第 3096 步开始沉积，到第 21475 和 31674 步分别经历 18,380 和 28,579 个沉积步。按 0.1 s 步长和 100 kg/m³ 新雪密度，复算雪深为 61.27 和 95.26 mm。60× 改变真实等待时间，计算使用模拟时间。[查看降雪与遮挡对照](#snowfall)

**源码**　[接收区构建与支承][receiver] · [沉积算子][field-deposition]

<h3 id="firn-clock">固定步、控制事件和录制</h3>

**0.1 s 是物理步长。** 真实帧间隔乘当前倍率，作为新增模拟时间放入积压，并保留纳秒舍入的余量。每帧最多执行 20 个完整物理步，成功完成一步才扣除对应时长。60× 下，稳定 30 FPS 每帧积累约 2 s 模拟时间，正好需要 20 步。较长帧留下的步数可以在后续有剩余预算的帧里追赶。暂停时停止积累与执行，倍率变化作用于后续新增的时间。

**同一步按参数 → 沉积 → 压实 → 热更新推进。** 降雪、热源变更进入参数队列，触地进入单独队列。该步先求有效参数，再让触地读到本步沉积后的雪，最后执行热算子。所有接收区通过校验后，才交换暂存格网并推进完成步号。失败时查询仍读上一步，事件和积压可在原目标步重试。录制同时保存提交序号和应用顺序，因而同一步先提交的触地仍可排在后提交的降雪和热参数之后生效。

**重置和停录各有边界。** 重置开启新代次，旧请求无法进入新状态。同代次的重复事件 ID 和暂停时来的触地都会被拒绝。若停录时已有触地排队，导出等到最后一个已排队触地的目标步完成，使触地前后高度进入同一记录。仅有待生效参数时，停录保存当前完成步，参数仍在队列中。录制中的预设切换或重置通过确认区选择保存、放弃或取消。热图、落雪可见性及湿雪外观用于比较显示。

**回放用生效步重建。** v3 记录初始接收区、种子、控制和热参数、目标步号、已应用事件与高度样点。Raw 入口验证命令提交并生成已解析事件，Resolved 入口按记录中的步号推进。对齐完成步后，能比较两种表现帧调度下的物理结果。

**源码**　[帧积压与步骤提交][simulation-step] · [录制导出][recording] · [停录边界][subsystem-stop]

<h3 id="firn-footprint-model">脚印、压实和足底对齐</h3>

**事件来自脚落在哪块支承上。** 步行角色使用碰撞和足底探测，脚模提供可重复的单次压印。命中组件确定接收区，再按 XY 查雪格。足底位置取该 XY 处的实际支承高程加上 CPU 雪深。当前斜坡模型按世界 Z 对齐足底中心。

**压印用 XY 上的旋转矩形。** 测试脚的半长、半宽为 0.12 m 和 0.05 m。先用矩形包围盒缩小候选格，再用分离轴判定两矩形是否有正面积重叠，跳过边或角刚好接触的格子。只要有正面积重叠，就按整格应用目标深度与密度上限。压实保持质量，深度只能下降。空格和已达到密度限制的格子均跳过。

> **厚度下界。** h′ = max(目标厚度, m / 最大密度)，且只有 h′ < h 时才写回。M4 同格试玩中，1 kg/m² 的雪从 10 mm 压到 5 mm，平均密度由 100 升到 200 kg/m³。质量差为 0。

**物理凹陷和视觉细节各有字段。** 压实的厚度差已进入 h。显示快照可载入有符号的局部印纹偏移。默认启用的雪面下界令采样处的偏移至少为 −h，避免位移把雪面压进底材。物理高度始终是 z₀ + h。渲染还考虑视觉偏移和距离淡出，所以足底读数与可见印纹会有细小差异。[查看脚印 WPO 对照](#footprints)

**源码**　[触地与足底查询][contact] · [矩形覆盖与压实][field-foot] · [位移和法线材质][foot-material]

<h3 id="firn-melt-model">局部融雪、冷含量和守恒</h3>

**热源按格心分配。** 热接收区支持恒定净热流，也可用指定接收区中的径向热源。启用且峰值为正的径向源在指定接收区内使用 q = qₚ × max(0, 1 − d / R)，热接收区没有适用的径向源时，使用配置的恒定净热流。qₚ 是中心峰值，d 是格心到热源中心的 XY 距离，R 是影响半径。边缘与半径之外的热流为 0。热参数与降雪一起在固定步生效。M4 同格试玩用 334 W/m²，页首短片的快融夹具用 3340 W/m²。

**先补冷量，再花熔化潜热。** 冷含量 C 表示把格内雪升到 0 °C 所需的能量，单位 J/m²。冰比热取 2100 J/(kg·K)，将新雪低于零度的部分换算成新增冷含量。设 C* 为计入本步新雪后的冷含量，E = q × Δt − C* 为减去冷量后的能量余额，L = 334,000 J/kg 为熔化潜热。有雪格更新为 C′ = max(0, −E)，本步融雪出流 Δmₒᵤₜ = min(融前固态质量, max(0, E) / L)。部分融化沿用融前密度，由剩余质量重算深度。

> **0 °C 单格算例。** 334 W/m² 持续 0.1 s 带来 33.4 J/m²。雪量足够时，这一步融化 0.0001 kg/m²。逐步质量账核对「窗口起点固态质量 + 期间沉积 = 当前固态质量 + 期间出流」。期间出流是当前累计出流减去窗口起点累计出流。

**融尽清掉旧印纹。** 固态质量和深度归零，累计出流继续记录在同一代次。完成步发布融尽索引，显示桥清掉这些格的印纹。即使同一帧先融尽、后重新沉积，新雪也从没有旧印纹的状态开始。M4 用户验收的同一格在关热并恢复沉积后长到 15.90 mm，累计出流维持 1 kg/m²。[查看同格截图](#melting)

**源码**　[径向热源][radial] · [热更新][field-thermal] · [融雪预设][snow-scene] · [融尽通知][melt-clear] · [旧印纹清除][clear-detail]

<h3 id="firn-rendering">Niagara、显示纹理和材质</h3>

**空中颗粒。** GPU Sprite 在观察位置周围生成，速度结合下落与风。距离和寿命控制透明度，每次更新将颗粒从旧位置到新位置的线段与屋檐保护柱相交，剔除命中的颗粒。这样也能处理一帧内跨过遮挡边界的情况。发射器按固定容量 3072 粒分配，每帧最多生成 96 粒。基准生成率为 840 粒/s，再乘粒子密度和发射区淡出系数。该系数按相机到场景地面参考原点的三维距离计算，从 24 m 渐弱，到 30 m 停用，进入 28 m 内才重启。单粒子的近远透明度另按它与观察位置的距离计算。地表积雪使用接收区中的物理降雪、留存和暴露参数。

**地表用按区发布的线性半浮点纹理。** RGBA16F 纹理使用非 sRGB、最近点采样，每格 8 字节。发布校验接收区布局、代次和递增的步号。材质用世界 XY 与接收区边界算 UV，当前实现按完整区域上传最新快照，一次 W × H 格的上传包含 8 × W × H 字节的纹素载荷。

| 通道 | 内容 | 材质消费方式 |
| --- | --- | --- |
| R | 垂直雪深，m | 深度热图、覆盖率和高度重建 |
| G | CPU 有雪位，0 或 1 | 为半精度可能舍入为零的薄雪保留独立存在标记 |
| B | 有符号视觉偏移，m | 位移细节与印纹坡度，空格归零 |
| A | 归一化湿润度，0–1 | 有残雪时将本步融水通量除以 0.001 kg/(m²·s) 后限幅，用于湿雪着色 |

**近景重建与远景着色。** 干雪依据 G 和 R 从底材平滑混合到满覆盖，默认满覆盖深度 4 cm。足迹雪面从相邻四个纹素平滑重建厚度、视觉偏移和高度梯度。细分网格在 3 m 内使用全量世界 Z 位移，3–5.5 m 平滑退到零。远处仍用同一高度场的梯度扰动底材法线，并保留印纹色差。湿雪控制颜色和粗糙度混合，质量与能量仍在 CPU 计算。

**源码**　[发射区激活与淡出][snowfall-refresh] · [Niagara 模块生成][particles] · [RGBA 编码及上传][texture] · [覆盖材质][dry-material] · [WPO／湿雪材质][foot-material]

<h3 id="firn-verification">验证方法、复跑和实测</h3>

解析算例验证单个算子，灰盒对照验证输入、模拟、显示和回放能贯通。下表是 R4 交付验收，包含编辑器测试、冻结 Win64／DX12 包的功能回归和用户试玩。公开 MIT 源码预览另用干净目录编译，复跑 10 项 NullRHI、DX12 PIE、灰盒渲染和 v3 示例。

| 检查 | R4 观测 | 如何读这个结果 |
| --- | --- | --- |
| 功能与渲染 | 34 项 NullRHI 具名自动化、1 项 DX12 PIE、9 项包内功能检查通过 | 覆盖沉积、脚印与近远 WPO、融雪、录制和 Slate。画面对照用固定相机或已保存的运动路径。 |
| 录制与回放 | 3 份 v3 录制在 30／60 FPS 的 6 类输出与原件逐字节一致 | 对齐生效步，比较初态、末态、逐步状态、应用事件、已解析事件和足底样点。 |
| 雪质量账 | 77 项接收区逐步账，最大余差 4.14 × 10⁻¹⁵ kg | 格点质量乘水平面积后汇总，按沉积、剩余固态和出流逐步对账。 |
| 用户试玩 | 同一包通过人工验收 | 现场覆盖沉积、热图、实踩和融尽。再积雪在 R4 由包内自动回归覆盖。 |

**性能测量。** 在 Radeon RX 9070（Adrenalin 26.11.2）上以 1920×1080 窗口、High 画质、TSR（AA 方法 4）、渲染比例 100% 采样，关闭 VSync 和帧率上限。每轮预热至少 5 秒，随后采样至少 10 秒。采样保持降雪和固定步运行，每轮推进 100 或 101 步，采样窗口累计提交 1,740,800–1,758,208 字节的雪面纹素数据。

| 机位 | 第 1 轮 p95 | 第 2 轮 p95 | 第 3 轮 p95 |
| --- | ---: | ---: | ---: |
| 静止 | 5.70 ms | 6.33 ms | 6.69 ms |
| 穿越屋檐 | 7.63 ms | 6.48 ms | 6.69 ms |

每轮 p95 用该轮的**整帧墙钟时间**样本排序后线性插值，六轮均低于 16.67 ms 预算。采样保留了 GPU Graphics 帧与 Niagara／VSM 具名事件。Lumen 单项计时、R4 独立复核与窄窗实体鼠标复验为未执行。

**如何复跑。** 按 Quickstart 用 UE 5.8.4 编译并打开 FirnGraybox。运行 Firn.ps1 的 SnowScene 命令可查看四张固定机位图及三种粒子条件的等步 CPU 曲线。验证文档提供 M4HeatRaw.json 的 Raw → Resolved 30／60 FPS 命令和六类输出的 SHA-256 对账方式。

**公开资料**　[运行与操作指南][quickstart] · [公开展示与性能摘要][showcase] · [源码预览验证][verification] · [复跑脚本][scripts]

<h3 id="firn-limits">适用范围与取舍</h3>

- **物理模型。** 每格存储质量和雪深并据此求平均密度，热接收区另存冷含量。这些状态支持比较灰盒里的沉积、压实和受控净热流。出流是局部质量账。地表径流、积水、再冻结以及多层雪结构留给扩展模型。
- **场景规模。** 静态接收区和屋檐让遮挡与支承可复测。动态遮挡、移动平台与大世界需要额外的接收区更新、分块和上传策略。完整快照的上传量随区域格点数增长。
- **视觉与性能。** 近景几何、阴影和远景法线都服务于灰盒里的脚印可读性。其他硬件、分辨率或场景需要独立测量。
- **项目分工。** 作者负责体验取舍与试玩验收，Agent 参与实现、验证与资料整理。 [许可和署名][notice]

[subsystem]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowSubsystem.cpp
[simulation]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowSimulation.cpp
[panels]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnRuntimePanels.cpp
[receiver]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowReceiver.cpp#L54
[field-deposition]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowField.cpp#L346
[simulation-step]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowSimulation.cpp#L538-L685
[recording]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowRecording.cpp#L317
[subsystem-stop]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowSubsystem.cpp#L484
[contact]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnFootContact.cpp#L83-L116
[field-foot]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowField.cpp#L505-L586
[foot-material]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Scripts/CreateFootprintRenderFixture.py
[field-thermal]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowField.cpp#L443-L501
[snow-scene]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowScene.cpp#L42
[particles]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowfallAssetsCommandlet.cpp#L319-L343
[texture]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowDisplay.cpp#L396-L476
[dry-material]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Scripts/CreateDrySnowPrototype.py
[quickstart]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/docs/QUICKSTART.md
[verification]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/docs/VERIFICATION.md
[scripts]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Scripts/Firn.ps1
[notice]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/NOTICE.md
[radial]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowField.cpp#L127
[melt-clear]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowSubsystem.cpp#L170
[clear-detail]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowDisplay.cpp#L513
[snowfall-refresh]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowfall.cpp#L135-L167
[showcase]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/docs/showcase/README.md
