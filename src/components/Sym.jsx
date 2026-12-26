/** A Material Symbols icon, the icon set used in the Figma design (font loaded in index.html).
 *  A new icon name must also be added to the icon_names list in index.html. */
function Sym({ name, size = 24, fill = false, className = '' }) {
  return (
    <span
      aria-hidden="true"
      className={`lw-sym ${fill ? 'is-fill' : ''} ${className}`}
      style={{ fontSize: size, width: size, height: size }}
      translate="no"
    >
      {name}
    </span>
  )
}

export default Sym
