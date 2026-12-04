import { PixelPanel } from "@/components/common/pixel-panel";
import { SkillIconBadge } from "@/features/skills/components/skill-icon-badge";
import {
  getPassiveById,
  getSkillIcon,
  getSpecialById,
  getWeaponById,
} from "@/features/skills/registry";
import type { SkillIconVisual } from "@/features/skills/types";

import type { CharacterConfig } from "../types";
import { CharacterAvatar } from "./character-avatar";
import styles from "./character-detail-panel.module.css";

export type CharacterDetailPanelProps = {
  character: CharacterConfig;
};

type SkillPreviewItem = {
  roleLabel: string;
  name: string;
  description: string;
  icon?: SkillIconVisual;
  fallbackLabel: string;
};

const formatPercent = (ratio: number): string => `${Math.round(ratio * 100)}%`;

export function CharacterDetailPanel({ character }: CharacterDetailPanelProps) {
  const weapon = getWeaponById(character.signatureWeaponId);
  const passive = getPassiveById(character.signaturePassiveId);
  const special = getSpecialById(character.specialId);

  const skillItems: SkillPreviewItem[] = [
    {
      roleLabel: "기본 무기",
      name: weapon?.name ?? "알 수 없는 무기",
      description: weapon?.description ?? "무기 정보를 찾을 수 없습니다.",
      icon: getSkillIcon("weapon", character.signatureWeaponId),
      fallbackLabel: "WP",
    },
    {
      roleLabel: "고유 패시브",
      name: passive?.name ?? "알 수 없는 패시브",
      description: passive?.description ?? "패시브 정보를 찾을 수 없습니다.",
      icon: getSkillIcon("passive", character.signaturePassiveId),
      fallbackLabel: "PS",
    },
    {
      roleLabel: "고유 필살기",
      name: special?.name ?? "알 수 없는 필살기",
      description: special?.description ?? "필살기 정보를 찾을 수 없습니다.",
      icon: getSkillIcon("special", character.specialId),
      fallbackLabel: "SP",
    },
  ];

  const stats = [
    { label: "HP", value: String(character.baseStats.maxHp) },
    { label: "이동속도", value: String(character.baseStats.moveSpeed) },
    { label: "공격력", value: formatPercent(character.baseStats.attackPower) },
    { label: "크리티컬", value: formatPercent(character.baseStats.critRate) },
  ];

  return (
    <PixelPanel title="캐릭터 상세 정보" className={styles.panel}>
      <div className={styles.hero}>
        <CharacterAvatar
          visual={character.visual}
          name={character.name}
          size="lg"
        />
        <div className={styles.identity}>
          <span className={styles.titleBadge}>{character.title}</span>
          <h3 className={styles.name}>{character.name}</h3>
          {Boolean(character.description) && (
            <p className={styles.description}>{character.description}</p>
          )}
        </div>
      </div>

      <div>
        <h4 className={styles.sectionTitle}>기본 스탯</h4>
        <dl className={styles.statsGrid}>
          {stats.map((stat) => (
            <div key={stat.label} className={styles.statCard}>
              <dt className={styles.statLabel}>{stat.label}</dt>
              <dd className={styles.statValue}>{stat.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div>
        <h4 className={styles.sectionTitle}>고유 스킬 구성</h4>
        <div className={styles.skillList}>
          {skillItems.map((item) => (
            <article key={item.roleLabel} className={styles.skillCard}>
              <SkillIconBadge
                icon={item.icon}
                fallbackLabel={item.fallbackLabel}
                size="lg"
              />
              <div className={styles.skillBody}>
                <div className={styles.skillMeta}>
                  <span className={styles.skillTag}>{item.roleLabel}</span>
                  <span className={styles.skillName}>{item.name}</span>
                </div>
                <p className={styles.skillDesc}>{item.description}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </PixelPanel>
  );
}
