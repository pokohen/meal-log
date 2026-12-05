import styled from "@emotion/styled";
import { color } from "../styles/theme";

export function AppFooter({ showFlowLink = false }: { showFlowLink?: boolean }) {
  return (
    <Footer>
      {showFlowLink && <a href="/flow">서비스 흐름 보기</a>}
      <span>Produced by pokohen</span>
    </Footer>
  );
}

const Footer = styled.footer`
  display: grid;
  justify-items: center;
  gap: 6px;
  padding: 16px 0;
  color: ${color.grey500};
  font-size: 13px;

  a {
    color: ${color.grey700};
    text-decoration: underline;
    text-underline-offset: 3px;
  }
`;
