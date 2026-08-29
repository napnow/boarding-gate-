# Boarding Gate · 登机牌闸机

> 一个 3D 交互式"登机牌过闸机"场景：拖住登机牌插进读卡机，横向一刷，绿灯放行。
> 从 [mikes.cv](https://www.mikes.cv/) 的首页交互逆向复刻，纯前端实现。

## 交互演示

把悬浮的登机牌拖到读卡机槽口，卡片会自动吸附插入；贴着槽口**横向滑动**即完成刷卡——
LCD 跳到 `SUCCESS`、LED 变绿，显示 "Access granted" 后进入下一屏。
在槽内停留过久会触发 `ERROR`（红色报警）；松手掉落的卡片受真实物理支配，
会弹跳、滑落，然后淡出重生。

## 技术栈

- **React 18 + Vite**
- **three.js** + **@react-three/fiber** + **@react-three/drei**
- **@react-three/rapier** —— WASM 刚体物理（卡片悬浮/拖拽/坠落）
- **@react-three/postprocessing** —— Bloom 泛光
- 自定义 GLSL shader patch —— 卡片弯曲形变 + SDF 圆角裁切
- Web Audio API —— 合成按键/报错/成功音效（零音频资源）

## 运行

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # 产物在 dist/
```

## 玩法

| 操作 | 结果 |
| --- | --- |
| 按住登机牌拖动 | 卡片跟手移动（运动学刚体） |
| 卡片底边贴近槽口 | 自动吸附插入，倾斜贴合读卡机 |
| 插入状态横向滑过槽口 | LCD `READY → READING → SUCCESS`，闸机放行 |
| 插入后停留 > 600ms 不滑 | LCD `ERROR` 红色报警，1.8s 后复位 |
| 在槽口外松手 | 卡片自由坠落、弹跳，随后淡出并重生回悬浮态 |
| 卡在机器里不动 | 1.2s 后自动淡出重生（防卡死兜底） |

## 实现要点

- **状态机**：`hover`（正弦悬浮）→ `drag`（指针射线跟随）→ `fall`(dynamic 刚体) → `hidden`（淡出重生）
- **刷卡判定**：卡片进入槽口判定带后记录横向位移 min/max，跨度超过阈值即判定刷卡成功
- **卡片弯曲**：顶点着色器按运动加速度实时弯曲卡片（弹簧模型：刚度 120 / 阻尼 13），模拟真实卡片的物理形变
- **圆角卡片**：片元着色器用 SDF 圆角矩形 + `fwidth` 抗锯齿做 alpha 裁切，无需建模
- **读卡机**：双导轨碰撞体、Canvas 实时绘制的 LCD 屏（扫描线 + 辉光）、发光 LED 指示灯
- **相机标定**：按视口尺寸反算相机距离，保证不同分辨率下构图一致，并同步 CSS 变量定位 DOM 提示文案

## 目录结构

```
├── public/folio/
│   ├── boarding-pass.png          # 卡面纹理
│   └── boarding-pass-back.png     # 卡背纹理（运行时镜像）
└── src/
    ├── main.jsx / App.jsx         # 入口与通过后的展示页
    ├── styles.css                 # 舞台 / 提示动画 / 结束页样式
    └── AccessPass/
        ├── index.jsx              # 场景装配：相机 rig、灯光、物理、后期
        ├── BoardingPassCard.jsx   # 卡片刚体与拖拽/吸附/判定/重生逻辑
        ├── CardReader.jsx         # 读卡机几何体、碰撞体、LCD、LED
        ├── cardMaterial.js        # 弯曲顶点 shader + SDF 圆角片元 shader
        ├── textures.js            # 噪点材质 / LCD 画布纹理
        ├── constants.js           # 全部物理与尺寸参数
        └── sounds.js              # WebAudio 合成音效
```

## 关键参数

```js
卡片   3.2 × 1.561 × 0.014（492:240 比例），圆角 0.11
槽口   宽 3.2（与卡片同宽），读卡机倾角 0.22 rad
位置   悬浮 y = 0.9 · 读卡机 y = -1.2 · 槽口线 y = -1.05
判定   槽口容差 0.15 · 刷卡跨度 2.6 · 滞留报错 600ms
物理   重力 [0, -18, 0] · gravityScale 0.8 · 阻尼 1.2/1.1 · CCD 开启
```

## 致谢

原始交互与视觉设计来自 **@mjbarton_**（Mike Barton）的个人网站
[mikes.cv](https://www.mikes.cv/)，本项目为其前端实现的逆向复刻，仅作学习交流。
卡面素材版权归原作者所有。
