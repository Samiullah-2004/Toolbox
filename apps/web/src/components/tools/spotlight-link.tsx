import Link from "next/link"

/**
 * The link of a tool row. It used to draw a light that followed the mouse; v4 rows are quiet, so it is
 * now a plain Link. The export stays, so every row keeps working unchanged.
 */
export function SpotlightLink(props: React.ComponentProps<typeof Link>) {
  return <Link {...props} />
}
