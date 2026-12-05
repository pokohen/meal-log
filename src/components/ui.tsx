import styled from "@emotion/styled";
import { keyframes } from "@emotion/react";
import { color, radius } from "../styles/theme";

export const Card = styled.section`
  background: ${color.white};
  border-radius: ${radius.lg}px;
  padding: 24px 20px;
`;

export const Button = styled.button<{ $variant?: "primary" | "secondary"; $size?: "lg" | "md" }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: ${(p) => (p.$size === "md" ? 52 : 56)}px;
  padding: 0 20px;
  border-radius: ${radius.md}px;
  font-size: 17px;
  font-weight: 600;
  white-space: nowrap;
  transition: transform 0.1s ease, background 0.15s ease;
  background: ${(p) => (p.$variant === "secondary" ? color.grey100 : color.blue500)};
  color: ${(p) => (p.$variant === "secondary" ? color.grey700 : color.white)};

  &:active:not(:disabled) {
    transform: scale(0.97);
    background: ${(p) => (p.$variant === "secondary" ? color.grey200 : color.blue600)};
  }
  &:disabled {
    cursor: default;
    opacity: 0.4;
  }
`;

export const TextField = styled.input`
  width: 100%;
  min-width: 0;
  height: 52px;
  padding: 0 16px;
  border: 2px solid transparent;
  border-radius: ${radius.md}px;
  background: ${color.grey100};
  font-size: 17px;
  outline: none;
  transition: border-color 0.15s ease, background 0.15s ease;

  &::placeholder {
    color: ${color.grey400};
  }
  &:focus {
    border-color: ${color.blue500};
    background: ${color.white};
  }
`;

export const Badge = styled.span<{ $tone: "blue" | "orange" }>`
  display: inline-block;
  padding: 2px 6px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  vertical-align: 2px;
  background: ${(p) => (p.$tone === "blue" ? color.blue50 : color.orange50)};
  color: ${(p) => (p.$tone === "blue" ? color.blue500 : color.orange600)};
`;

export const ProgressBar = styled.div<{ $value: number; $over?: boolean; $height?: number }>`
  position: relative;
  height: ${(p) => p.$height ?? 8}px;
  border-radius: 999px;
  background: ${color.grey100};
  overflow: hidden;

  &::after {
    content: "";
    position: absolute;
    inset: 0;
    width: ${(p) => Math.min(100, Math.max(0, p.$value * 100))}%;
    border-radius: inherit;
    background: ${(p) => (p.$over ? color.red500 : color.blue500)};
    transition: width 0.5s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
`;

const bounce = keyframes`
  0%, 80%, 100% { opacity: 0.3; transform: scale(0.8); }
  40% { opacity: 1; transform: scale(1); }
`;

const Dot = styled.span<{ $delay: number }>`
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  animation: ${bounce} 1s ${(p) => p.$delay}s infinite ease-in-out;
`;

export function Dots() {
  return (
    <span aria-label="로딩 중" style={{ display: "inline-flex", gap: 4 }}>
      <Dot $delay={0} />
      <Dot $delay={0.15} />
      <Dot $delay={0.3} />
    </span>
  );
}

export const Chip = styled.button<{ $active: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 34px;
  padding: 0 12px;
  border-radius: 999px;
  font-size: 14px;
  font-weight: 600;
  transition: background 0.15s, color 0.15s;
  background: ${(p) => (p.$active ? color.grey800 : color.grey100)};
  color: ${(p) => (p.$active ? color.white : color.grey600)};
`;
