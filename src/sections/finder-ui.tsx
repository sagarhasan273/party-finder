/**
 * finder-ui.tsx: the small shared pieces of the finder: logo, ranks, needs.
 */
import React from "react";
import { Crosshair } from "lucide-react";

import { alpha } from "@mui/material/styles";
import { Box, Stack, Typography } from "@mui/material";

import { tokens } from "../theme/theme";

// ── Ranks ─────────────────────────────────────────────────────────────────────
const TIERS = [
  "Iron",
  "Bronze",
  "Silver",
  "Gold",
  "Platinum",
  "Diamond",
  "Ascendant",
  "Immortal",
];

export const VALORANT_RANKS: string[] = [
  ...TIERS.flatMap((t) => [1, 2, 3].map((n) => `${t} ${n}`)),
  "Radiant",
];

/** Must match NEARBY_RANKS on the server: divisions either side of your rank. */
export const NEARBY_RANKS = 3;

/** The rank window the server matches you in, for display. */
export const nearbyRange = (rank: string): [string, string] => {
  const i = Math.max(0, VALORANT_RANKS.indexOf(rank));
  return [
    VALORANT_RANKS[Math.max(0, i - NEARBY_RANKS)],
    VALORANT_RANKS[Math.min(VALORANT_RANKS.length - 1, i + NEARBY_RANKS)],
  ];
};

const TIER_COLORS: Record<string, string> = {
  Iron: "#8E949C",
  Bronze: "#C58E5A",
  Silver: "#CBD3DC",
  Gold: "#EBBE55",
  Platinum: "#46C7CE",
  Diamond: "#C38EF7",
  Ascendant: "#3DDC97",
  Immortal: "#FF5A6A",
  Radiant: "#FFE7A0",
};

/** Tier colour for a rank such as "Gold 2". */
export const rankColor = (rank: string): string =>
  TIER_COLORS[rank.split(" ")[0]] ?? tokens.muted;

// ── What the player needs ─────────────────────────────────────────────────────
/** "Need N players". Party size sent to the server is 5 - N. */
export const NEEDS = [
  { need: 1, label: "1 player", hint: "We're 4" },
  { need: 2, label: "2 players", hint: "We're 3" },
  { need: 3, label: "3 players", hint: "We're 2" },
  { need: 4, label: "A team", hint: "I'm solo" },
];

// ── Logo ──────────────────────────────────────────────────────────────────────
export const BrandMark: React.FC = () => (
  <Stack direction="row" alignItems="center" justifyContent="center" gap={1.3}>
    <Box
      sx={{
        width: 25,
        height: 25,
        transform: "rotate(45deg)",
        borderRadius: "3px",
        bgcolor: tokens.accent,
        display: "grid",
        placeItems: "center",
        boxShadow: `0 0 18px ${alpha(tokens.accent, 0.45)}`,
      }}
    >
      <Box sx={{ transform: "rotate(-45deg)", display: "grid" }}>
        <Crosshair size={15} color="#fff" strokeWidth={2.5} aria-hidden />
      </Box>
    </Box>
    <Typography
      variant="h6"
      component="span"
      sx={{ fontSize: "1.15rem", whiteSpace: "nowrap" }}
    >
      Valorant{" "}
      <Box component="span" sx={{ color: tokens.accent }}>
        5th
      </Box>{" "}
      Finder
    </Typography>
  </Stack>
);

// ── Regions and servers ───────────────────────────────────────────────────────
/** Must match SERVERS in the backend's val5th/match.service.ts. */
export const VALORANT_REGIONS: Record<string, string[]> = {
  NA: [
    "Ashburn (Virginia)",
    "Atlanta (Georgia)",
    "Chicago (Illinois)",
    "Dallas (Texas)",
    "Portland (Oregon)",
    "San Jose (California)",
  ],
  EU: [
    "Frankfurt (Germany)",
    "Paris (France)",
    "London (United Kingdom)",
    "Warsaw (Poland)",
    "Stockholm (Sweden)",
    "Madrid (Spain)",
    "Istanbul (Turkey)",
    "Dubai (United Arab Emirates)",
    "Manama (Bahrain)",
    "Cape Town (South Africa)",
  ],
  AP: [
    "Singapore",
    "Hong Kong",
    "Tokyo (Japan)",
    "Mumbai (India)",
    "Sydney (Australia)",
    "Manila (Philippines)",
  ],
  LATAM: [
    "Mexico City (Mexico)",
    "Santiago (Chile)",
    "Miami (Florida, USA)",
    "Bogotá (Colombia)",
  ],
  BR: ["São Paulo"],
  KR: ["Seoul"],
};

