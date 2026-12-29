// The engine writes the question „are these the same news?” with Chinese labels; ours goes out in Polish.
const LABELS: [RegExp, string][] = [
  [/【候选 (C\d+)】（事件核心锚点；事实：/g, "【Kandydat $1】（główne wydarzenie sprawy; fakt: "],
  [/【候选 (C\d+)】（已有 (\d+) 篇报道；事实：/g, "【Kandydat $1】（doniesień: $2; fakt: "],
  [/^【新报道】/gm, "【Nowe doniesienie】"],
  [/^标题：/gm, "Tytuł: "],
  [/^来源：/gm, "Źródło: "],
  [/（当事方\/官方）/g, "（strona sprawy lub urząd）"],
  [/｜发布时间：/g, " | opublikowano: "],
  [/^摘要：（无）$/gm, "Streszczenie: (brak)"],
  [/^摘要：/gm, "Streszczenie: "],
  [/^适用条件：/gm, "Warunki: "],
  [/^资料范围：多个独立发生的综合稿$/gm, "Zakres: przegląd wielu wydarzeń"],
  [/^资料范围：单一具体发生或议题$/gm, "Zakres: jedno wydarzenie"],
  [/^事实要素：主体=(.*)；动作=(.*)；对象=(.*)；日期=(.*)$/gm, "Fakt: kto=$1; co zrobił=$2; czego dotyczy=$3; data=$4"],
  [/（历史记录，原始精度未知）/g, "（dokładność daty nieznana）"],
  [/(?<=; data=|\| opublikowano: )未知/g, "nieznana"],
  [/\n\n判断新报道与每个候选的关系（四选一），按紧凑 JSON 输出。$/, "\n\nOceń relację nowego doniesienia z każdym kandydatem (jedna z czterech). Odpowiedz zwartym JSON."],
];

export const inPolish = (user: string) => LABELS.reduce((text, [from, to]) => text.replace(from, to), user);
