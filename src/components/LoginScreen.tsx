import { useState } from "react";
import styled from "@emotion/styled";
import { api } from "../lib/api";
import { color, MAX_WIDTH } from "../styles/theme";
import { AppFooter } from "./AppFooter";
import { Button, Dots, TextField } from "./ui";

export function LoginScreen({ onSuccess }: { onSuccess: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError("");
    try {
      await api("/api/login", { body: { password } });
      onSuccess();
    } catch (err) {
      setError((err as Error).message);
      setPending(false);
    }
  }

  return (
    <Wrap>
      <Form onSubmit={submit}>
        <Title>
          식단 기록을 보려면
          <br />
          비밀번호를 입력해 주세요
        </Title>
        <TextField
          type="password"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="비밀번호"
          aria-invalid={!!error}
        />
        {error && <Error role="alert">{error}</Error>}
        <Bottom>
          <Button type="submit" disabled={pending || !password} style={{ width: "100%" }}>
            {pending ? <Dots /> : "확인"}
          </Button>
        </Bottom>
      </Form>
      <AppFooter showFlowLink />
    </Wrap>
  );
}

const Wrap = styled.div`
  max-width: ${MAX_WIDTH}px;
  min-height: 100dvh;
  margin: 0 auto;
  padding: 72px 24px calc(120px + env(safe-area-inset-bottom));
  background: ${color.white};
`;

const Form = styled.form`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const Title = styled.h1`
  margin: 0 0 24px;
  font-size: 26px;
  font-weight: 700;
  line-height: 1.4;
`;

const Error = styled.p`
  margin: 0 4px;
  font-size: 14px;
  color: ${color.red500};
`;

const Bottom = styled.div`
  position: fixed;
  left: 50%;
  bottom: 0;
  transform: translateX(-50%);
  width: 100%;
  max-width: ${MAX_WIDTH}px;
  padding: 12px 20px calc(12px + env(safe-area-inset-bottom));
  background: ${color.white};
`;
