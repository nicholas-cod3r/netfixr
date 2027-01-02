interface Props {
  /** The levels of every tip, by the step that it belongs to. */
  readonly hints: Readonly<Record<string, readonly string[]>>
}

/** Every tip of the ticket at once, for the one who checks the texts. */
export const AllHints = ({ hints }: Props) => (
  <dl className="all-hints">
    {Object.entries(hints).map(([stepId, levels]) => (
      <div key={stepId}>
        <dt>{stepId}</dt>
        <dd>
          <ol>
            {levels.map((level) => (
              <li key={level}>
                <p>{level}</p>
              </li>
            ))}
          </ol>
        </dd>
      </div>
    ))}
  </dl>
)
