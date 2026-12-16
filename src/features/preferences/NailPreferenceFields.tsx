export function NailPreferenceFields({
  title,
  options,
  selected,
  onToggle,
}: {
  title: string
  options: string[]
  selected: string[]
  onToggle: (value: string) => void
}) {
  const extras = selected.filter((item) => !options.includes(item))
  return (
    <fieldset className="mt-4">
      <legend className="text-sm font-semibold">{title}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {[...options, ...extras].map((option) => {
          const on = selected.includes(option)
          return (
            <button
              key={option}
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(option)}
              className={`min-h-11 rounded-full px-4 text-sm font-semibold ${
                on ? 'bg-[#6e2c3a] text-[#f6f0ea]' : 'border border-[#e4d3cc] bg-white text-[#2c211c]'
              }`}
            >
              {option}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
