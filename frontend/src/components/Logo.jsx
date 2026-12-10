import { useState } from "react";
import { COLLEGE } from "../data/college";

/** Official SMVITM crest (public/smvitm-logo.png) -> college website -> monogram. */
export default function Logo({ size = 56 }) {
  const [i, setI] = useState(0);
  const src = COLLEGE.logoSources[i];
  if (!src) return <span className="logo logo--fallback" style={{ width: size, height: size }} role="img" aria-label="SMVITM">SM</span>;
  return <img className="logo" src={src} alt="SMVITM logo" style={{ height: size }} onError={() => setI(i + 1)} />;
}
