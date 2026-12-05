import { Global, css } from "@emotion/react";
import { color } from "./theme";

export function GlobalStyle() {
  return (
    <Global
      styles={css`
        *,
        *::before,
        *::after {
          box-sizing: border-box;
        }
        html,
        body {
          margin: 0;
          background: ${color.bg};
          color: ${color.grey900};
          font-family: "Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, system-ui, sans-serif;
          -webkit-font-smoothing: antialiased;
          -webkit-tap-highlight-color: transparent;
          word-break: keep-all;
        }
        button,
        input {
          font: inherit;
          color: inherit;
        }
        button {
          cursor: pointer;
          border: none;
          background: none;
          padding: 0;
        }
        input::-webkit-outer-spin-button,
        input::-webkit-inner-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
        input[type="number"] {
          -moz-appearance: textfield;
        }
      `}
    />
  );
}
