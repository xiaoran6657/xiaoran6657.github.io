export const groundAiPath = 'projects/battlewall/ground-ai-pathfinding/';

export const groundAiCase = {
  title: {
    zh: '动态战场中的地面 AI 寻路',
    en: 'Ground AI pathfinding on a dynamic battlefield',
  },
  summary: {
    zh: '玩家在行进路线前方建墙后，同一台地面机器人在 Host 和 Client 上换路，并沿新路线继续走。',
    en: 'When a player places a wall across its route, the same ground robot switches paths on both Host and Client and keeps moving.',
  },
  link: { zh: '查看地面 AI 寻路案例', en: 'Read the ground AI case study' },
};

export const groundAiOutcomes = [
  {
    label: { zh: '输入无效', en: 'Invalid input' },
    detail: { zh: '起点或目标越界时拒绝请求。需要把目标投到边界的玩法显式调用投影。', en: 'Reject an out-of-bounds start or goal. Gameplay that needs a border position explicitly projects to the grid.' },
  },
  {
    label: { zh: '已经在目标格', en: 'Already at the goal' },
    detail: { zh: '合法的零路点结果。移动系统可以直接结束当前动作。', en: 'A valid zero-waypoint result. The movement system can finish the action immediately.' },
  },
  {
    label: { zh: '目标可达', en: 'Goal reachable' },
    detail: { zh: '搜索找到了目标格。路径超出本段容量时，Host 发布前缀并在段尾续算。', en: 'The search found the goal cell. If the route exceeds the segment capacity, the Host publishes a prefix and searches again from the segment end.' },
  },
  {
    label: { zh: '最近可达点', en: 'Nearest reachable point' },
    detail: { zh: '在搜索到的可达格中选一个最接近目标的落点，同时保留原目标供行为层判断。', en: 'Pick the nearest point to the goal among the explored reachable cells and retain the original goal for the behavior layer.' },
  },
  {
    label: { zh: '无路', en: 'No path' },
    detail: { zh: '在当前地图和通行规则下，搜索没有找到能让单位向目标推进的落点。', en: 'The search found no endpoint that makes progress toward the goal under the current terrain and traversal rules.' },
  },
];

export const groundAiEditFlow = [
  {
    label: { zh: '应用体素编辑', en: 'Apply the voxel edit' },
    detail: { zh: '网络消息先入队，在固定 Tick 修改受影响区块的有符号距离场（SDF）。渲染网格重建后，物理碰撞体仍需烘焙并绑定。', en: 'Queue the network command and edit the affected chunks’ signed distance field (SDF) on a fixed tick. The physics collider still needs to be baked and bound after the render mesh is rebuilt.' },
  },
  {
    label: { zh: '提交占用变化', en: 'Commit occupancy changes' },
    detail: { zh: 'Host 先收回正在读网格的寻路 Job，再从脏块的体素样本刷新导航占用，单独记录从开放变成封闭的格。', en: 'The Host completes any search job reading the grid before resampling dirty chunks for navigation occupancy. It records the cells that changed from open to blocked.' },
  },
  {
    label: { zh: '重算受阻余段', en: 'Replan the blocked suffix' },
    detail: { zh: '从当前脚点沿未走完的路检查封闭格。受阻时暂停旧路，保留移动意图，从当前位置重排请求。已经在后台完成的结果发布前也要核对意图和接入段。', en: 'Check the untraveled route from the current feet position for newly blocked cells. Pause a blocked route, keep its intent, and requeue the search from the current position. Check completed jobs for a current intent and a valid connection to their first waypoint before publishing.' },
  },
  {
    label: { zh: '按本端碰撞体放行', en: 'Wait for the local collider' },
    detail: { zh: '需要净空验证的路线会等相关区域的实际碰撞体进入当期版本。Client 收到路点、安装路线、走出首个固定步是三个独立事件。', en: 'Routes that require clearance checks wait for current colliders in the relevant region. Receiving waypoints, installing a route, and taking its first fixed step are separate events on the Client.' },
  },
];

export const groundAiHeuristics = [
  { label: { zh: '三维直线距离（保留）', en: '3D straight-line distance (retained)' }, pops: '724,279', median: '47.8–48.5' },
  { label: { zh: '八方向格距', en: 'Octile distance' }, pops: '597,165', median: '63.5–66.0' },
  { label: { zh: '八方向格距＋净上升', en: 'Octile + net climb' }, pops: '582,475', median: '63.0–64.0' },
];
