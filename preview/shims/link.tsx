import type { AnchorHTMLAttributes, ReactNode } from "react";
import { toHash } from "./routes";

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children?: ReactNode };

export default function Link({ href, children, onClick, ...rest }: Props) {
  return (
    <a
      {...rest}
      href={`#${toHash(href)}`}
      onClick={(e) => {
        onClick?.(e);
        window.scrollTo(0, 0);
      }}
    >
      {children}
    </a>
  );
}