export const REGION_LABELS: Record<string, string> = {
  NA: "North America",
  EU: "Europe, Middle East & Africa",
  AP: "Asia Pacific",
  LATAM: "Latin America",
  BR: "Brazil",
  KR: "Korea",
};

/** Server value meaning "any server in the chosen region". */
export const ANY_SERVER = "Any";

const LATAM_COUNTRIES = new Set(
  "MX AR CL CO PE VE EC UY PY BO CR PA GT HN SV NI DO CU PR JM TT HT BZ".split(
    " ",
  ),
);

/** Riot's region for a country, from its ISO code and continent code. */
export const regionForCountry = (
  country?: string,
  continent?: string,
): string | undefined => {
  const c = (country ?? "").toUpperCase();
  if (c === "KR") return "KR";
  if (c === "BR") return "BR";
  if (c === "US" || c === "CA") return "NA";
  if (LATAM_COUNTRIES.has(c)) return "LATAM";
  switch ((continent ?? "").toUpperCase()) {
    case "EU":
    case "AF":
      return "EU";
    case "OC":
      return "AP";
    case "SA":
      return "LATAM";
    case "NA":
      return "NA";
    case "AS":
      // The Middle East plays on Riot's EU servers.
      return /^(AE|SA|QA|BH|KW|OM|IQ|IR|JO|LB|SY|IL|PS|YE|TR|CY|GE|AM|AZ|KZ|UZ|TM|KG|TJ|AF)$/.test(
        c,
      )
        ? "EU"
        : "AP";
    default:
      return undefined;
  }
};

/** Fallback when the IP lookup fails: guess from the browser's time zone. */
export const regionFromTimeZone = (): string | undefined => {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
  if (tz === "Asia/Seoul") return "KR";
  if (
    /^America\/(Sao_Paulo|Fortaleza|Recife|Bahia|Belem|Manaus|Cuiaba|Porto_Velho|Boa_Vista|Rio_Branco|Araguaina|Maceio|Campo_Grande|Santarem|Noronha)$/.test(
      tz,
    )
  )
    return "BR";
  if (/^(US|Canada)\//.test(tz)) return "NA";
  if (
    /^America\/(New_York|Chicago|Denver|Phoenix|Los_Angeles|Anchorage|Detroit|Indiana|Kentucky|Boise|Toronto|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns|Regina|Juneau|Adak|Menominee|North_Dakota)/.test(
      tz,
    )
  )
    return "NA";
  if (tz.startsWith("America/")) return "LATAM";
  if (
    /^Asia\/(Dubai|Riyadh|Qatar|Bahrain|Kuwait|Muscat|Baghdad|Tehran|Amman|Beirut|Damascus|Jerusalem|Gaza|Hebron|Aden|Nicosia|Tbilisi|Yerevan|Baku)$/.test(
      tz,
    )
  )
    return "EU";
  if (/^(Europe|Africa)\//.test(tz)) return "EU";
  if (/^(Asia|Australia|Pacific)\//.test(tz)) return "AP";
  return undefined;
};

/** Region from the visitor's IP (ipapi.co), or from the time zone if that fails. */
export const detectRegion = async (): Promise<string | undefined> => {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    const res = await fetch("https://ipapi.co/json/", { signal: ctrl.signal });
    clearTimeout(timer);
    if (res.ok) {
      const d = (await res.json()) as {
        country_code?: string;
        continent_code?: string;
      };
      const r = regionForCountry(d.country_code, d.continent_code);
      if (r) return r;
    }
  } catch {
    /* blocked or offline: fall back to the time zone */
  }
  return regionFromTimeZone();
};
