import { PixelPanel } from "@/components/common/pixel-panel";

import styles from "./controls-guide-section.module.css";

type ControlGuideRow = {
  keys: string;
  action: string;
};

const CONTROL_GUIDE_ROWS: readonly ControlGuideRow[] = [
  { keys: "W / A / S / D · 방향키", action: "8방향 이동" },
  { keys: "마우스 이동", action: "공격 조준 및 필살기 타겟 지정" },
  { keys: "Space · 마우스 우클릭", action: "고유 필살기 발동" },
  { keys: "ESC", action: "일시정지 토글" },
  { keys: "1 / 2 / 3", action: "레벨업 카드 빠른 선택" },
];

export function ControlsGuideSection() {
  return (
    <PixelPanel title="조작법 안내">
      <table className={styles.controlsTable}>
        <tbody>
          {CONTROL_GUIDE_ROWS.map((row) => (
            <tr key={row.keys}>
              <th scope="row">
                <kbd className={styles.keycap}>{row.keys}</kbd>
              </th>
              <td>{row.action}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </PixelPanel>
  );
}
