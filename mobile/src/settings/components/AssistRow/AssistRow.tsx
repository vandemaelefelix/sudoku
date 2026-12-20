import { CardRow } from '@/components/CardRow'
import { Toggle } from '@/components/Toggle'

type AssistRowProps = {
  label: string
  description: string
  value: boolean
  onChange(on: boolean): void
  /** The test ID of the row. It defaults to one from the label. */
  testID?: string
  toggleTestID?: string
}

export function AssistRow({ label, description, value, onChange, testID, toggleTestID }: AssistRowProps) {
  return (
    <CardRow
      testID={testID ?? `assist-row-${label}`}
      label={label}
      description={description}
      trailing={<Toggle testID={toggleTestID} label={label} hint={description} value={value} onChange={onChange} />}
    />
  )
}
