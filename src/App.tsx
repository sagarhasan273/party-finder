/**
 * App.tsx: theme + socket, then the finder. No sign-in.
 */
import React from "react";

import { CssBaseline, ThemeProvider } from "@mui/material";

import { gameTheme } from "./theme/theme";
import { HomePage } from "./pages/home-page";
import { SocketProvider } from "./contexts/socket-context";

export default function App(): React.JSX.Element {
  return (
    <ThemeProvider theme={gameTheme}>
      <CssBaseline />
      <SocketProvider>
        <HomePage />
      </SocketProvider>
    </ThemeProvider>
  );
}
