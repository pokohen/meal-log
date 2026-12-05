import styled from "@emotion/styled";
import { color } from "../styles/theme";
import { Dots } from "./ui";

export function ParseProgress({ label, completed }: { label: string; completed: string[] }) {
  return (
    <Status aria-live="polite" aria-atomic="true">
      {completed.length > 0 && <Trail>{completed.map((step) => `${step} ✓`).join(" · ")}</Trail>}
      <Current>
        <span aria-hidden="true"><Dots /></span>
        <Label>{label}…</Label>
      </Current>
    </Status>
  );
}

const Status = styled.div`
  margin-top: 6px;
  min-width: 0;
  color: ${color.grey600};
  font-size: 13px;
`;

const Trail = styled.div`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const Current = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  color: ${color.grey700};
`;

const Label = styled.div`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;
