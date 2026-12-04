import type { Stage } from "../../api/types";
import { Chip } from "../../components/Chip";
import { STAGE_COLOR, STAGE_LABEL } from "./stages";

export function StageChip({ stage }: { stage: Stage }) {
  return (
    <Chip tint={STAGE_COLOR[stage].tint} dot={STAGE_COLOR[stage].solid}>
      {STAGE_LABEL[stage]}
    </Chip>
  );
}
