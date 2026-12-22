export interface TagOption {
  id: string
  label: string
}

interface Props {
  legend: string
  options: readonly TagOption[]
  selected: readonly string[]
  onToggle: (id: string) => void
  /** Muestra una muestra de color en cada botón (las opciones son ids de la paleta). */
  color?: boolean
  /** Las etiquetas se reparten en varias líneas en vez de desplazarse en horizontal. */
  wrap?: boolean
  /** Ids que no se pueden añadir (p. ej. al llegar al máximo de colores). */
  disabled?: (id: string) => boolean
}

/** Fila de botones que se sombrean al pulsarlos. La lógica de selección (una o varias) la pone quien lo usa. */
export function TagGroup({ legend, options, selected, onToggle, color, wrap, disabled }: Props) {
  return (
    <fieldset className="group">
      <legend className="label">{legend}</legend>
      <div className={wrap ? 'tag-row tag-row--wrap' : 'tag-row'}>
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            className="tag label"
            aria-pressed={selected.includes(o.id)}
            disabled={disabled?.(o.id)}
            onClick={() => onToggle(o.id)}
          >
            {color && <span className="swatch" data-color={o.id} aria-hidden="true" />}
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  )
}
