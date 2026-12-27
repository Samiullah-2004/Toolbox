import type { AnchorHTMLAttributes, ReactNode } from "react"

/** next/link for the gallery: a plain anchor. */
export default function Link({ href, children, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children?: ReactNode; prefetch?: boolean }) {
  const { prefetch: _p, ...props } = rest as typeof rest & { prefetch?: boolean }
  void _p
  return (
    <a href={href} {...props}>
      {children}
    </a>
  )
}
