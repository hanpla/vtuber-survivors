import { OptionsView } from "@/features/options/components/options-view";

export type OptionsPageProps = {
  onBack: () => void;
};

export function OptionsPage({ onBack }: OptionsPageProps) {
  return <OptionsView onBack={onBack} />;
}
