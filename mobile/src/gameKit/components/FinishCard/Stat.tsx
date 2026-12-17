import { Text, View } from 'react-native'
import { styles } from './FinishCard.styles'

export function Stat({ label, value, testID }: { label: string; value: string; testID?: string | undefined }) {
  return (
    <View testID={testID} style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  )
}
