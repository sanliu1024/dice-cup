const $ = (id) => document.getElementById(id);
const action = $("action"),
  peek = $("peek"),
  panel = $("panel"),
  confirmBox = $("confirm");
let state = null,
  busy = false,
  holding = null,
  sound = true,
  context;
try {
  const saved = JSON.parse(localStorage.getItem("round"));
  if (validRound(saved)) state = saved;
  sound = localStorage.getItem("sound") !== "off";
} catch {}
function save() {
  try {
    localStorage.setItem("round", JSON.stringify(state));
    localStorage.setItem("sound", sound ? "on" : "off");
  } catch {}
}
const pips = [
  [],
  [5],
  [1, 9],
  [1, 5, 9],
  [1, 3, 7, 9],
  [1, 3, 5, 7, 9],
  [1, 3, 4, 6, 7, 9],
];
function face(n) {
  const die = document.createElement("div");
  die.className = "die " + (n === 1 ? "red one" : n === 4 ? "red" : "");
  die.setAttribute("aria-label", n + "点");
  for (const pos of pips[n]) {
    const dot = document.createElement("i");
    dot.style.gridArea = Math.ceil(pos / 3) + " / " + (((pos - 1) % 3) + 1);
    die.append(dot);
  }
  return die;
}
function render() {
  const closed = state && !state.open && !busy;
  const visible = !busy && (state?.open || holding !== null);
  $("round").textContent = state ? "第 " + state.round + " 局" : "大 话 骰";
  $("title").textContent = busy
    ? "摇骰中…"
    : !state
      ? "摇一摇，开局"
      : state.open
        ? "已开盅"
        : visible
          ? "我的点数"
          : "骰子已摇好";
  $("tip").textContent = busy
    ? "好运转起来"
    : !state
      ? "每人五颗骰子，面对面叫点"
      : state.open
        ? "本局结束，摇骰开始下一局"
        : visible
          ? "松手立即盖住"
          : "按住偷看，松手盖住";
  $("dice").replaceChildren(...(visible ? state.dice.map(face) : []));
  $("dice").hidden = !visible;
  $("cup").hidden = visible;
  $("cup").classList.toggle("shaking", busy);
  peek.disabled = !closed;
  action.disabled = busy || holding !== null;
  action.querySelector("span").textContent = busy
    ? "摇骰中"
    : closed
      ? "开盅"
      : state
        ? "下一局"
        : "摇骰子";
  action.querySelector("svg").style.display = closed ? "none" : "";
  $("audio").setAttribute("aria-pressed", sound);
  $("audio")
    .querySelector("use")
    .setAttribute("href", sound ? "#speaker" : "#mute");
}
function rattle() {
  if (!sound) return;
  try {
    context ??= new (window.AudioContext || window.webkitAudioContext)();
    context.resume();
    for (let k = 0; k < 17; k++) {
      const buffer = context.createBuffer(1, 2500, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++)
        data[i] = (Math.random() - 0.5) * 0.55 * Math.exp(-i / 410);
      const src = context.createBufferSource(),
        filter = context.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 900 + Math.random() * 2400;
      src.buffer = buffer;
      src.connect(filter);
      filter.connect(context.destination);
      src.start(context.currentTime + k * 0.042 + Math.random() * 0.025);
    }
  } catch {}
}
function roll() {
  if (
    busy ||
    (state && !state.open) ||
    document.hidden ||
    panel.open ||
    confirmBox.open
  )
    return;
  state = { round: (state?.round || 0) + 1, dice: rollFive(), open: false };
  busy = true;
  save();
  render();
  rattle();
  navigator.vibrate?.([35, 65, 30, 70, 30]);
  setTimeout(() => {
    busy = false;
    render();
  }, 790);
}
function hide() {
  if (holding !== null) {
    holding = null;
    render();
  }
}
peek.onpointerdown = (e) => {
  if (!e.isPrimary || e.button !== 0 || peek.disabled) return;
  peek.setPointerCapture(e.pointerId);
  holding = e.pointerId;
  render();
};
peek.onpointermove = (e) => {
  if (
    holding === e.pointerId &&
    document.elementFromPoint(e.clientX, e.clientY)?.closest("button") !== peek
  )
    hide();
};
for (const event of [
  "pointerup",
  "pointercancel",
  "lostpointercapture",
  "blur",
  "pagehide",
])
  window.addEventListener(event, hide, true);
document.addEventListener("visibilitychange", hide);
peek.oncontextmenu = (e) => e.preventDefault();
peek.onkeydown = (e) => {
  if (e.code === "Space" && !e.repeat) {
    e.preventDefault();
    holding = "key";
    render();
  }
};
peek.onkeyup = hide;
action.onclick = () => (state && !state.open ? confirmBox.showModal() : roll());
$("show").onclick = () => {
  state.open = true;
  save();
  confirmBox.close();
  render();
};
$("cancel").onclick = () => confirmBox.close();
$("audio").onclick = () => {
  sound = !sound;
  save();
  render();
};
$("settings").onclick = () => {
  hide();
  panel.showModal();
};
$("done").onclick = () => panel.close();
let last = 0;
function shake(event) {
  const a = event.acceleration || event.accelerationIncludingGravity;
  if (!a || Math.hypot(a.x, a.y, a.z) < 22) return;
  const now = Date.now();
  if (now - last < 550 && now - last > 65) roll();
  if (now - last > 65) last = now;
}
$("motion").onchange = async (e) => {
  const toggle = e.target;
  window.removeEventListener("devicemotion", shake);
  if (!toggle.checked) return;
  try {
    if (!window.DeviceMotionEvent) throw Error();
    if (
      DeviceMotionEvent.requestPermission &&
      (await DeviceMotionEvent.requestPermission()) !== "granted"
    )
      throw Error();
    window.addEventListener("devicemotion", shake);
  } catch {
    toggle.checked = false;
    $("note").textContent = "未获得运动传感器权限，请用按钮摇骰。";
  }
};
if (
  location.protocol === "file:" ||
  location.hostname === "appassets.androidplatform.net"
)
  $("download").hidden = true;
if (
  !$("download").hidden &&
  location.protocol === "https:" &&
  "serviceWorker" in navigator
)
  navigator.serviceWorker.register("./sw.js").catch(() => {});
render();
