import dynamic from "next/dynamic";
import { Stack, Container } from "@mui/material";
import useOffSetTop from "@/hooks/useOffSetTop";
import { HEADER } from "@/config-global";
import React from "react";

const Header = dynamic(() => import("./Header"), { ssr: false });

export default function CompactLayouts({ children }: React.PropsWithChildren) {
  const isOffset = useOffSetTop(HEADER.H_MAIN_DESKTOP);

  return (
    <>
      <Header isOffset={isOffset} />

      <Container component="main">
        <Stack
          sx={{
            py: 12,
            m: "auto",
            maxWidth: 400,
            minHeight: "100vh",
            textAlign: "center",
            justifyContent: "center",
          }}
        >
          {children}
        </Stack>
      </Container>
    </>
  );
}
