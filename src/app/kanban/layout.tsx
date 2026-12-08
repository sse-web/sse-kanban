"use client";

import { Provider } from "react-redux";
import "../../style/main.css";
import { store } from "@/store";
import Sonner from "@/components/others/sonner";

export default function ({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <Provider store={store}>
      <Sonner>{children}</Sonner>
    </Provider>
  );
}
