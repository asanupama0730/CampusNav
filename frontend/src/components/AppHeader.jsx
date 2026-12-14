import Icon from "./Icon";
import Logo from "./Logo";

export function Brand() {
  return (
    <div className="brand" aria-label="CampusNav">
      <span className="brand__mark"><Icon name="pin" size={18} /></span>
      <span className="brand__name">Campus<b>Nav</b></span>
    </div>
  );
}

/** Top heading in the college theme: CampusNav on the left, SMVITM crest exactly in the centre. */
export default function AppHeader({ left, right }) {
  return (
    <header className="appbar">
      <div className="appbar__side">{left ?? <Brand />}</div>
      <Logo />
      <div className="appbar__side appbar__side--end">{right}</div>
    </header>
  );
}
